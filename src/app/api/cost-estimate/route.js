// ============================================================================
// CloudWise — POST /api/cost-estimate  (Phase 3)
// ----------------------------------------------------------------------------
// Body:
//   {
//     "workloadName": "ABES Student Portal",
//     "users": 5000,
//     "storageGb": 250,
//     "dataTransferGb": 400,
//     "hourlyTraffic": [24 numbers]
//   }
//
// Response (200): all five options with compute / storage / transfer / total,
// the cheapest and most expensive option, and the savings between them.
//
// 400 — invalid input (field errors returned), 405 — wrong HTTP method.
// ============================================================================

import { NextResponse } from "next/server";
import {
  validateCostInput,
  estimateCosts,
} from "@/services/costCalculationService";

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

  const validation = validateCostInput(payload);
  if (!validation.valid) {
    return NextResponse.json(
      {
        success: false,
        error: "Cost estimate input is invalid.",
        errors: validation.errors,
      },
      { status: 400 }
    );
  }

  const data = estimateCosts(payload);
  return NextResponse.json({ success: true, data }, { status: 200 });
}

export async function GET() {
  return NextResponse.json(
    {
      success: false,
      error:
        "Method not allowed. Send POST /api/cost-estimate with a workload JSON body.",
    },
    { status: 405 }
  );
}
