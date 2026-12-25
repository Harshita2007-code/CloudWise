// ============================================================================
// CloudWise — POST /api/analyze
// ----------------------------------------------------------------------------
// One request, one workload, three results. The Cloud Analysis Workspace uses
// this endpoint so the recommendation, the cost comparison and the elasticity
// simulation can never drift apart: they are all computed from the exact same
// submitted workload in a single pass.
//
// Body:
//   {
//     "workload": { workloadName, applicationType, appDelivery, users,
//                   avgRps, peakRps, hourlyTraffic[24], storageGb,
//                   dataTransferGb, osControl, campusRestriction,
//                   nonRestrictedOutside },
//     "instanceType": "iaasSmall",          // optional (simulator machine)
//     "useCustomParams": false,             // optional advanced scenario
//     "targetUtilization": 0.7, "minInstances": 1, "scaleUpDelayHours": 1
//   }
//
// 200 — { success, data: { inputs, recommendation, cost, elasticity, meta } }
// 400 — { success:false, error, errors }   (field-level validation)
// 405 — any other method
// ============================================================================

import { NextResponse } from "next/server";
import { validateAnalysisInput, runFullAnalysis } from "@/services/analysisService";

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

  const validation = validateAnalysisInput(payload);
  if (!validation.valid) {
    return NextResponse.json(
      {
        success: false,
        error: "The workload is incomplete or invalid.",
        errors: validation.errors,
        hourlyCells: validation.hourlyCells,
        warnings: validation.warnings,
      },
      { status: 400 }
    );
  }

  const data = runFullAnalysis(payload);
  return NextResponse.json({ success: true, data }, { status: 200 });
}

export async function GET() {
  return NextResponse.json(
    {
      success: false,
      error: "Method not allowed. Send POST /api/analyze with a workload JSON body.",
    },
    { status: 405 }
  );
}
