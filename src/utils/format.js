// ============================================================================
// CloudWise — Formatting helpers
// ============================================================================
// Small, reusable helpers. Future phases (cost calculator, charts) will use
// these so numbers are always displayed consistently (Indian Rupee format).
// ============================================================================

/**
 * Format a number as Indian Rupees, e.g. 240000 -> "₹2,40,000".
 * @param {number} value
 * @returns {string}
 */
export function formatINR(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

/**
 * Format a requests-per-second capacity, e.g. 400 -> "400 req/s".
 * @param {number} value
 * @returns {string}
 */
export function formatReqPerSec(value) {
  if (value === Infinity) return "Unlimited";
  return `${value} req/s`;
}
