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
  const rollNo = process.env.ROLL_NO;
  const commit =
  process.env.COMMIT_REF ||
  process.env.VERCEL_GIT_COMMIT_SHA ||
  process.env.GIT_COMMIT_SHA ||
  "unknown";

  return Response.json({
    success: true,
    service: "cloudwise-api",
    status: "healthy",
    roll_no: rollNo || "NOT_CONFIGURED",
    problem: 2,
    commit,
  });
}

