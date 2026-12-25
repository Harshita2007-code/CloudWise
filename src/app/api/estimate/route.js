// ============================================================================
// CloudWise — POST /api/estimate  (the mandatory cost-estimate endpoint)
// ----------------------------------------------------------------------------
// Accepts a WORKLOAD JSON and returns the complete cost breakdown.
//
// Request body — the workload can be sent in either shape:
//
//   { "workload": { ...workload fields... } }        ← what /workspace sends
//   { ...workload fields... }                        ← flat
//
//   workload = {
//     "workloadName": "Student Portal",
//     "applicationType": "College ERP / Student Portal",
//     "appDelivery": "own",
//     "users": 5000,
//     "avgRps": 27,
//     "peakRps": 62,
//     "hourlyTraffic": [24 numbers, req/s],
//     "storageGb": 200,
//     "dataTransferGb": 400,
//     "osControl": "no",
//     "campusRestriction": "yes",
//     "nonRestrictedOutside": "yes"
//   }
//
// Only users / storageGb / dataTransferGb / hourlyTraffic drive the pricing
// model; the other fields are accepted (and echoed back) so the payload can be
// the same object the workspace already has.
//
// Response 200:
//   { success: true, data: {
//       workload:   { name, users, storageGb, dataTransferGb, peakTraffic,
//                     averageTraffic, vmSelected, vmReason },
//       options:    [ five options, each with compute / storage / transfer /
//                     total / notes / details / differenceVsCheapest ],
//       ranking:    [ { id, name, total } ] cheapest first,
//       cheapest:   { id, name, total },
//       mostExpensive: { id, name, total },
//       savings:    { absolute, percent, definition },
//       systemParams: { targetUtilization: 0.7, minInstances: 1,
//                       scaleUpDelayHours: 1, billingMonthDays: 30,
//                       billingHours: 720 },
//       assumption: "A month is modelled as 30 identical copies of your
//                    24-hour curve (720 billing hours)…"
//   } }
//
// 400 — invalid input (per-field errors), 405 — wrong method.
//
// There is ONE pricing engine behind this route (src/services/
// costCalculationService.js) and it reads every rate from
// src/config/cloudConfig.js. `/api/cost-estimate` is kept as a compatible alias
// of this exact handler — not a second implementation.
// ============================================================================

import { NextResponse } from "next/server";
import {
  validateCostInput,
  estimateCosts,
} from "@/services/costCalculationService";
import { unwrapWorkload } from "@/lib/payload";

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

  const workload = unwrapWorkload(payload);
  if (!workload || typeof workload !== "object" || Array.isArray(workload)) {
    return NextResponse.json(
      { success: false, error: "A workload object is required." },
      { status: 400 }
    );
  }

  const validation = validateCostInput(workload);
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

  const data = estimateCosts(workload);
  return NextResponse.json({ success: true, data }, { status: 200 });
}

export async function GET() {
  return NextResponse.json(
    {
      success: false,
      error: "Method not allowed. Send POST /api/estimate with a workload JSON body.",
    },
    { status: 405 }
  );
}
