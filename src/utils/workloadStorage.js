// ============================================================================
// CloudWise — sessionStorage bridge between phases
// ----------------------------------------------------------------------------
// Phase 2 rule: a workload lives ONLY in the browser tab (sessionStorage).
// Nothing is written to the database yet — persistence arrives in Phase 4.
//
// Keys:
//   cloudwise.workload            — the submitted workload payload
//   cloudwise.recommendation      — the recommendation result (for debugging)
//
// All functions are guarded so they never throw during server-side rendering.
// ============================================================================

export const WORKLOAD_KEY = "cloudwise.workload";
export const RECOMMENDATION_KEY = "cloudwise.recommendation";

/** Save the workload payload for the next pages (cost / elasticity). */
export function saveWorkload(payload) {
  if (typeof window === "undefined") return false;
  try {
    window.sessionStorage.setItem(WORKLOAD_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

/** Read the stored workload, or null when the tab has none. */
export function loadWorkload() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(WORKLOAD_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

/** Store the recommendation result (optional, used by later phases). */
export function saveRecommendation(result) {
  if (typeof window === "undefined") return false;
  try {
    window.sessionStorage.setItem(RECOMMENDATION_KEY, JSON.stringify(result));
    return true;
  } catch {
    return false;
  }
}

/** Read the stored recommendation result, or null. */
export function loadRecommendation() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(RECOMMENDATION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** Remove both keys ("Analyze another workload"). */
export function clearWorkloadData() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(WORKLOAD_KEY);
    window.sessionStorage.removeItem(RECOMMENDATION_KEY);
  } catch {
    /* ignore */
  }
}

/** True when the stored workload has a usable 24-hour curve. */
export function hasUsableWorkload(workload) {
  return Boolean(
    workload &&
      Array.isArray(workload.hourlyTraffic) &&
      workload.hourlyTraffic.length === 24
  );
}
