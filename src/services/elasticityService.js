// ============================================================================
// CloudWise — 24-hour elasticity simulator
// ----------------------------------------------------------------------------
// Simulates auto-scaling hour by hour with the OFFICIAL rule that a new
// instance needs one hour before it can serve traffic.
//
// ── ORDER OF OPERATIONS PER HOUR (this is the exam answer) ────────────────
//   Step 0. Instances that were scheduled earlier arrive BEFORE the hour
//           starts, so they can serve traffic during this hour.
//   Step 1. Read the traffic demand for this hour from the curve.
//   Step 2. required = CEILING(demand / (capacity × 0.70)), minimum 1.
//   Step 3. active = instances currently running this hour.
//   Step 4. effectiveCapacity = active × capacity × 0.70  (usable capacity).
//   Step 5. Breach test: demand > effectiveCapacity  → SLA breach.
//           shortfall = demand − effectiveCapacity  (req/s we cannot serve).
//   Step 6. Cost for this hour = active × hourly rate (pay for what runs).
//   Step 7. Decide next hour:
//             required > active → schedule (required − active) instances;
//                                 they arrive at hour + scaleUpDelay (1 hour).
//             required < active → scale DOWN immediately to required
//                                 (never below the minimum of 1 instance).
//
// ── WHY A BREACH HAPPENS ──────────────────────────────────────────────────
// The scale-up is reactive: at hour h we only learn we are short, and the
// extra machines start serving at h+1. If traffic jumps faster than one hour,
// that hour is under-provisioned. We never hide this — every breach is listed.
// ============================================================================

import { SYSTEM_PARAMS } from "@/config/cloudConfig";
import { HOUR_LABELS } from "@/config/trafficTemplates";
import {
  getInstanceSpec,
  requiredInstances,
  effectiveCapacity,
  validateTrafficCurve,
  toFiniteNumber,
} from "@/utils/scalingHelpers";
import { roundMoney, roundTo, sum, average } from "@/utils/costHelpers";

const money = (v) => roundMoney(v);

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

/**
 * Validate a simulation request.
 * Custom overrides are allowed but must be clearly opted into, so the official
 * reference parameters can never be changed by accident.
 */
export function validateSimulationInput(payload) {
  const input = payload ?? {};
  const errors = {};

  const curveCheck = validateTrafficCurve(input.hourlyTraffic);
  if (!curveCheck.valid) errors.hourlyTraffic = curveCheck.error;

  const spec = getInstanceSpec(input.instanceType ?? "iaasSmall");
  if (!spec) {
    errors.instanceType =
      "instanceType must be one of: iaasSmall, iaasMedium, iaasLarge, paas.";
  }

  // Custom parameters — only used when useCustomParams === true.
  if (input.useCustomParams === true) {
    if (input.targetUtilization !== undefined) {
      const util = toFiniteNumber(input.targetUtilization);
      if (!Number.isFinite(util) || util <= 0 || util > 1) {
        errors.targetUtilization =
          "Custom targetUtilization must be a fraction between 0 and 1 (e.g. 0.7).";
      }
    }
    if (input.minInstances !== undefined) {
      const min = toFiniteNumber(input.minInstances);
      if (!Number.isFinite(min) || !Number.isInteger(min) || min < 1) {
        errors.minInstances = "Custom minInstances must be a whole number of at least 1.";
      }
    }
    if (input.scaleUpDelayHours !== undefined) {
      const delay = toFiniteNumber(input.scaleUpDelayHours);
      if (!Number.isFinite(delay) || !Number.isInteger(delay) || delay < 0 || delay > 6) {
        errors.scaleUpDelayHours =
          "Custom scaleUpDelayHours must be a whole number between 0 and 6.";
      }
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    curve: curveCheck.valid ? curveCheck.curve : null,
    spec: spec ?? null,
  };
}

// ---------------------------------------------------------------------------
// Core simulation
// ---------------------------------------------------------------------------

/**
 * Simulate one day of elastic scaling.
 *
 * @param {object} payload
 * @param {number[]} payload.hourlyTraffic — 24 values (req/s)
 * @param {string}  [payload.instanceType] — iaasSmall | iaasMedium | iaasLarge | paas
 * @param {boolean} [payload.useCustomParams]
 * @param {number}  [payload.targetUtilization]
 * @param {number}  [payload.minInstances]
 * @param {number}  [payload.scaleUpDelayHours]
 * @returns {object} hour-by-hour rows plus fixed/elastic comparison
 */
export function simulateDay(payload) {
  const input = payload ?? {};
  const spec = getInstanceSpec(input.instanceType ?? "iaasSmall") ?? getInstanceSpec("iaasSmall");

  const custom = input.useCustomParams === true;
  const util = custom && Number.isFinite(toFiniteNumber(input.targetUtilization))
    ? toFiniteNumber(input.targetUtilization)
    : SYSTEM_PARAMS.targetUtilization;
  const minInstances = custom && Number.isFinite(toFiniteNumber(input.minInstances))
    ? Math.max(1, Math.round(toFiniteNumber(input.minInstances)))
    : SYSTEM_PARAMS.minInstances;
  const delay = custom && Number.isFinite(toFiniteNumber(input.scaleUpDelayHours))
    ? Math.max(0, Math.round(toFiniteNumber(input.scaleUpDelayHours)))
    : SYSTEM_PARAMS.scaleUpDelayHours;

  const curveCheck = validateTrafficCurve(input.hourlyTraffic);
  if (!curveCheck.valid) {
    throw new Error(curveCheck.error);
  }
  const curve = curveCheck.curve;

  // pending[h] = instances that become available at the start of hour h.
  const pending = Array(24).fill(0);
  let active = minInstances; // we start the day at the minimum

  const rows = [];

  for (let hour = 0; hour < 24; hour += 1) {
    // Step 0 — arrivals scheduled earlier become available now.
    const arrived = pending[hour] ?? 0;
    active += arrived;

    // Step 1 + 2 — demand and the official instance formula.
    const traffic = curve[hour];
    const required = requiredInstances(traffic, spec.capacityReqPerSec, util, minInstances);

    // Step 2b — a ZERO-hour delay means the extra machines are already running
    // within this hour, so they must be counted BEFORE capacity, breach and cost
    // are measured. (With a 1-hour delay they arrive on the next hour instead.)
    // Without this branch a 0-hour delay would schedule arrivals on an hour that
    // has already passed, so the fleet could never grow — producing phantom
    // breaches and fake savings.
    let immediateAdd = 0;
    if (delay === 0 && required > active) {
      immediateAdd = required - active;
      active += immediateAdd;
    }

    // The fleet that actually serves this hour. Scale-down (Step 7) is applied
    // AFTER the hour is recorded, so cost and capacity always describe the
    // machines that were really running.
    const activeDuringHour = active;

    // Step 3 + 4 — what is running and what it can actually serve.
    const capacityAvailable = money(activeDuringHour * spec.capacityReqPerSec);
    const usableCapacity = money(
      effectiveCapacity(activeDuringHour, spec.capacityReqPerSec, util)
    );

    // Step 5 — SLA breach test.
    const breach = traffic > usableCapacity + 1e-9;
    const shortfall = breach ? money(traffic - usableCapacity) : 0;

    // Step 6 — cost of running the active machines this hour.
    const hourlyCost = money(activeDuringHour * spec.hourlyRate);

    // Step 7 — plan the next hour.
    let scheduledAdd = 0;
    let scheduledArrivalHour = null;
    let scaledDownBy = 0;

    if (immediateAdd > 0) {
      // Already applied above — record it so the table still explains itself.
      scheduledAdd = immediateAdd;
      scheduledArrivalHour = hour;
    } else if (required > activeDuringHour) {
      scheduledAdd = required - activeDuringHour;
      scheduledArrivalHour = hour + delay;
      if (scheduledArrivalHour < 24) {
        pending[scheduledArrivalHour] += scheduledAdd;
      }
    } else if (required < activeDuringHour) {
      scaledDownBy = activeDuringHour - required;
      active = required; // scale-down is immediate, never below the minimum
    }

    rows.push({
      hour,
      label: HOUR_LABELS[hour],
      traffic,
      required,
      active: activeDuringHour,
      arrived,
      capacityAvailable,
      effectiveCapacity: usableCapacity,
      hourlyCost,
      breach,
      shortfall,
      scheduledAdd,
      scheduledArrivalHour:
        scheduledArrivalHour !== null && scheduledArrivalHour < 24
          ? HOUR_LABELS[scheduledArrivalHour]
          : null,
      scaledUpImmediately: immediateAdd > 0,
      scaledDownBy,
    });
  }

  // ---- Fixed provisioning: size for the peak, keep it all day -------------
  const peakRequired = Math.max(...rows.map((r) => r.required));
  const fixedInstances = Math.max(minInstances, peakRequired);
  const fixedHourlyCost = money(fixedInstances * spec.hourlyRate);
  const fixedTotal = money(fixedHourlyCost * 24);
  const fixedEffectiveCapacity = money(effectiveCapacity(fixedInstances, spec.capacityReqPerSec, util));
  const fixedBreaches = rows.filter((r) => r.traffic > fixedEffectiveCapacity + 1e-9).length;

  // ---- Elastic totals ----------------------------------------------------
  const elasticTotal = money(sum(rows.map((r) => r.hourlyCost)));
  const elasticInstanceHours = sum(rows.map((r) => r.active));
  const requiredInstanceHours = sum(rows.map((r) => r.required));
  const fixedInstanceHours = fixedInstances * 24;

  // Savings: positive means elastic is cheaper. We report negative honestly.
  const savingsAbsolute = money(fixedTotal - elasticTotal);
  const savingsPercent =
    fixedTotal > 0 ? roundTo((savingsAbsolute / fixedTotal) * 100, 2) : 0;

  // Waste = fixed-provisioned instance-hours that the traffic never needed.
  const wastePercent =
    fixedInstanceHours > 0
      ? roundTo(((fixedInstanceHours - requiredInstanceHours) / fixedInstanceHours) * 100, 2)
      : 0;

  const breachRows = rows.filter((r) => r.breach);

  return {
    instanceType: {
      key: spec.key,
      label: spec.label,
      specs: spec.specs,
      hourlyRate: spec.hourlyRate,
      capacityReqPerSec: spec.capacityReqPerSec,
    },
    systemParams: {
      targetUtilization: util,
      minInstances,
      scaleUpDelayHours: delay,
      usingOfficialParams: !custom,
      billingMonthDays: SYSTEM_PARAMS.billingMonthDays,
    },
    hours: rows,
    summary: {
      peakTraffic: Math.max(...rows.map((r) => r.traffic)),
      averageTraffic: roundTo(average(rows.map((r) => r.traffic)), 2),
      peakRequiredInstances: peakRequired,
      maxActiveInstances: Math.max(...rows.map((r) => r.active)),
      averageActiveInstances: roundTo(average(rows.map((r) => r.active)), 2),
      elasticTotal,
      fixedTotal,
      slaBreachCount: breachRows.length,
      wastePercent,
      savingsAbsolute,
      savingsPercent,
    },
    fixed: {
      instances: fixedInstances,
      hourlyCost: fixedHourlyCost,
      total: fixedTotal,
      effectiveCapacity: fixedEffectiveCapacity,
      breaches: fixedBreaches,
      definition:
        "Fixed provisioning sizes for the busiest hour and keeps that many instances running for all 24 hours.",
    },
    elastic: {
      total: elasticTotal,
      instanceHours: elasticInstanceHours,
      averageActive: roundTo(average(rows.map((r) => r.active)), 2),
      breaches: breachRows.length,
      definition:
        "Elastic provisioning follows the traffic curve; scale-ups take effect one hour later, scale-downs happen immediately.",
    },
    comparison: {
      fixedInstanceHours,
      requiredInstanceHours,
      elasticInstanceHours,
      wastedInstanceHours: Math.max(0, fixedInstanceHours - requiredInstanceHours),
      savingsAbsolute,
      savingsPercent,
      wastePercent,
      savingsDefinition:
        "Savings = fixed 24-hour cost − elastic 24-hour cost. A negative value would mean elastic cost more.",
      wasteDefinition:
        "Waste % = (fixed instance-hours − instance-hours actually required) ÷ fixed instance-hours × 100.",
    },
    sla: {
      breachCount: breachRows.length,
      breaches: breachRows.map((r) => ({
        hour: r.label,
        traffic: r.traffic,
        activeInstances: r.active,
        effectiveCapacity: r.effectiveCapacity,
        shortfall: r.shortfall,
      })),
      rule: "A breach happens when traffic demand > active instances × capacity × 70%.",
    },
    monthlyExtrapolation: {
      days: SYSTEM_PARAMS.billingMonthDays,
      elasticMonthly: money(elasticTotal * SYSTEM_PARAMS.billingMonthDays),
      fixedMonthly: money(fixedTotal * SYSTEM_PARAMS.billingMonthDays),
      definition:
        "24-hour results multiplied by 30 identical days. This is an extrapolation, not a real monthly bill.",
    },
    hasValidCurve: curveCheck.valid,
    curveError: curveCheck.error,
  };
}
