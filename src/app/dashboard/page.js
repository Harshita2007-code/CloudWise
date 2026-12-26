// ============================================================================
// CloudWise — Dashboard
// ----------------------------------------------------------------------------
// The product surface: three feature cards (workspace, saved scenarios, how it
// works), the reference configuration, the pricing model and live API status.
// ============================================================================

import Container from "react-bootstrap/Container";
import Row from "react-bootstrap/Row";
import Col from "react-bootstrap/Col";
import Table from "react-bootstrap/Table";
import Link from "next/link";
import HealthStatus from "@/components/HealthStatus";
import { SYSTEM_PARAMS, RATE_CARD } from "@/config/cloudConfig";
import { formatINR, formatReqPerSec } from "@/utils/format";

export const metadata = {
  title: "Dashboard — CloudWise",
};

const FEATURE_CARDS = [
  {
    href: "/workspace",
    title: "Cloud Analysis Workspace",
    text: "Configure your workload, get cloud recommendations, compare costs, and simulate elasticity in one place.",
    cta: "Open workspace",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 3v18h18" />
        <path d="M7 15v3" />
        <path d="M12 10v8" />
        <path d="M17 6v12" />
      </svg>
    ),
  },
  {
    href: "/scenarios",
    title: "Saved Scenarios",
    text: "Revisit, manage, share, and compare previously saved workload analyses.",
    cta: "Open scenario library",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z" />
        <polyline points="17 21 17 13 7 13 7 21" />
        <polyline points="7 3 7 8 15 8" />
      </svg>
    ),
  },
  {
    href: "/how-it-works",
    title: "How It Works",
    text: "Understand cloud service models, deployment models, pricing assumptions, and recommendation rules.",
    cta: "Read the documentation",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 16v-4" />
        <path d="M12 8h.01" />
      </svg>
    ),
  },
];

export default function DashboardPage() {
  const params = [
    {
      label: "Target Utilization",
      value: `${Math.round(SYSTEM_PARAMS.targetUtilization * 100)}%`,
    },
    { label: "Min Instances", value: SYSTEM_PARAMS.minInstances },
    { label: "Scale-Up Delay", value: `${SYSTEM_PARAMS.scaleUpDelayHours} hour` },
    { label: "Billing Month", value: `${SYSTEM_PARAMS.billingMonthDays} days` },
    { label: "Billing Hours", value: SYSTEM_PARAMS.billingHours },
  ];

  const rateRows = [
    {
      service: RATE_CARD.iaasSmall.name,
      price: `${formatINR(RATE_CARD.iaasSmall.hourlyRate)}/hour`,
      capacity: formatReqPerSec(RATE_CARD.iaasSmall.capacityReqPerSec),
    },
    {
      service: RATE_CARD.iaasMedium.name,
      price: `${formatINR(RATE_CARD.iaasMedium.hourlyRate)}/hour`,
      capacity: formatReqPerSec(RATE_CARD.iaasMedium.capacityReqPerSec),
    },
    {
      service: RATE_CARD.iaasLarge.name,
      price: `${formatINR(RATE_CARD.iaasLarge.hourlyRate)}/hour`,
      capacity: formatReqPerSec(RATE_CARD.iaasLarge.capacityReqPerSec),
    },
    {
      service: RATE_CARD.reservedIaas.name,
      price: `${RATE_CARD.reservedIaas.discountPercent}% discount`,
      capacity: `Billed ${RATE_CARD.reservedIaas.billingHours} hrs`,
    },
    {
      service: RATE_CARD.paas.name,
      price: `${formatINR(RATE_CARD.paas.hourlyRate)}/hour`,
      capacity: formatReqPerSec(RATE_CARD.paas.capacityReqPerSec),
    },
    {
      service: RATE_CARD.saas.name,
      price: `${formatINR(RATE_CARD.saas.monthlyRatePerUser)}/user/month`,
      capacity: formatReqPerSec(RATE_CARD.saas.capacityReqPerSec),
    },
    {
      service: RATE_CARD.onPremise.name,
      price: `${formatINR(RATE_CARD.onPremise.initialCost)} upfront`,
      capacity: formatReqPerSec(RATE_CARD.onPremise.capacityReqPerSec),
    },
    {
      service: RATE_CARD.storage.name,
      price: `${formatINR(RATE_CARD.storage.ratePerGbMonth)}/GB-month`,
      capacity: "—",
    },
    {
      service: RATE_CARD.dataTransfer.name,
      price: `${formatINR(RATE_CARD.dataTransfer.ratePerGb)}/GB`,
      capacity: "—",
    },
  ];

  return (
    <section className="cw-section cw-surface-page pt-5 pb-5">
      <Container>
        <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 mb-4">
          <div>
            <h1 className="fw-bold mb-1" style={{ color: "var(--cw-navy)", letterSpacing: "-0.02em" }}>
              Dashboard
            </h1>
            <p className="text-muted mb-0">
              Your cloud workload analysis and cost optimization tools, plus the reference
              configuration and pricing model every estimate is built on.
            </p>
          </div>
          <div className="d-flex flex-wrap gap-2">
            <Link href="/scenarios" className="btn btn-outline-secondary fw-semibold px-3">
              View Scenarios
            </Link>
            <Link href="/workspace" className="btn cw-btn-primary px-3">
              New Analysis
            </Link>
          </div>
        </div>

        {/* Feature cards */}
        <Row className="g-4 mb-4">
          {FEATURE_CARDS.map((card) => (
            <Col key={card.href} lg={4}>
              <Link href={card.href} className="cw-dash-card h-100">
                <div className="cw-icon-badge mb-3">{card.icon}</div>
                <h5 className="fw-bold mb-2" style={{ color: "var(--cw-navy)" }}>
                  {card.title}
                </h5>
                <p className="text-muted">{card.text}</p>
                <span className="cw-dash-card-cta">{card.cta} →</span>
              </Link>
            </Col>
          ))}
        </Row>

        <Row className="g-4">
          {/* Reference configuration */}
          <Col lg={7}>
            <div className="cw-widget p-4 h-100">
              <h5 className="fw-bold mb-1" style={{ color: "var(--cw-navy)" }}>
                Reference configuration
              </h5>
              <p className="text-muted small mb-3">
                The sizing and billing parameters used by every calculation.
              </p>
              <Row className="g-3">
                {params.map((p) => (
                  <Col key={p.label} xs={6} md={4}>
                    <div className="cw-param-label">{p.label}</div>
                    <div className="cw-param-value">{p.value}</div>
                  </Col>
                ))}
              </Row>
            </div>
          </Col>

          {/* API status */}
          <Col lg={5}>
            <div className="cw-widget p-4 h-100">
              <h5 className="fw-bold mb-1" style={{ color: "var(--cw-navy)" }}>
                Service status
              </h5>
              <p className="text-muted small mb-3">Live check of the CloudWise API.</p>
              <HealthStatus />
            </div>
          </Col>
        </Row>

        {/* Pricing model */}
        <Row className="g-4 mt-1">
          <Col>
            <div className="cw-widget p-4">
              <h5 className="fw-bold mb-1" style={{ color: "var(--cw-navy)" }}>
                CloudWise Reference Pricing Model
              </h5>
              <p className="text-muted small mb-3">
                Illustrative rates used to compare deployment options on equal terms. These
                are estimates for comparison, not live market prices, provider quotations or
                actual charges.
              </p>
              <Table responsive hover className="cw-table mb-0 align-middle">
                <thead>
                  <tr>
                    <th>Service</th>
                    <th>Price</th>
                    <th>Capacity</th>
                  </tr>
                </thead>
                <tbody>
                  {rateRows.map((row) => (
                    <tr key={row.service}>
                      <td className="fw-semibold">{row.service}</td>
                      <td>{row.price}</td>
                      <td>{row.capacity}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          </Col>
        </Row>
      </Container>
    </section>
  );
}
