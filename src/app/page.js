// ============================================================================
// CloudWise — Home
// ============================================================================
// Product landing page: what CloudWise is, the three things you can do, and how
// the analysis works. The chips under the hero show real reference values from
// cloudConfig.js.
// ============================================================================

import Container from "react-bootstrap/Container";
import Row from "react-bootstrap/Row";
import Col from "react-bootstrap/Col";
import Link from "next/link";
import FeatureCard from "@/components/FeatureCard";
import { SYSTEM_PARAMS, RATE_CARD } from "@/config/cloudConfig";

const icons = {
  workspace: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 3v18h18" />
      <path d="M7 15v3" />
      <path d="M12 10v8" />
      <path d="M17 6v12" />
    </svg>
  ),
  scenarios: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z" />
      <polyline points="17 21 17 13 7 13 7 21" />
      <polyline points="7 3 7 8 15 8" />
    </svg>
  ),
  how: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 16v-4" />
      <path d="M12 8h.01" />
    </svg>
  ),
};

const FEATURES = [
  {
    icon: icons.workspace,
    title: "Cloud Analysis Workspace",
    description:
      "Configure your workload once and get a recommended service model, a five-option monthly cost comparison and a 24-hour elasticity simulation in one place.",
    href: "/workspace",
    cta: "Start an analysis",
  },
  {
    icon: icons.scenarios,
    title: "Saved Scenarios",
    description:
      "Keep every analysis you run, reopen it later, share it with a link and compare plans side by side.",
    href: "/scenarios",
    cta: "Open scenario library",
  },
  {
    icon: icons.how,
    title: "How It Works",
    description:
      "The complete rule set and pricing assumptions behind every recommendation and every rupee.",
    href: "/how-it-works",
    cta: "Read the details",
  },
];

const STEPS = [
  {
    step: "1",
    title: "Describe your workload",
    text: "Application type, users, average and peak request rates, a 24-hour traffic curve, storage and data transfer.",
  },
  {
    step: "2",
    title: "See the recommendation and the costs",
    text: "A service model and deployment model with the reasoning behind them, plus five deployment options priced for a month.",
  },
  {
    step: "3",
    title: "Simulate scaling and save",
    text: "Replay the day hour by hour to see SLA breaches, idle capacity and savings — then save the scenario to revisit or share.",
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
                <span className="text-cyan-accent">CloudWise</span>
              </h1>
              <p className="lead mt-2">Cloud Workload Analysis &amp; Cost Optimization</p>
              <p className="mt-3" style={{ color: "#9fc7e8" }}>
                Analyze your application workload, discover suitable cloud deployment
                options, compare infrastructure costs, and understand how elastic scaling can
                improve resource utilization.
              </p>

              <div className="d-flex flex-wrap gap-3 justify-content-center mt-4">
                <Link href="/workspace" className="btn cw-btn-primary">
                  Start an Analysis
                </Link>
                <Link href="/how-it-works" className="btn cw-btn-outline">
                  How It Works
                </Link>
              </div>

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
              What you can do
            </h2>
            <p className="text-muted">
              One workspace, one workload, one consistent set of answers.
            </p>
          </div>

          <Row className="g-4">
            {FEATURES.map((feature) => (
              <Col key={feature.title} xs={12} md={4}>
                <FeatureCard {...feature} />
              </Col>
            ))}
          </Row>
        </Container>
      </section>

      {/* ------------------------------ Steps ------------------------------- */}
      <section className="cw-section cw-section-alt">
        <Container>
          <div className="text-center mb-5">
            <h2 className="fw-bold" style={{ color: "var(--cw-navy)" }}>
              Three steps to a decision
            </h2>
            <p className="text-muted mb-0">
              No separate forms, no repeated data entry — the same workload drives every
              result.
            </p>
          </div>

          <Row className="g-4">
            {STEPS.map((item) => (
              <Col key={item.step} md={4}>
                <div className="cw-widget p-4 h-100">
                  <div className="cw-step-badge mb-3">{item.step}</div>
                  <h5 className="fw-bold" style={{ color: "var(--cw-navy)" }}>
                    {item.title}
                  </h5>
                  <p className="text-muted mb-0">{item.text}</p>
                </div>
              </Col>
            ))}
          </Row>

          <div className="text-center mt-5">
            <Link href="/workspace" className="btn cw-btn-primary">
              Open the Cloud Analysis Workspace
            </Link>
          </div>
        </Container>
      </section>

      {/* --------------------------- Pricing note --------------------------- */}
      <section className="cw-section">
        <Container>
          <Row className="justify-content-center">
            <Col lg={8} className="text-center">
              <h4 className="fw-bold" style={{ color: "var(--cw-navy)" }}>
                Illustrative pricing, transparent rules
              </h4>
              <p className="text-muted mb-0">
                Costs are calculated with the CloudWise Reference Pricing Model — a published
                set of rates used to compare deployment options on equal terms. They are
                estimates for planning, not live market prices or provider quotations, and
                CloudWise is not affiliated with any cloud vendor. Every recommendation and
                every formula is documented on{" "}
                <Link href="/how-it-works">How It Works</Link>.
              </p>
            </Col>
          </Row>
        </Container>
      </section>
    </>
  );
}
