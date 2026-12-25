// ============================================================================
// CloudWise — /api/scenarios/[id]
// ----------------------------------------------------------------------------
// GET    — full saved snapshot (inputs + results).
// DELETE — remove the scenario.
//
// 200 / 200 / 400 / 404 / 503 (storage not configured) / 500
// ============================================================================

import { NextResponse } from "next/server";
import { getScenario, deleteScenario, ScenarioError } from "@/services/scenarioService";

export async function GET(_request, { params }) {
  try {
    const { id } = await params;
    const scenario = await getScenario(id);
    return NextResponse.json({ success: true, data: scenario }, { status: 200 });
  } catch (error) {
    const status = error instanceof ScenarioError ? error.status : 500;
    return NextResponse.json(
      { success: false, error: error.message ?? "Could not load the scenario." },
      { status }
    );
  }
}

export async function DELETE(_request, { params }) {
  try {
    const { id } = await params;
    const result = await deleteScenario(id);
    return NextResponse.json({ success: true, data: result }, { status: 200 });
  } catch (error) {
    const status = error instanceof ScenarioError ? error.status : 500;
    return NextResponse.json(
      { success: false, error: error.message ?? "Could not delete the scenario." },
      { status }
    );
  }
}
