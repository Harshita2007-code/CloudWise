// ============================================================================
// CloudWise — Scaling helpers (Phase 3)
// ----------------------------------------------------------------------------
// The ONE place where the "how many instances do I need?" formula lives.
// Both the cost calculator and the elasticity simulator import from here, so
// the two features can never disagree with each other.
//
// Official formula (from the hackathon problem statement):
//     required instances = CEILING( requests per second / (capacity × 0.70) )
//     ...but never fewer than the minimum (1)
//
// "capacity" is the requests/second a single instance can handle, and 0.70 is
// the official target utilization: we deliberately keep 30% headroom so a
// machine is never driven to 100% CPU.
// ============================================================================

import { SYSTEM_PARAMS, RATE_CARD } from "@/config/cloudConfig";
import { HOUR_LABELS } from "@/config/trafficTemplates";

/**
 * Selectable compute options for the elasticity simulator.
 * Values are imported from the central rate card — never re-typed here.
 */
export const INSTANCE_TYPES = {
  iaasSmall: {
    key: "iaasSmall",
    label: "IaaS VM Small",
    shortLabel: "Small",
    hourlyRate: RATE_CARD.iaasSmall.hourlyRate,
    capacityReqPerSec: RATE_CARD.iaasSmall.capacityReqPerSec,
    specs: "2 vCPU · 4 GB RAM",
    family: "iaas",
  },
  iaasMedium: {
    key: "iaasMedium",
    label: "IaaS VM Medium",
    shortLabel: "Medium",
    hourlyRate: RATE_CARD.iaasMedium.hourlyRate,
    capacityReqPerSec: RATE_CARD.iaasMedium.capacityReqPerSec,
    specs: "4 vCPU · 8 GB RAM",
    family: "iaas",
  },
  iaasLarge: {
    key: "iaasLarge",
    label: "IaaS VM Large",
    shortLabel: "Large",
    hourlyRate: RATE_CARD.iaasLarge.hourlyRate,
    capacityReqPerSec: RATE_CARD.iaasLarge.capacityReqPerSec,
    specs: "8 vCPU · 16 GB RAM",
    family: "iaas",
  },
  paas: {
    key: "paas",
    label: "PaaS instance",
    shortLabel: "PaaS",
    hourlyRate: RATE_CARD.paas.hourlyRate,
    capacityReqPerSec: RATE_CARD.paas.capacityReqPerSec,
    specs: "150 req/s · scales one instance at a time",
    family: "paas",
  },
};

/** Look up an instance type or return null. */
export function getInstanceSpec(instanceType) {
  return INSTANCE_TYPES[instanceType] ?? null;
}

/**
 * Coerce anything to a finite, non-negative number (or NaN).
 * Guards against "", null, "abc", -5 and similar form junk.
 */
export function toFiniteNumber(value) {
  if (value === "" || value === null || value === undefined) return NaN;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : NaN;
}

/**
 * CEILING helper that tolerates floating-point noise.
 * ceil(70.000000001) must be 71, but ceil(69.999999999 of 70) must be 70.
 */
export function safeCeil(value) {
  if (!Number.isFinite(value)) return NaN;
  return Math.ceil(value - 1e-9);
}

/**
 * Required instances for one traffic value.
 *
 * @param {number} requestsPerSecond — demand for the hour
 * @param {number} capacityReqPerSec — capacity of ONE instance
 * @param {number} [targetUtilization] — official 0.70
 * @param {number} [minInstances] — official 1
 * @returns {number} whole number of instances (≥ minInstances)
 */
export function requiredInstances(
  requestsPerSecond,
  capacityReqPerSec,
  targetUtilization = SYSTEM_PARAMS.targetUtilization,
  minInstances = SYSTEM_PARAMS.minInstances
) {
  const demand = toFiniteNumber(requestsPerSecond);
  const capacity = toFiniteNumber(capacityReqPerSec);

  if (!Number.isFinite(capacity) || capacity <= 0) return minInstances;
  if (!Number.isFinite(demand) || demand <= 0) return minInstances;

  const usablePerInstance = capacity * targetUtilization;
  if (usablePerInstance <= 0) return minInstances;

  const count = safeCeil(demand / usablePerInstance);
  return Math.max(minInstances, count);
}

/**
 * Effective capacity in req/s for a set of active instances.
 * This is the capacity we are willing to USE at the target utilization —
 * the SLA test compares demand against exactly this number.
 */
export function effectiveCapacity(
  instances,
  capacityReqPerSec,
  targetUtilization = SYSTEM_PARAMS.targetUtilization
) {
  const n = toFiniteNumber(instances);
  const cap = toFiniteNumber(capacityReqPerSec);
  if (!Number.isFinite(n) || !Number.isFinite(cap)) return 0;
  return Math.max(0, n) * cap * targetUtilization;
}

/**
 * Validate a 24-hour traffic curve.
 * @returns {{valid:boolean, curve:number[], error:string|null, cellErrors:Object}}
 */
export function validateTrafficCurve(hourlyTraffic) {
  const cellErrors = {};

  if (!Array.isArray(hourlyTraffic)) {
    return {
      valid: false,
      curve: [],
      error: "hourlyTraffic must be an array of 24 numbers.",
      cellErrors,
    };
  }
  if (hourlyTraffic.length !== 24) {
    return {
      valid: false,
      curve: [],
      error: `hourlyTraffic must contain exactly 24 values (received ${hourlyTraffic.length}).`,
      cellErrors,
    };
  }

  const curve = hourlyTraffic.map((raw, i) => {
    const n = toFiniteNumber(raw);
    if (!Number.isFinite(n) || n < 0) {
      cellErrors[i] = `${HOUR_LABELS[i]} must be a non-negative number.`;
      return NaN;
    }
    return n;
  });

  const invalid = Object.keys(cellErrors).length > 0;
  return {
    valid: !invalid,
    curve: invalid ? [] : curve,
    error: invalid
      ? "Every hour must contain a non-negative number of requests per second."
      : null,
    cellErrors,
  };
}

/** Convenience: peak of a curve. */
export function peakOf(curve) {
  return Array.isArray(curve) && curve.length
    ? Math.max(...curve.map((v) => toFiniteNumber(v)).filter(Number.isFinite))
    : 0;
}
