// ============================================================================
// CloudWise — sessionStorage bridge between pages
// ----------------------------------------------------------------------------
// A workload lives in the browser tab (sessionStorage) so refreshing or moving
// between pages keeps it. Permanent records are opt-in: pressing "Save Scenario"
// in the workspace stores the analysis in the database (see /scenarios).
//
// Keys:
//   cloudwise.workload            — the submitted workload payload
//   cloudwise.recommendation      — the recommendation result (for debugging)
//   cloudwise.simulator           — simulator settings to restore once
//                                   (written by a saved scenario's "Restore in
//                                   workspace" button, read and cleared by the
//                                   workspace on mount)
//
// All functions are guarded so they never throw during server-side rendering.
// ============================================================================

export const WORKLOAD_KEY = "cloudwise.workload";
export const RECOMMENDATION_KEY = "cloudwise.recommendation";
export const SIMULATOR_KEY = "cloudwise.simulator";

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

/** Store the recommendation result for the current tab (optional). */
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

/** Store simulator settings that the workspace should apply once on mount. */
export function saveSimulatorSettings(settings) {
  if (typeof window === "undefined") return false;
  if (!settings || typeof settings !== "object") return false;
  try {
    window.sessionStorage.setItem(SIMULATOR_KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

/** Read pending simulator settings, or null. Does not clear them. */
export function loadSimulatorSettings() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SIMULATOR_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

/** Remove the pending simulator settings (after the workspace applied them). */
export function clearSimulatorSettings() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(SIMULATOR_KEY);
  } catch {
    /* ignore */
  }
}

/** Remove both keys ("Analyze another workload"). */
export function clearWorkloadData() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(WORKLOAD_KEY);
    window.sessionStorage.removeItem(RECOMMENDATION_KEY);
    window.sessionStorage.removeItem(SIMULATOR_KEY);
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
