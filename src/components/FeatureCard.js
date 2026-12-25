// ============================================================================
// CloudWise — Reusable feature card
// ============================================================================
// Props:
//   icon        — SVG element shown in the badge
//   title       — feature name
//   description — one-line explanation
//   phase       — which future phase delivers it (e.g. "Phase 2")
// ============================================================================

import Card from "react-bootstrap/Card";

export default function FeatureCard({ icon, title, description, phase }) {
  return (
    <Card className="cw-feature-card p-4">
      <div className="cw-icon-badge mb-3">{icon}</div>
      <h5 className="fw-bold" style={{ color: "var(--cw-navy)" }}>
        {title}
      </h5>
      <p className="text-muted flex-grow-1">{description}</p>
      <span className="cw-badge-phase align-self-start">
        Coming in {phase}
      </span>
    </Card>
  );
}
