// ============================================================================
// CloudWise — Cost helpers (Phase 3)
// ----------------------------------------------------------------------------
// Small, pure money/number helpers shared by the cost calculator and every
// chart. Rule of thumb used across the project:
//   • keep FULL precision while calculating
//   • round only when displaying
// ============================================================================

/** Round to a fixed number of decimals (default 2 = paise). */
export function roundTo(value, decimals = 2) {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/** Money rounded to paise — use for anything shown as ₹. */
export function roundMoney(value) {
  return roundTo(value, 2);
}

/** Guard: negative or broken numbers become 0 in money calculations. */
export function nonNegative(value) {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/**
 * Format an amount as Indian Rupees.
 * Uses en-IN grouping (₹1,23,456.78) to match the rate card.
 */
export function formatINR(value, decimals = 2) {
  const n = roundMoney(value);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n);
}

/** Compact ₹ label for chart axes (₹1.2L / ₹12.3k). */
export function formatINRShort(value) {
  const n = roundMoney(value);
  const abs = Math.abs(n);
  if (abs >= 10000000) return `₹${roundTo(n / 10000000, 2)}Cr`;
  if (abs >= 100000) return `₹${roundTo(n / 100000, 2)}L`;
  if (abs >= 1000) return `₹${roundTo(n / 1000, 1)}k`;
  return `₹${roundTo(n, 0)}`;
}

/**
 * Percentage saving between a baseline and a comparison value.
 * Returns 0 when the baseline is 0 (avoids Infinity in the UI).
 */
export function percentSaving(baseline, comparison) {
  if (!Number.isFinite(baseline) || baseline === 0) return 0;
  return roundTo(((baseline - comparison) / baseline) * 100, 2);
}

/** Safe percentage of a whole. */
export function percentOf(part, whole) {
  if (!Number.isFinite(part) || !Number.isFinite(whole) || whole === 0) return 0;
  return roundTo((part / whole) * 100, 2);
}

/** Sum a list of numbers, ignoring junk. */
export function sum(values) {
  if (!Array.isArray(values)) return 0;
  return values.reduce((acc, v) => (Number.isFinite(v) ? acc + v : acc), 0);
}

/** Average of a list (0 for an empty list). */
export function average(values) {
  if (!Array.isArray(values) || values.length === 0) return 0;
  return sum(values) / values.length;
}

/**
 * Rank options from cheapest to most expensive.
 * Ties keep their original order, which keeps output deterministic.
 */
export function rankByTotal(options) {
  return [...options]
    .map((option, index) => ({ option, index }))
    .sort((a, b) => a.option.total - b.option.total || a.index - b.index)
    .map((entry, rank) => ({ ...entry.option, rank: rank + 1 }));
}
