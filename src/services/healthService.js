// ============================================================================
// CloudWise — API service layer
// ============================================================================
// All calls to our own Next.js API routes go through this file (using axios),
// so components never build URLs by hand. Future services (scenarios, etc.)
// will live here too.
// ============================================================================

import axios from "axios";

/**
 * Call GET /api/health and return the parsed JSON body.
 * @returns {Promise<{success: boolean, service: string, status: string, problem: number, commit: string}>}
 */
export async function fetchHealth() {
  const { data } = await axios.get("/api/health");
  return data;
}
