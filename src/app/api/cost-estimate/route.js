// ============================================================================
// CloudWise — /api/cost-estimate  (compatible alias)
// ----------------------------------------------------------------------------
// This path existed before `/api/estimate` became the mandatory endpoint, so it
// is kept working for any saved scripts or bookmarks. It is NOT a second
// implementation: the handlers are re-exported from the canonical route, so
// both paths always return exactly the same breakdown.
//
// Prefer POST /api/estimate in new code.
// ============================================================================

export { POST, GET } from "@/app/api/estimate/route";
