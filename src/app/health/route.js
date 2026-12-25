// ============================================================================
// CloudWise — GET /health
// ----------------------------------------------------------------------------
// The mandatory health endpoint, served at the bare path `/health`.
//
// The payload is IDENTICAL to `/api/health` (same service, same fields, same
// shape) because both are built by the same function — there is no second
// implementation to drift. `/api/health` stays exactly as it was.
//
//   200 { success: true, service: "cloudwise-api", status: "healthy",
//         problem: 2, commit: "<real git hash>" }
// ============================================================================

import { NextResponse } from "next/server";
import { buildHealthPayload } from "@/lib/health";

export async function GET() {
  return NextResponse.json(buildHealthPayload(), { status: 200 });
}
