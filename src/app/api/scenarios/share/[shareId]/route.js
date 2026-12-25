// ============================================================================
// CloudWise — GET /api/scenarios/share/[shareId]
// ----------------------------------------------------------------------------
// Retrieves a saved scenario through its PUBLIC shareable identifier instead of
// its internal id. This is what the shareable page (/scenarios/s/<shareId>)
// uses, so a shared link never reveals the internal database id.
//
// 200 — { success, data: <scenario> }
// 404 — no scenario with that share identifier
// 503 — scenario storage not configured / database unreachable
// ============================================================================

import { NextResponse } from "next/server";
import { getScenarioByShareId, ScenarioError } from "@/services/scenarioService";

export async function GET(_request, { params }) {
  try {
    const { shareId } = await params;
    const scenario = await getScenarioByShareId(shareId);
    return NextResponse.json({ success: true, data: scenario }, { status: 200 });
  } catch (error) {
    const status = error instanceof ScenarioError ? error.status : 500;
    return NextResponse.json(
      { success: false, error: error.message ?? "Could not load the shared scenario." },
      { status }
    );
  }
}
