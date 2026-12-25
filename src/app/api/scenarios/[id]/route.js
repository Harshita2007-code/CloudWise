// ============================================================================
// CloudWise — /api/scenarios/[id]
// ----------------------------------------------------------------------------
// GET    — full saved snapshot (inputs + results + share id).
// PATCH  — update a scenario (name / description / workload).
// PUT    — alias of PATCH (same rules), for clients that prefer PUT.
// DELETE — remove the scenario.
//
// Status codes: 200 ok · 400 invalid input · 404 no such scenario ·
//               503 storage not configured / database unreachable · 500 other
// Every SQL statement behind these handlers is parameterised.
// ============================================================================

import { NextResponse } from "next/server";
import {
  getScenario,
  updateScenario,
  deleteScenario,
  ScenarioError,
} from "@/services/scenarioService";

/** Shared error → HTTP response mapping. */
function failure(error, fallback) {
  const status = error instanceof ScenarioError ? error.status : 500;
  return NextResponse.json(
    {
      success: false,
      error: error.message ?? fallback,
      ...(error instanceof ScenarioError && error.details ? { errors: error.details } : {}),
    },
    { status }
  );
}

export async function GET(_request, { params }) {
  try {
    const { id } = await params;
    const scenario = await getScenario(id);
    return NextResponse.json({ success: true, data: scenario }, { status: 200 });
  } catch (error) {
    return failure(error, "Could not load the scenario.");
  }
}

async function handleUpdate(request, params) {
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
    const { id } = await params;
    const scenario = await updateScenario(id, payload);
    return NextResponse.json({ success: true, data: scenario }, { status: 200 });
  } catch (error) {
    return failure(error, "Could not update the scenario.");
  }
}

export async function PATCH(request, { params }) {
  return handleUpdate(request, params);
}

export async function PUT(request, { params }) {
  return handleUpdate(request, params);
}

export async function DELETE(_request, { params }) {
  try {
    const { id } = await params;
    const result = await deleteScenario(id);
    return NextResponse.json({ success: true, data: result }, { status: 200 });
  } catch (error) {
    return failure(error, "Could not delete the scenario.");
  }
}
