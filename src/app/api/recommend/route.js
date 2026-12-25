// ============================================================================
// CloudWise — POST /api/recommend
// ----------------------------------------------------------------------------
// Validates a workload payload, runs the deterministic recommendation engine
// and returns the full recommendation result.
//
// Status codes:
//   200 — valid workload
//   400 — invalid workload (field errors returned) or malformed JSON body
//
// Body: { ...workload fields... } OR { "workload": { ...fields... } } — both work.
//   405 — any method other than POST
//
// The engine itself lives in src/services/recommendationService.js so the
// same logic is reused by the form, the results page and this API.
// ============================================================================

import { NextResponse } from "next/server";
import {
  validateWorkload,
  recommendWorkload,
} from "@/services/recommendationService";
import { unwrapWorkload } from "@/lib/payload";

export async function POST(request) {
  // 1) Parse the JSON body. A broken body is a client error.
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

  // 2) Validate. Invalid data is never processed.
  //    The workload may be nested ({"workload": {…}}) or flat — both are accepted.
  const workload = unwrapWorkload(payload);
  const validation = validateWorkload(workload);
  if (!validation.valid) {
    return NextResponse.json(
      {
        success: false,
        error: "Workload validation failed.",
        errors: validation.errors,
        hourlyCells: validation.hourlyCells,
        warnings: validation.warnings,
      },
      { status: 400 }
    );
  }

  // 3) Run the deterministic engine (same input always -> same output).
  const data = recommendWorkload(workload);

  // 4) Return the recommendation.
  return NextResponse.json({ success: true, data }, { status: 200 });
}

// Other methods are rejected explicitly (405 Method Not Allowed).
export async function GET() {
  return NextResponse.json(
    {
      success: false,
      error:
        "Method not allowed. Send POST /api/recommend with a workload JSON body.",
    },
    { status: 405 }
  );
}
