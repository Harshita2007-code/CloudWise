// ============================================================================
// CloudWise — /api/scenarios
// ----------------------------------------------------------------------------
// GET  — list saved scenarios (newest first).
//        When no database is configured this returns 200 with
//        { configured: false, scenarios: [], message } so the UI can explain
//        honestly that storage is not set up — it never pretends otherwise.
//
// POST — save a scenario: { name, description?, workload, instanceType? }.
//        The analysis is RECOMPUTED on the server before storing, so the client
//        cannot dictate the numbers.
//        201 on success, 400 on invalid input, 503 when storage is unavailable.
// ============================================================================

import { NextResponse } from "next/server";
import {
  listScenarios,
  createScenario,
  ScenarioError,
} from "@/services/scenarioService";

export async function GET() {
  try {
    const data = await listScenarios();
    return NextResponse.json({ success: true, data }, { status: 200 });
  } catch (error) {
    const status = error instanceof ScenarioError ? error.status : 500;
    return NextResponse.json(
      { success: false, error: error.message ?? "Could not list scenarios." },
      { status }
    );
  }
}

export async function POST(request) {
  let payload;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return NextResponse.json(
      { success: false, error: "Request body must be a JSON object." },
      { status: 400 }
    );
  }

  try {
    const scenario = await createScenario(payload);
    return NextResponse.json({ success: true, data: scenario }, { status: 201 });
  } catch (error) {
    if (error instanceof ScenarioError) {
      return NextResponse.json(
        {
          success: false,
          error: error.message,
          ...(error.details ? { errors: error.details } : {}),
        },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { success: false, error: error.message ?? "Could not save the scenario." },
      { status: 500 }
    );
  }
}
