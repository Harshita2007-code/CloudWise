// ============================================================================
// CloudWise — Dashboard page
// ============================================================================
// Phase 1 scope: show the REAL official parameters from cloudConfig.js
// (system parameters + rate card) and the live /api/health status.
// No fake statistics — analytics charts arrive in later phases.
// ============================================================================

import Container from "react-bootstrap/Container";
import Row from "react-bootstrap/Row";
import Col from "react-bootstrap/Col";
import Alert from "react-bootstrap/Alert";
import Table from "react-bootstrap/Table";
import Link from "next/link";
import HealthStatus from "@/components/HealthStatus";
import { SYSTEM_PARAMS, RATE_CARD } from "@/config/cloudConfig";
import { formatINR, formatReqPerSec } from "@/utils/format";

export const metadata = {
  title: "Dashboard — CloudWise",
};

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
    <section className="cw-section">
      <Container>
        <h1 className="fw-bold mb-1" style={{ color: "var(--cw-navy)" }}>
          Dashboard
        </h1>
        <p className="text-muted mb-4">
          Official ABES Cloud Hackathon 2026 — Problem 2 parameters, loaded
          live from <code>src/config/cloudConfig.js</code>.
        </p>

        <Alert variant="info" className="rounded-4">
          <strong>Build status: Phase 3 complete.</strong> Workload analysis and
          recommendations (Phase 2), monthly cost comparison and the 24-hour
          elasticity simulator (Phase 3) are live. Everything on this page is
          real configuration data, not sample statistics.
        </Alert>

        {/* Quick links to the working features */}
        <Row className="g-3 mb-4">
          {[
            { href: "/workload", label: "Workload Analysis", desc: "Submit and validate a workload" },
            { href: "/recommendations", label: "Recommendations", desc: "Service + deployment model" },
            { href: "/cost-comparison", label: "Cost Comparison", desc: "Five options, one month" },
            { href: "/elasticity", label: "Elasticity Simulator", desc: "24 hours of scaling" },
            { href: "/how-we-decide", label: "How We Decide", desc: "Every rule documented" },
          ].map((link) => (
            <Col key={link.href} xs={12} sm={6} lg={4} xl>
              <Link href={link.href} className="text-decoration-none">
                <div className="cw-stat-card h-100">
                  <div className="fw-bold" style={{ color: "var(--cw-navy)" }}>
                    {link.label}
                  </div>
                  <div className="text-muted small">{link.desc}</div>
                </div>
              </Link>
            </Col>
          ))}
        </Row>

        <Row className="g-4 mt-1">
          {/* System parameters */}
          <Col lg={7}>
            <div className="cw-widget p-4">
              <h5 className="fw-bold mb-3" style={{ color: "var(--cw-navy)" }}>
                System Parameters
              </h5>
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

          {/* Live API health */}
          <Col lg={5}>
            <div className="cw-widget p-4">
              <h5 className="fw-bold mb-3" style={{ color: "var(--cw-navy)" }}>
                API Health
              </h5>
              <HealthStatus />
            </div>
          </Col>
        </Row>

        {/* Official rate card */}
        <Row className="g-4 mt-1">
          <Col>
            <div className="cw-widget p-4">
              <h5 className="fw-bold mb-3" style={{ color: "var(--cw-navy)" }}>
                Official Rate Card
              </h5>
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
