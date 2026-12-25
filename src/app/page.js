// ============================================================================
// CloudWise — Landing page (home)
// ============================================================================
// Shows the four core features. Features that exist are linked ("Open"), the
// rest still say which phase delivers them.
// The chips under the hero display REAL values imported from cloudConfig.js.
// ============================================================================

import Container from "react-bootstrap/Container";
import Row from "react-bootstrap/Row";
import Col from "react-bootstrap/Col";
import Link from "next/link";
import FeatureCard from "@/components/FeatureCard";
import { SYSTEM_PARAMS, RATE_CARD } from "@/config/cloudConfig";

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
    title: "Workload Analysis & Recommendation",
    description:
      "Describe your application and 24-hour traffic, then get a recommended service model and deployment model with the exact rule and reasoning shown.",
    phase: "Phase 2",
    href: "/workload",
  },
  {
    icon: icons.cost,
    title: "Cost Comparison",
    description:
      "Compare on-demand IaaS, reserved IaaS, PaaS, SaaS and on-premise for one month using the official ABES rate card.",
    phase: "Phase 3",
    href: "/cost-comparison",
  },
  {
    icon: icons.elasticity,
    title: "Elasticity Simulator",
    description:
      "Simulate 24 hours of auto-scaling with the one-hour scale-up delay and see exactly where SLA breaches happen.",
    phase: "Phase 3",
    href: "/elasticity",
  },
  {
    icon: icons.scenarios,
    title: "Saved Scenarios",
    description:
      "Save, revisit and compare your what-if scenarios in the Neon PostgreSQL database.",
    phase: "Phase 4",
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
                <Link href="/workload" className="btn cw-btn-primary">
                  Analyze My Workload
                </Link>
                <Link href="/how-we-decide" className="btn cw-btn-outline">
                  How We Decide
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
                <span className="cw-hero-chip">
                  IaaS from ₹{RATE_CARD.iaasSmall.hourlyRate}/hour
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
              What CloudWise does
            </h2>
            <p className="text-muted">
              Three of the four features are live. Each one is built on the same
              central rate card and the same deterministic rules.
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

      {/* --------------------------- Build status --------------------------- */}
      <section className="cw-section cw-section-alt">
        <Container>
          <Row className="justify-content-center">
            <Col lg={9} className="text-center">
              <h3 className="fw-bold" style={{ color: "var(--cw-navy)" }}>
                Where the build stands
              </h3>
              <p className="text-muted mb-3">
                Phase 1 delivered the Next.js foundation, Bootstrap theme, central
                cloud configuration, Neon PostgreSQL wiring and the{" "}
                <code>/api/health</code> endpoint. Phase 2 added the workload form,
                the deterministic recommendation engine,{" "}
                <code>POST /api/recommend</code> and the mandatory{" "}
                <Link href="/how-we-decide">How We Decide</Link> page. Phase 3 adds
                the monthly cost comparison and the 24-hour elasticity simulator.
              </p>
              <p className="text-muted mb-0">
                Still to come: saved scenarios in the database (Phase 4). Until
                then every workload lives only in your browser tab.
              </p>
            </Col>
          </Row>
        </Container>
      </section>
    </>
  );
}
