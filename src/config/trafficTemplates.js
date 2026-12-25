// ============================================================================
// CloudWise — Traffic templates (Phase 2)
// ----------------------------------------------------------------------------
// EDITABLE SAMPLE TEMPLATES — illustrative 24-hour traffic patterns that help
// users get started quickly. They are NOT official ABES data and NOT measured
// production numbers. Users can (and should) edit every value.
//
// Every value is "requests per second" (req/s) for one hour of the day.
// Index 0 = 00:00 … index 23 = 23:00.
// ============================================================================

/** Hour labels from 00:00 to 23:00 — shared by the form, chart and results. */
export const HOUR_LABELS = Array.from({ length: 24 }, (_, i) =>
  `${String(i).padStart(2, "0")}:00`
);

/**
 * Sample traffic templates.
 * id      — value used in the form's template selector
 * name    — label shown to the user
 * note    — honesty disclaimer shown next to the selector
 * values  — 24 numbers (req/s), one per hour
 */
export const TRAFFIC_TEMPLATES = {
  "college-erp": {
    id: "college-erp",
    name: "College ERP Template",
    note:
      "Sample pattern for a college ERP: quiet nights, a morning peak around 09:00–11:00, a lunch dip and a second afternoon peak. Editable sample — not official data.",
    values: [
      2, 2, 2, 2, 2, 3, // 00:00 – 05:00 night
      5, 12, 35, 55, 62, 58, // 06:00 – 11:00 morning rush
      48, 42, 50, 58, 54, 40, // 12:00 – 17:00 afternoon
      25, 15, 9, 6, 4, 3, // 18:00 – 23:00 evening
    ],
  },
  "food-delivery": {
    id: "food-delivery",
    name: "Food Delivery Template",
    note:
      "Sample pattern for a food-delivery app: two meal peaks (lunch ~12:00–13:00 and dinner ~18:00–20:00) with a quiet early morning. Editable sample — not official data.",
    values: [
      1, 1, 1, 1, 1, 2, // 00:00 – 05:00 night
      4, 8, 14, 18, 24, 38, // 06:00 – 11:00 morning
      62, 58, 40, 34, 36, 46, // 12:00 – 17:00 lunch peak + afternoon
      64, 70, 58, 40, 22, 8, // 18:00 – 23:00 dinner peak + night
    ],
  },
};

/** Options rendered in the template selector (manual entry included). */
export const TEMPLATE_OPTIONS = [
  { id: "college-erp", label: "College ERP Template" },
  { id: "food-delivery", label: "Food Delivery Template" },
  { id: "manual", label: "Manual 24-Hour Traffic Input" },
];

/** Create an empty 24-hour curve (used by "Clear values" / fresh forms). */
export function emptyTrafficCurve() {
  return Array(24).fill("");
}
