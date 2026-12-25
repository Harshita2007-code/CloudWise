// ============================================================================
// CloudWise — Full analysis orchestrator
// ----------------------------------------------------------------------------
// ONE function that turns a single workload into all three deliverables:
//
//     workload  →  recommendation  +  cost comparison  +  elasticity simulation
//
// Why this exists: the three features must never disagree. The workspace sends
// the workload once and gets one consistent bundle back, and saved scenarios are
// recomputed server-side with exactly the same code path.
//
// The maths itself still lives in its own modules:
//   • recommendationService.js   (rules + validation)
//   • costCalculationService.js  (five-option monthly costs)
//   • elasticityService.js       (hour-by-hour scaling simulation)
// ============================================================================

import {
  validateWorkload,
  recommendWorkload,
  RULES_VERSION,
} from "@/services/recommendationService";
import { estimateCosts } from "@/services/costCalculationService";
import { simulateDay } from "@/services/elasticityService";
import { getInstanceSpec } from "@/utils/scalingHelpers";

/** Instance types the analysis accepts (defaults to the smallest IaaS VM). */
export const DEFAULT_INSTANCE_TYPE = "iaasSmall";

/**
 * Validate an analysis request.
 * @param {object} payload — { workload | ...workloadFields, instanceType?, useCustomParams?, ... }
 */
export function validateAnalysisInput(payload) {
  const input = payload ?? {};

  // Accept either { workload: {...} } or the workload fields at the top level.
  const workload = input.workload && typeof input.workload === "object" ? input.workload : input;

  const workloadCheck = validateWorkload(workload);
  const errors = { ...workloadCheck.errors };

  const instanceType = input.instanceType ?? DEFAULT_INSTANCE_TYPE;
  const spec = getInstanceSpec(instanceType);
  if (!spec) {
    errors.instanceType =
      "instanceType must be one of: iaasSmall, iaasMedium, iaasLarge, paas.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    hourlyCells: workloadCheck.hourlyCells,
    warnings: workloadCheck.warnings,
    workload,
    instanceType: spec ? instanceType : DEFAULT_INSTANCE_TYPE,
  };
}

/**
 * Run the full deterministic analysis.
 * @param {object} payload — workload fields (+ optional instanceType / custom simulation params)
 * @returns {object} { inputs, recommendation, cost, elasticity, meta }
 */
export function runFullAnalysis(payload) {
  const input = payload ?? {};
  const workload = input.workload && typeof input.workload === "object" ? input.workload : input;
  const instanceType = getInstanceSpec(input.instanceType) ? input.instanceType : DEFAULT_INSTANCE_TYPE;

  // One normalised workload object is shared by all three engines.
  const normalizedWorkload = {
    workloadName: String(workload.workloadName ?? "").trim(),
    applicationType: String(workload.applicationType ?? ""),
    appDelivery: String(workload.appDelivery ?? ""),
    users: Number(workload.users),
    avgRps: Number(workload.avgRps),
    peakRps: Number(workload.peakRps),
    hourlyTraffic: Array.isArray(workload.hourlyTraffic)
      ? workload.hourlyTraffic.map((v) => Number(v))
      : [],
    storageGb: Number(workload.storageGb),
    dataTransferGb: Number(workload.dataTransferGb),
    osControl: String(workload.osControl ?? ""),
    campusRestriction: String(workload.campusRestriction ?? ""),
    nonRestrictedOutside: String(workload.nonRestrictedOutside ?? ""),
  };

  // 1) Recommendation — deterministic rules
  const recommendation = recommendWorkload(normalizedWorkload);

  // 2) Cost comparison — five options from the reference pricing model
  const cost = estimateCosts({
    workloadName: normalizedWorkload.workloadName,
    users: normalizedWorkload.users,
    storageGb: normalizedWorkload.storageGb,
    dataTransferGb: normalizedWorkload.dataTransferGb,
    hourlyTraffic: normalizedWorkload.hourlyTraffic,
    avgRps: normalizedWorkload.avgRps,
    peakRps: normalizedWorkload.peakRps,
  });

  // 3) Elasticity — hour-by-hour simulation on the same curve
  const elasticity = simulateDay({
    hourlyTraffic: normalizedWorkload.hourlyTraffic,
    instanceType,
    useCustomParams: input.useCustomParams === true,
    targetUtilization: input.targetUtilization,
    minInstances: input.minInstances,
    scaleUpDelayHours: input.scaleUpDelayHours,
  });

  return {
    inputs: {
      workload: normalizedWorkload,
      instanceType,
      useCustomParams: input.useCustomParams === true,
    },
    recommendation,
    cost,
    elasticity,
    meta: {
      rulesVersion: RULES_VERSION,
      pricingModel: "CloudWise Reference Pricing Model",
      generatedAt: new Date().toISOString(),
    },
  };
}
