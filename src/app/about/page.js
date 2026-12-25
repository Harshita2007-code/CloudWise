// ============================================================================
// CloudWise — About  (/about)
// ----------------------------------------------------------------------------
// Product introduction: what CloudWise does, how it decides, what it does NOT
// claim, and how the pricing model works.
// ============================================================================

import Container from "react-bootstrap/Container";
import Row from "react-bootstrap/Row";
import Col from "react-bootstrap/Col";
import Link from "next/link";
import { SYSTEM_PARAMS, RATE_CARD } from "@/config/cloudConfig";
import { RULES_VERSION } from "@/services/recommendationService";

export const metadata = {
  title: "About — CloudWise",
  description:
    "CloudWise — Cloud Workload Analysis & Cost Optimization. Analyze workloads, compare deployment options and understand elastic scaling.",
};

export default function AboutPage() {
  return (
    <section className="cw-section pt-5">
      <Container>
        <Row className="justify-content-center">
          <Col lg={9}>
            <h1 className="fw-bold mb-2" style={{ color: "var(--cw-navy)" }}>
              About CloudWise
            </h1>
            <p className="lead text-muted">
              CloudWise is a cloud workload analysis and cost optimization tool. Analyze your
              application workload, discover suitable cloud deployment options, compare
              infrastructure costs, and understand how elastic scaling can improve resource
              utilization.
            </p>

            <div className="cw-form-section mt-4">
              <h4 className="fw-bold mb-3" style={{ color: "var(--cw-navy)" }}>
                What CloudWise does
              </h4>
              <Row className="g-3">
                {[
                  {
                    title: "Analyze a workload",
                    text: "Describe an application once — users, request rates, a 24-hour traffic curve, storage and data transfer — and see how it behaves through the day.",
                  },
                  {
                    title: "Recommend a cloud model",
                    text: "Get a service model (IaaS, PaaS or SaaS) and a deployment model (public, private, hybrid) with the exact rule, reasons, advantages and limitations behind each choice.",
                  },
                  {
                    title: "Compare monthly costs",
                    text: "Price five options side by side — on-demand IaaS, reserved IaaS, PaaS, SaaS and on-premise — with compute, storage and transfer broken out.",
                  },
                  {
                    title: "Simulate elasticity",
                    text: "Replay the same 24 hours hour by hour with a one-hour scale-up delay, and see where capacity falls short, how much idle capacity fixed provisioning wastes and what scaling saves.",
                  },
                ].map((item) => (
                  <Col md={6} key={item.title}>
                    <div className="cw-alt-box h-100">
                      <h6 className="fw-bold mb-1">{item.title}</h6>
                      <p className="mb-0 text-muted small">{item.text}</p>
                    </div>
                  </Col>
                ))}
              </Row>
            </div>

            <div className="cw-form-section mt-4">
              <h4 className="fw-bold mb-3" style={{ color: "var(--cw-navy)" }}>
                How it reaches its answers
              </h4>
              <p className="text-muted">
                CloudWise is deliberately transparent. Every recommendation shows the rule
                that produced it, every price comes from one published pricing model, and the
                same inputs always produce the same outputs — the analysis is deterministic,
                with no random or hidden weighting. The full rule set and formulas are
                documented on the{" "}
                <Link href="/how-it-works">How It Works</Link> page.
              </p>
              <ul className="text-muted mb-0">
                <li>
                  <strong>Reference configuration:</strong>{" "}
                  {Math.round(SYSTEM_PARAMS.targetUtilization * 100)}% target utilization,{" "}
                  {SYSTEM_PARAMS.minInstances} minimum instance,{" "}
                  {SYSTEM_PARAMS.scaleUpDelayHours}-hour scale-up delay,{" "}
                  {SYSTEM_PARAMS.billingHours}-hour billing month.
                </li>
                <li>
                  <strong>Rules version:</strong> {RULES_VERSION}.
                </li>
                <li>
                  <strong>Saved scenarios:</strong> analyses you save are stored with the
                  workload they were built from, so you can revisit or compare them later.
                </li>
              </ul>
            </div>

            <div className="cw-form-section mt-4">
              <h4 className="fw-bold mb-3" style={{ color: "var(--cw-navy)" }}>
                What CloudWise does not claim
              </h4>
              <ul className="text-muted mb-0">
                <li>
                  CloudWise is <strong>not affiliated with any cloud provider</strong>. It
                  does not resell, broker or represent any vendor&apos;s services.
                </li>
                <li>
                  Cost figures are <strong>illustrative estimates</strong> produced with the{" "}
                  <strong>CloudWise Reference Pricing Model</strong> (₹
                  {RATE_CARD.iaasSmall.hourlyRate}/hour small instances up to ₹
                  {RATE_CARD.iaasLarge.hourlyRate}/hour large instances, ₹
                  {RATE_CARD.storage.ratePerGbMonth}/GB-month storage, ₹
                  {RATE_CARD.dataTransfer.ratePerGb}/GB transfer). They are not live market
                  prices, not provider quotations and not invoices.
                </li>
                <li>
                  Monthly figures extrapolate a 24-hour traffic curve across{" "}
                  {SYSTEM_PARAMS.billingMonthDays} identical days. Real traffic varies, and
                  real bills include taxes, support plans and commitments that are outside
                  this model.
                </li>
              </ul>
            </div>

            <div className="cw-form-section mt-4">
              <h4 className="fw-bold mb-3" style={{ color: "var(--cw-navy)" }}>
                Under the hood
              </h4>
              <p className="text-muted mb-2">
                CloudWise is built as a modern web application: Next.js App Router with React
                on the front end, Bootstrap for layout, Chart.js for visualization, and
                Neon PostgreSQL (through the serverless driver, with plain parameterised SQL)
                for saved scenarios. All calculations run in reusable
                service modules — the same code powers the interface and the public API — and
                the deployment is a standard managed hosting setup.
              </p>
              <div className="d-flex flex-wrap gap-2">
                {[
                  "Next.js (App Router)",
                  "React",
                  "Bootstrap 5",
                  "Chart.js",
                  "Neon PostgreSQL",
                  "@neondatabase/serverless",
                ].map((tech) => (
                  <span key={tech} className="cw-tech-pill">
                    {tech}
                  </span>
                ))}
              </div>
            </div>

            <div className="d-flex flex-wrap gap-2 mt-4">
              <Link href="/workspace" className="btn cw-btn-primary">
                Open the Cloud Analysis Workspace
              </Link>
              <Link href="/how-it-works" className="btn btn-outline-secondary">
                Read how it works
              </Link>
            </div>
          </Col>
        </Row>
      </Container>
    </section>
  );
}
