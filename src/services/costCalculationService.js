// ============================================================================
// CloudWise — Monthly cost comparison engine
// ----------------------------------------------------------------------------
// Compares five deployment options for ONE workload, every rupee taken from
// the official rate card in src/config/cloudConfig.js:
//
//   1. On-demand IaaS   2. Reserved IaaS   3. PaaS   4. SaaS   5. On-premise
//
// ── HOW A MONTH IS BUILT ───────────────────────────────────────────────────
// We only know 24 hourly traffic values, so the month is modelled as
// 30 identical days (SYSTEM_PARAMS.billingMonthDays) = 720 billing hours.
//
//     monthly compute cost = (Σ over the 24 hours of hourly cost) × 30
//
// This is stated openly in the UI — it is an extrapolation from a repeating
// day, not a billing-grade forecast.
//
// ── SHARED FORMULA ─────────────────────────────────────────────────────────
// instances(hour) = CEILING( rps(hour) / (capacity × 0.70) ), minimum 1
// (see src/utils/scalingHelpers.js — same function the simulator uses)
// ============================================================================

import { SYSTEM_PARAMS, RATE_CARD } from "@/config/cloudConfig";
import {
  INSTANCE_TYPES,
  requiredInstances,
  validateTrafficCurve,
  toFiniteNumber,
  peakOf,
} from "@/utils/scalingHelpers";
import { roundMoney, nonNegative, sum, rankByTotal } from "@/utils/costHelpers";

/** Rounding used for all money kept inside the result objects. */
const money = (v) => roundMoney(v);

// ---------------------------------------------------------------------------
// 1. VM size selection (transparent rule)
// ---------------------------------------------------------------------------

/**
 * Pick the SMALLEST IaaS VM size whose single instance covers the peak demand
 * at the official 70% target utilization.
 *
 *   peak ≤ 70 req/s   → Small  (100 × 0.70)
 *   peak ≤ 140 req/s  → Medium (200 × 0.70)
 *   larger            → Large  (400 × 0.70 per instance, so scale OUT with
 *                               multiple Large instances when needed)
 *
 * Why the smallest? The rate card is linear in capacity (all three sizes cost
 * exactly ₹0.04 per req/s of capacity: 4/100 = 8/200 = 16/400), so no size is
 * cheaper per unit of capacity. Picking the smallest size that covers the peak
 * keeps the instance count meaningful in the elasticity simulator instead of
 * parking one giant VM that runs at 3% utilization.
 */
export function pickIaasVmSize(peakRps) {
  const peak = toFiniteNumber(peakRps);
  const util = SYSTEM_PARAMS.targetUtilization;

  if (!Number.isFinite(peak) || peak <= 0) {
    return {
      key: "iaasSmall",
      ...INSTANCE_TYPES.iaasSmall,
      reason:
        "Peak traffic is 0 req/s, so the smallest machine (IaaS Small) is selected to satisfy the one-instance minimum.",
    };
  }

  const candidates = [INSTANCE_TYPES.iaasSmall, INSTANCE_TYPES.iaasMedium, INSTANCE_TYPES.iaasLarge];
  const chosen =
    candidates.find((vm) => peak <= vm.capacityReqPerSec * util) ??
    INSTANCE_TYPES.iaasLarge;

  const singleVmCovers = peak <= chosen.capacityReqPerSec * util;
  return {
    key: chosen.key,
    ...chosen,
    reason: singleVmCovers
      ? `Peak traffic of ${peak} req/s fits inside one ${chosen.label} instance at 70% utilization (usable capacity ${roundMoney(chosen.capacityReqPerSec * util)} req/s).`
      : `Peak traffic of ${peak} req/s exceeds one Large instance (usable capacity ${roundMoney(chosen.capacityReqPerSec * util)} req/s), so multiple Large instances are used.`,
  };
}

// ---------------------------------------------------------------------------
// 2. Per-option compute calculations
// ---------------------------------------------------------------------------

/** Shared storage / transfer cost — identical rates for every option. */
function sharedCosts(storageGb, dataTransferGb) {
  const storage = money(nonNegative(storageGb) * RATE_CARD.storage.ratePerGbMonth);
  const transfer = money(nonNegative(dataTransferGb) * RATE_CARD.dataTransfer.ratePerGb);
  return { storage, transfer };
}

/** On-demand IaaS: elastic instance count every hour, paid per instance-hour. */
function iaasOnDemand(curve, vm) {
  const util = SYSTEM_PARAMS.targetUtilization;
  const hourly = curve.map((rps, hour) => {
    const instances = requiredInstances(rps, vm.capacityReqPerSec, util, SYSTEM_PARAMS.minInstances);
    return {
      hour,
      rps,
      instances,
      cost: money(instances * vm.hourlyRate),
    };
  });

  const dayCost = sum(hourly.map((h) => h.cost));
  const dayInstanceHours = sum(hourly.map((h) => h.instances));
  const peakInstances = Math.max(...hourly.map((h) => h.instances));
  const minInstances = Math.min(...hourly.map((h) => h.instances));

  return {
    compute: money(dayCost * SYSTEM_PARAMS.billingMonthDays),
    hourly,
    details: {
      vmSize: vm.label,
      vmSpecs: vm.specs,
      hourlyRate: vm.hourlyRate,
      capacityReqPerSec: vm.capacityReqPerSec,
      peakInstances,
      minInstances,
      instanceHoursPerMonth: dayInstanceHours * SYSTEM_PARAMS.billingMonthDays,
      dailyCost: money(dayCost),
    },
  };
}

/**
 * Reserved IaaS: you commit to a capacity and pay for it ALL 720 hours,
 * but with the official 40% discount.
 *
 * reservedCount = the highest instance count the day ever needs (peak demand),
 * so capacity is always sufficient — that is the point of reserving.
 */
function iaasReserved(curve, vm) {
  const util = SYSTEM_PARAMS.targetUtilization;
  const counts = curve.map((rps) =>
    requiredInstances(rps, vm.capacityReqPerSec, util, SYSTEM_PARAMS.minInstances)
  );
  const reservedCount = Math.max(...counts);
  const discountedHourlyRate = money(vm.hourlyRate * (1 - RATE_CARD.reservedIaas.discountPercent / 100));
  const billedHours = RATE_CARD.reservedIaas.billingHours; // 720 — always
  const compute = money(reservedCount * discountedHourlyRate * billedHours);

  return {
    compute,
    details: {
      vmSize: vm.label,
      reservedInstances: reservedCount,
      onDemandHourlyRate: vm.hourlyRate,
      discountedHourlyRate,
      discountPercent: RATE_CARD.reservedIaas.discountPercent,
      billedHours,
      equivalentOnDemandCost: money(reservedCount * vm.hourlyRate * billedHours),
    },
  };
}

/** PaaS: same ceiling formula at 70% utilization, ₹6/instance-hour. */
function paas(curve) {
  const util = SYSTEM_PARAMS.targetUtilization;
  const hourly = curve.map((rps, hour) => {
    const instances = requiredInstances(
      rps,
      RATE_CARD.paas.capacityReqPerSec,
      util,
      SYSTEM_PARAMS.minInstances
    );
    return {
      hour,
      rps,
      instances,
      cost: money(instances * RATE_CARD.paas.hourlyRate),
    };
  });

  const dayCost = sum(hourly.map((h) => h.cost));

  return {
    compute: money(dayCost * SYSTEM_PARAMS.billingMonthDays),
    hourly,
    details: {
      hourlyRate: RATE_CARD.paas.hourlyRate,
      capacityReqPerSec: RATE_CARD.paas.capacityReqPerSec,
      peakInstances: Math.max(...hourly.map((h) => h.instances)),
      minInstances: Math.min(...hourly.map((h) => h.instances)),
      scalingRule: "One instance added or removed at a time (PaaS rule); sizing targets 70% utilization.",
      targetUtilization: util,
      usableCapacityReqPerSec: RATE_CARD.paas.capacityReqPerSec * util,
      instanceHoursPerMonth:
        sum(hourly.map((h) => h.instances)) * SYSTEM_PARAMS.billingMonthDays,
    },
  };
}

/** SaaS: flat per-user price, capacity is unlimited — no scaling maths. */
function saas(users) {
  const userCount = Math.max(0, Math.floor(nonNegative(users)));
  return {
    compute: money(userCount * RATE_CARD.saas.monthlyRatePerUser),
    details: {
      users: userCount,
      monthlyRatePerUser: RATE_CARD.saas.monthlyRatePerUser,
      capacity: "Unlimited (no instance scaling required)",
    },
  };
}

/**
 * On-premise: the hardware is bought up front and amortized over 36 months,
 * plus fixed monthly power/upkeep. Capacity is 400 req/s per unit, so if the
 * peak exceeds that we must buy more units.
 */
function onPremise(curve) {
  const peak = peakOf(curve);
  const capacity = RATE_CARD.onPremise.capacityReqPerSec;
  const units = Math.max(1, Math.ceil(peak / capacity - 1e-9));

  // Keep FULL precision until the very end: ₹2,40,000 ÷ 36 = ₹6,666.666…, so
  // rounding the per-unit figure to paise first would drift by ₹0.01 for every
  // extra unit (2 units → ₹19,333.34 instead of ₹19,333.33). Multiply first,
  // round once.
  const amortizedPerUnitExact =
    RATE_CARD.onPremise.initialCost / RATE_CARD.onPremise.amortizationMonths;
  const monthlyPerUnitExact = amortizedPerUnitExact + RATE_CARD.onPremise.monthlyUpkeep;
  const breachHours = curve.filter((rps) => rps > units * capacity).length;

  return {
    compute: money(units * monthlyPerUnitExact),
    details: {
      units,
      capacityPerUnit: capacity,
      totalCapacity: units * capacity,
      initialCostPerUnit: RATE_CARD.onPremise.initialCost,
      amortizationMonths: RATE_CARD.onPremise.amortizationMonths,
      // Display-only values (rounded once, never reused in arithmetic).
      amortizedPerUnitPerMonth: money(amortizedPerUnitExact),
      monthlyUpkeepPerUnit: RATE_CARD.onPremise.monthlyUpkeep,
      monthlyPerUnit: money(monthlyPerUnitExact),
      peakTraffic: peak,
      capacityShortfallHours: breachHours,
    },
  };
}

// ---------------------------------------------------------------------------
// 3. Input validation
// ---------------------------------------------------------------------------

/**
 * Validate a cost-estimate payload.
 * @returns {{valid:boolean, errors:Object, curve:number[]|null}}
 */
export function validateCostInput(payload) {
  const input = payload ?? {};
  const errors = {};

  const curveCheck = validateTrafficCurve(input.hourlyTraffic);
  if (!curveCheck.valid) errors.hourlyTraffic = curveCheck.error;

  const users = toFiniteNumber(input.users);
  if (!Number.isFinite(users) || users < 1) {
    errors.users = "Number of users must be a positive whole number.";
  }

  const storage = toFiniteNumber(input.storageGb);
  if (!Number.isFinite(storage) || storage < 0) {
    errors.storageGb = "Storage must be a non-negative number of GB.";
  }

  const transfer = toFiniteNumber(input.dataTransferGb);
  if (!Number.isFinite(transfer) || transfer < 0) {
    errors.dataTransferGb = "Monthly data transfer must be a non-negative number of GB.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    curve: curveCheck.valid ? curveCheck.curve : null,
  };
}

// ---------------------------------------------------------------------------
// 4. Main entry point
// ---------------------------------------------------------------------------

/**
 * Compare the five options for one workload.
 * @param {object} payload — { users, storageGb, dataTransferGb, hourlyTraffic, workloadName? }
 * @returns {object} full comparison, including the cheapest option and savings
 */
export function estimateCosts(payload) {
  const input = payload ?? {};

  const curveCheck = validateTrafficCurve(input.hourlyTraffic);
  if (!curveCheck.valid) {
    throw new Error(curveCheck.error);
  }
  const curve = curveCheck.curve;

  const users = nonNegative(input.users);
  const storageGb = nonNegative(input.storageGb);
  const dataTransferGb = nonNegative(input.dataTransferGb);

  const peak = peakOf(curve);
  const vm = pickIaasVmSize(peak);
  const { storage, transfer } = sharedCosts(storageGb, dataTransferGb);

  const onDemand = iaasOnDemand(curve, vm);
  const reserved = iaasReserved(curve, vm);
  const paasResult = paas(curve);
  const saasResult = saas(users);
  const onPrem = onPremise(curve);

  /** Build one comparison row. */
  const makeOption = (id, name, computeResult, notes, details) => {
    const compute = money(computeResult);
    return {
      id,
      name,
      compute,
      storage,
      transfer,
      total: money(compute + storage + transfer),
      notes,
      details,
      // storage & transfer use the same official rates for every option
      storageRate: RATE_CARD.storage.ratePerGbMonth,
      transferRate: RATE_CARD.dataTransfer.ratePerGb,
    };
  };

  const options = [
    makeOption(
      "iaasOnDemand",
      "On-Demand IaaS",
      onDemand.compute,
      [
        `${vm.label} selected (${vm.reason})`,
        `Instances scale per hour: ${onDemand.details.minInstances}–${onDemand.details.peakInstances} running, billed only for the hours used.`,
        `Monthly instance-hours: ${onDemand.details.instanceHoursPerMonth} (30 identical days × 24 hours).`,
      ],
      { ...onDemand.details, hourlyCurve: onDemand.hourly }
    ),
    makeOption(
      "iaasReserved",
      "Reserved IaaS",
      reserved.compute,
      [
        `${reserved.details.reservedInstances} × ${vm.label} reserved at ${RATE_CARD.reservedIaas.discountPercent}% discount.`,
        `Billed for all ${reserved.details.billedHours} hours regardless of runtime — that is how reservations work.`,
        `Same capacity as on-demand; hourly rate ${reserved.details.discountedHourlyRate} instead of ${reserved.details.onDemandHourlyRate}.`,
      ],
      reserved.details
    ),
    makeOption(
      "paas",
      "PaaS",
      paasResult.compute,
      [
        `₹${RATE_CARD.paas.hourlyRate}/instance-hour, ${RATE_CARD.paas.capacityReqPerSec} req/s raw capacity per instance; sizing uses 70% target utilization (${money(RATE_CARD.paas.capacityReqPerSec * SYSTEM_PARAMS.targetUtilization)} usable req/s).`,
        `${paasResult.details.scalingRule} Instances range ${paasResult.details.minInstances}–${paasResult.details.peakInstances}.`,
        `Monthly instance-hours: ${paasResult.details.instanceHoursPerMonth}.`,
      ],
      paasResult.details
    ),
    makeOption(
      "saas",
      "SaaS",
      saasResult.compute,
      [
        `${saasResult.details.users} users × ₹${RATE_CARD.saas.monthlyRatePerUser}/user/month.`,
        "Unlimited capacity — no instance counting, no scaling delay.",
      ],
      saasResult.details
    ),
    makeOption(
      "onPremise",
      "On-Premise",
      onPrem.compute,
      [
        `${onPrem.details.units} unit(s) × (₹${RATE_CARD.onPremise.initialCost.toLocaleString("en-IN")} ÷ ${RATE_CARD.onPremise.amortizationMonths} months + ₹${RATE_CARD.onPremise.monthlyUpkeep.toLocaleString("en-IN")} upkeep).`,
        `Capacity ${onPrem.details.totalCapacity} req/s; peak traffic ${onPrem.details.peakTraffic} req/s.`,
        "Capacity is fixed — traffic above it cannot be absorbed without buying more hardware.",
      ],
      onPrem.details
    ),
  ];

  // ---- Ranking, cheapest / most expensive, savings ------------------------
  const ranked = rankByTotal(options);
  const cheapest = ranked[0];
  const mostExpensive = ranked[ranked.length - 1];
  const savingsAbsolute = money(mostExpensive.total - cheapest.total);
  const savingsPercent =
    mostExpensive.total > 0
      ? Math.round((savingsAbsolute / mostExpensive.total) * 10000) / 100
      : 0;

  // Difference of every option against the cheapest one.
  const withDiffs = options.map((option) => ({
    ...option,
    differenceVsCheapest: money(option.total - cheapest.total),
    percentAboveCheapest:
      cheapest.total > 0
        ? Math.round(((option.total - cheapest.total) / cheapest.total) * 10000) / 100
        : 0,
  }));

  return {
    workload: {
      name: typeof input.workloadName === "string" && input.workloadName ? input.workloadName : "Unnamed workload",
      users,
      storageGb,
      dataTransferGb,
      peakTraffic: peak,
      averageTraffic:
        Math.round((curve.reduce((a, b) => a + b, 0) / (curve.length || 1)) * 100) / 100,
      trafficSource: "Submitted 24-hour traffic curve",
      calculatedPeakTraffic: peak,
      calculatedAverageTraffic:
        Math.round((curve.reduce((a, b) => a + b, 0) / curve.length) * 100) / 100,
      declaredPeakTraffic: Number.isFinite(toFiniteNumber(input.peakRps))
        ? toFiniteNumber(input.peakRps)
        : null,
      declaredAverageTraffic: Number.isFinite(toFiniteNumber(input.avgRps))
        ? toFiniteNumber(input.avgRps)
        : null,
      vmSelected: vm.label,
      vmReason: vm.reason,
    },
    options: withDiffs,
    ranking: withDiffs
      .map((o) => ({ id: o.id, name: o.name, total: o.total }))
      .sort((a, b) => a.total - b.total),
    cheapest: {
      id: cheapest.id,
      name: cheapest.name,
      total: cheapest.total,
    },
    mostExpensive: {
      id: mostExpensive.id,
      name: mostExpensive.name,
      total: mostExpensive.total,
    },
    savings: {
      absolute: savingsAbsolute,
      percent: savingsPercent,
      definition:
        "Savings compare the most expensive option with the cheapest option for this workload, for one month.",
    },
    systemParams: { ...SYSTEM_PARAMS },
    assumption:
      "A month is modelled as 30 identical copies of your 24-hour curve (720 billing hours), because only one day of traffic was submitted.",
  };
}
