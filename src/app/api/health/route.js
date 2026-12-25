// ============================================================================
// CloudWise — GET /api/health
// ----------------------------------------------------------------------------
// Public health-check endpoint. Response format is UNCHANGED and built by the
// shared helper in src/lib/health.js (the same payload `GET /health` returns):
//
//   {
//     "success": true,
//     "service": "cloudwise-api",
//     "status": "healthy",
//     "problem": 2,
//     "commit": "<actual git commit hash>"
//   }
// ============================================================================

import { NextResponse } from "next/server";
import { buildHealthPayload } from "@/lib/health";

export async function GET() {
  return NextResponse.json(buildHealthPayload(), { status: 200 });
}
