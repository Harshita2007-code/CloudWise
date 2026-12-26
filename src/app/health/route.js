export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({
    success: true,
    service: "cloudwise-api",
    status: "healthy",
    roll_no: process.env.ROLL_NO || "NOT_CONFIGURED",
    problem: 2,
    commit: process.env.CLOUDWISE_COMMIT || "unknown",
  });
}