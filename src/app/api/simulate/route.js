// ============================================================================
// CloudWise — POST /api/simulate
// ----------------------------------------------------------------------------
// Body:
//   {
//     "hourlyTraffic": [24 numbers],
//     "instanceType": "iaasSmall" | "iaasMedium" | "iaasLarge" | "paas",
//     "useCustomParams": false,
//     "targetUtilization": 0.7,      // optional, only when useCustomParams
//     "minInstances": 1,             // optional, only when useCustomParams
//     "scaleUpDelayHours": 1         // optional, only when useCustomParams
//   }
//
// Response (200): hour-by-hour simulation (required vs active instances,
// capacity, cost, breach status) plus fixed-vs-elastic comparison, waste,
// savings and SLA breaches.
//
// 400 — invalid input, 405 — wrong HTTP method.
// ============================================================================

import { NextResponse } from "next/server";
import { unwrapWorkload } from "@/lib/payload";
import {
  validateSimulationInput,
  simulateDay,
} from "@/services/elasticityService";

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

  // Accepts a nested ({"workload": {…}}) or flat body — same shape as the
  // other CloudWise endpoints.
  const simulationInput = unwrapWorkload(payload);
  const validation = validateSimulationInput(simulationInput);
  if (!validation.valid) {
    return NextResponse.json(
      {
        success: false,
        error: "Simulation input is invalid.",
        errors: validation.errors,
      },
      { status: 400 }
    );
  }

  const data = simulateDay(simulationInput);
  return NextResponse.json({ success: true, data }, { status: 200 });
}

export async function GET() {
  return NextResponse.json(
    {
      success: false,
      error: "Method not allowed. Send POST /api/simulate with a JSON body.",
    },
    { status: 405 }
  );
}
