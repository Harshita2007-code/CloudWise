// ============================================================================
// CloudWise — request payload helper
// ----------------------------------------------------------------------------
// The workspace sends ONE body shape to every endpoint:
//
//     { workload: { ...workload fields... }, instanceType?, useCustomParams?, … }
//
// Flat bodies are also common in saved scripts and curl examples:
//
//     { workloadName, users, hourlyTraffic: [...], instanceType }
//
// `unwrapWorkload()` accepts both, so the same JSON can be posted to
// /api/analyze, /api/estimate, /api/recommend and /api/simulate without
// surprises. Sibling keys (instanceType, simulator settings) are kept and the
// nested workload's own fields win when a key exists in both.
// ============================================================================

/**
 * @param {object} payload — request body, nested or flat
 * @returns {object} a flat workload/options object ready for the services
 */
export function unwrapWorkload(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return payload;

  const nested = payload.workload;
  if (!nested || typeof nested !== "object" || Array.isArray(nested)) return payload;

  const { workload: _ignored, ...siblings } = payload;
  return { ...siblings, ...nested };
}
