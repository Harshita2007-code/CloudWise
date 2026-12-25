// ============================================================================
// CloudWise — Reusable feature card
// ----------------------------------------------------------------------------
// Props:
//   icon        — SVG element shown in the badge
//   title       — feature name
//   description — one-line explanation
//   phase       — which phase delivers it (e.g. "Phase 3")
//   href        — when provided, the feature is LIVE and the card links to it
// ============================================================================

import Card from "react-bootstrap/Card";
import Link from "next/link";

export default function FeatureCard({ icon, title, description, phase, href }) {
  const isLive = Boolean(href);

  return (
    <Card className={`cw-feature-card p-4 ${isLive ? "cw-feature-live" : ""}`}>
      <div className="cw-icon-badge mb-3">{icon}</div>
      <h5 className="fw-bold" style={{ color: "var(--cw-navy)" }}>
        {title}
      </h5>
      <p className="text-muted flex-grow-1">{description}</p>

      {isLive ? (
        <Link href={href} className="cw-badge-live align-self-start">
          Open · {phase}
        </Link>
      ) : (
        <span className="cw-badge-phase align-self-start">
          Coming in {phase}
        </span>
      )}
    </Card>
  );
}
