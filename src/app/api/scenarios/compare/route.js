// ============================================================================
// CloudWise — GET /api/scenarios/compare?ids=id1,id2[,id3,id4]
// ----------------------------------------------------------------------------
// Returns 2–4 saved scenarios in the requested order, each as a full snapshot,
// so the comparison view can line them up side by side.
//
// 200 — { success, data: { scenarios: [...] } }
// 400 — fewer than 2 ids, more than 4 ids, or missing ids
// 404 — one of the ids does not exist
// 503 — scenario storage not configured
// ============================================================================

import { NextResponse } from "next/server";
import { getScenariosForComparison, ScenarioError } from "@/services/scenarioService";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const raw = searchParams.get("ids") ?? "";
    const ids = raw
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean);

    const scenarios = await getScenariosForComparison(ids);
    return NextResponse.json({ success: true, data: { scenarios } }, { status: 200 });
  } catch (error) {
    const status = error instanceof ScenarioError ? error.status : 500;
    return NextResponse.json(
      { success: false, error: error.message ?? "Could not compare the scenarios." },
      { status }
    );
  }
}
