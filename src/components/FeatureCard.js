// ============================================================================
// CloudWise — Reusable feature card
// ----------------------------------------------------------------------------
// Props:
//   icon        — SVG element shown in the badge
//   title       — feature name
//   description — one-line explanation
//   href        — where the card links
//   cta         — link label (defaults to "Open")
// ============================================================================

import Card from "react-bootstrap/Card";
import Link from "next/link";

export default function FeatureCard({ icon, title, description, href, cta = "Open" }) {
  return (
    <Card className="cw-feature-card p-4">
      <div className="cw-icon-badge mb-3">{icon}</div>
      <h5 className="fw-bold" style={{ color: "var(--cw-navy)" }}>
        {title}
      </h5>
      <p className="text-muted flex-grow-1">{description}</p>
      {href && (
        <Link href={href} className="cw-badge-live align-self-start">
          {cta} →
        </Link>
      )}
    </Card>
  );
}
