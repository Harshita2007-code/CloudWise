// ============================================================================
// CloudWise — Landing page (home)
// ============================================================================
// Phase 1 scope: welcome message + the four planned features shown as
// "coming in later phases". NO fake calculations or statistics are shown.
// The small chips under the hero display REAL values imported from the
// central cloudConfig.js (the official ABES parameters).
// ============================================================================

import Container from "react-bootstrap/Container";
import Row from "react-bootstrap/Row";
import Col from "react-bootstrap/Col";
import Link from "next/link";
import FeatureCard from "@/components/FeatureCard";
import { SYSTEM_PARAMS } from "@/config/cloudConfig";

// Inline SVG icons (stroke style, currentColor) — one per feature card.
const icons = {
  workload: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 3v18h18" />
      <path d="M7 15v3" />
      <path d="M12 10v8" />
      <path d="M17 6v12" />
    </svg>
  ),
  cost: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4" />
      <path d="M3 5v14a2 2 0 0 0 2 2h16v-5" />
      <path d="M18 12a2 2 0 0 0 0 4h4v-4Z" />
    </svg>
  ),
  elasticity: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
      <polyline points="16 7 22 7 22 13" />
    </svg>
  ),
  scenarios: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z" />
      <polyline points="17 21 17 13 7 13 7 21" />
      <polyline points="7 3 7 8 15 8" />
    </svg>
  ),
};

const FEATURES = [
  {
    icon: icons.workload,
    title: "Workload Analysis",
    description:
      "Analyze your application's request load and capacity needs to understand how many instances you really require.",
    phase: "Phase 2",
  },
  {
    icon: icons.cost,
    title: "Cost Optimization",
    description:
      "Compare IaaS, PaaS, SaaS and on-premise options using the official ABES rate card and find the cheapest fit.",
    phase: "Phase 3",
  },
  {
    icon: icons.elasticity,
    title: "Elasticity Simulation",
    description:
      "Simulate auto-scaling behaviour over time — see how instances scale up and down against the 70% utilization target.",
    phase: "Phase 4",
  },
  {
    icon: icons.scenarios,
    title: "Saved Scenarios",
    description:
      "Save, revisit and compare your what-if scenarios. Stored safely in the Neon PostgreSQL database.",
    phase: "Phase 5",
  },
];

export default function HomePage() {
  return (
    <>
      {/* ------------------------------- Hero ------------------------------- */}
      <section className="cw-hero">
        <Container>
          <Row className="justify-content-center text-center">
            <Col lg={9}>
              <h1>
                Welcome to <span className="text-cyan-accent">CloudWise</span>
              </h1>
              <p className="lead mt-3">
                Your intelligent cloud service and cost advisor.
              </p>
              <p className="mt-3" style={{ color: "#9fc7e8" }}>
                Built for the ABES Cloud Hackathon 2026 — Problem 2. CloudWise
                helps you pick the right cloud model and keep costs under
                control.
              </p>

              <div className="d-flex flex-wrap gap-3 justify-content-center mt-4">
                <Link href="/dashboard" className="btn cw-btn-primary">
                  Open Dashboard
                </Link>
                <Link href="/api/health" className="btn cw-btn-outline">
                  View API Health
                </Link>
              </div>

              {/* Real official parameters, imported from cloudConfig.js */}
              <div className="d-flex flex-wrap gap-2 justify-content-center mt-5">
                <span className="cw-hero-chip">
                  Target utilization: {Math.round(SYSTEM_PARAMS.targetUtilization * 100)}%
                </span>
                <span className="cw-hero-chip">
                  Min instances: {SYSTEM_PARAMS.minInstances}
                </span>
                <span className="cw-hero-chip">
                  Scale-up delay: {SYSTEM_PARAMS.scaleUpDelayHours} hour
                </span>
                <span className="cw-hero-chip">
                  Billing: {SYSTEM_PARAMS.billingHours} hrs/month
                </span>
              </div>
            </Col>
          </Row>
        </Container>
      </section>

      {/* ----------------------------- Features ----------------------------- */}
      <section className="cw-section">
        <Container>
          <div className="text-center mb-5">
            <h2 className="fw-bold" style={{ color: "var(--cw-navy)" }}>
              What CloudWise will do
            </h2>
            <p className="text-muted">
              Four core features, delivered phase by phase. Phase 1 (this
              build) is the foundation — the features below arrive next.
            </p>
          </div>

          <Row className="g-4">
            {FEATURES.map((feature) => (
              <Col key={feature.title} xs={12} sm={6} lg={3}>
                <FeatureCard {...feature} />
              </Col>
            ))}
          </Row>
        </Container>
      </section>

      {/* ------------------------- Phase 1 notice --------------------------- */}
      <section className="cw-section cw-section-alt">
        <Container>
          <Row className="justify-content-center">
            <Col lg={8} className="text-center">
              <h3 className="fw-bold" style={{ color: "var(--cw-navy)" }}>
                Phase 1 — Foundation is ready
              </h3>
              <p className="text-muted mb-0">
                The Next.js app, Bootstrap 5 theme, central cloud
                configuration, Neon PostgreSQL connection setup and the
                <code> /api/health </code>
                endpoint are all in place. The recommendation engine, cost
                calculator and elasticity simulation arrive in the next
                phases.
              </p>
            </Col>
          </Row>
        </Container>
      </section>
    </>
  );
}
