// ============================================================================
// CloudWise — Section 2: Cloud Recommendation
// ----------------------------------------------------------------------------
// Renders the deterministic recommendation bundle produced by
// recommendationService.js. Used by the Cloud Analysis Workspace and by the
// saved-scenario detail view, so both always look identical.
//
// Props:
//   recommendation — the `recommendation` object from /api/analyze
// ============================================================================

"use client";

import Row from "react-bootstrap/Row";
import Col from "react-bootstrap/Col";
import Table from "react-bootstrap/Table";
import Alert from "react-bootstrap/Alert";
import Badge from "react-bootstrap/Badge";
import TrafficChart from "@/components/TrafficChart";
import { HOUR_LABELS } from "@/config/trafficTemplates";

/** One model block: what it is, why, when, pros, cons, alternative. */
function ModelBlock({ title, model, chipClass, fullNameFallback }) {
  if (!model) return null;
  return (
    <>
      <div className="cw-rec-hero mb-4">
        <div>
          <div className="cw-rec-label">Recommended {title.toLowerCase()}</div>
          <div className={`cw-model-chip ${chipClass}`}>{model.name}</div>
        </div>
        <div className="cw-rule-badge">
          <span className="cw-rule-badge-label">Rule applied</span>
          <span>{model.ruleApplied}</span>
        </div>
      </div>

      <p className="mb-4">{model.definition}</p>

      <Row className="g-3">
        <Col lg={6}>
          <div className="cw-alt-box h-100">
            <h6 className="fw-bold mb-2" style={{ color: "var(--cw-navy)" }}>
              Why this model for your workload
            </h6>
            <ul className="mb-0 ps-3">
              {(model.why ?? []).map((line) => (
                <li key={line} className="mb-2">
                  {line}
                </li>
              ))}
            </ul>
          </div>
        </Col>

        <Col lg={6}>
          <div className="cw-alt-box h-100">
            <h6 className="fw-bold mb-2" style={{ color: "var(--cw-navy)" }}>
              When it is appropriate
            </h6>
            <p className="mb-0">{model.whenAppropriate ?? fullNameFallback}</p>
          </div>
        </Col>

        <Col md={6}>
          <div className="cw-alt-box h-100">
            <h6 className="fw-bold mb-2 text-success">Advantages</h6>
            <ul className="mb-0 ps-3">
              {(model.advantages ?? []).map((a) => (
                <li key={a} className="mb-1">
                  {a}
                </li>
              ))}
            </ul>
          </div>
        </Col>

        <Col md={6}>
          <div className="cw-alt-box h-100">
            <h6 className="fw-bold mb-2 text-danger">Limitations</h6>
            <ul className="mb-0 ps-3">
              {(model.limitations ?? []).map((l) => (
                <li key={l} className="mb-1">
                  {l}
                </li>
              ))}
            </ul>
          </div>
        </Col>

        {model.alternative && (
          <Col xs={12}>
            <div className="cw-alt-box">
              <h6 className="fw-bold mb-1" style={{ color: "var(--cw-navy)" }}>
                Alternative worth considering: {model.alternative.name}
              </h6>
              <p className="mb-0 text-muted">{model.alternative.reason}</p>
            </div>
          </Col>
        )}
      </Row>
    </>
  );
}

export default function RecommendationSection({ recommendation }) {
  if (!recommendation) return null;

  const t = recommendation.trafficAnalysis ?? {};
  const summary = recommendation.workloadSummary ?? {};

  const summaryRows = [
    ["Workload name", summary.name],
    ["Application type", summary.applicationType],
    ["Application delivery", summary.appDelivery],
    ["Users", typeof summary.users === "number" ? summary.users.toLocaleString("en-IN") : summary.users],
    ["Average requests/s", summary.avgRps],
    ["Peak requests/s", summary.peakRps],
    ["Storage (GB)", summary.storageGb],
    ["Monthly data transfer (GB)", summary.dataTransferGb],
    ["OS-level control needed", summary.osControl],
    ["Data must stay on campus", summary.campusRestriction],
    ["Non-restricted parts may run outside", summary.nonRestrictedOutside],
    ["Traffic curve source", summary.trafficTemplate],
  ];

  return (
    <div id="recommendation" className="cw-workspace-section">
      <div className="cw-section-heading">
        <span className="cw-step-badge">2</span>
        <div>
          <h2 className="fw-bold mb-0">Cloud Recommendation</h2>
          <p className="text-muted mb-0">
            Recommended service model and deployment model, with the exact rule and
            reasoning behind each choice (rules version {recommendation.rulesVersion}).
          </p>
        </div>
      </div>

      {recommendation.warnings?.length > 0 && (
        <Alert variant="warning" className="rounded-4">
          <strong>Traffic warning:</strong>
          <ul className="mb-0 mt-2 ps-3">
            {recommendation.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </Alert>
      )}

      {recommendation.assumptions?.length > 0 && (
        <Alert variant="info" className="rounded-4">
          <strong>Assumptions made:</strong>
          <ul className="mb-0 mt-2 ps-3">
            {recommendation.assumptions.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </Alert>
      )}

      <div className="cw-subsection">
        <h5 className="cw-subheading">Service model</h5>
        <ModelBlock
          title="Service Model"
          model={recommendation.serviceModel}
          chipClass="cw-chip-service"
        />
      </div>

      <div className="cw-subsection">
        <h5 className="cw-subheading">Deployment model</h5>
        <ModelBlock
          title="Deployment Model"
          model={recommendation.deploymentModel}
          chipClass="cw-chip-deploy"
        />
      </div>

      <div className="cw-alt-box mb-4">
        <Badge bg="light" text="dark" className="mb-2 border">
          Note
        </Badge>
        <p className="mb-0">{recommendation.communityNote}</p>
      </div>

      {/* Workload summary as submitted */}
      <div className="cw-subsection">
        <h5 className="cw-subheading">Workload summary</h5>
        <Table responsive bordered className="cw-table align-middle mb-0">
          <tbody>
            {summaryRows.map(([label, value]) => (
              <tr key={label}>
                <th style={{ width: "45%" }}>{label}</th>
                <td>{value}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>

      {/* Traffic analysis */}
      <div className="cw-subsection">
        <h5 className="cw-subheading">Traffic analysis</h5>
        <Row className="g-3 mb-3">
          {[
            ["Average", `${t.average} req/s`],
            ["Peak", `${t.peak} req/s`],
            ["Lowest", `${t.lowest} req/s`],
            ["Peak hour", t.peakHour],
          ].map(([label, value]) => (
            <Col key={label} xs={6} md={3}>
              <div className="cw-stat-card">
                <div className="cw-param-label">{label}</div>
                <div className="cw-param-value">{value}</div>
              </div>
            </Col>
          ))}
        </Row>

        <div className="cw-chart-box">
          <TrafficChart
            labels={HOUR_LABELS}
            values={t.hourlyTraffic ?? []}
            height={280}
            label="Submitted 24-hour traffic (req/s)"
          />
        </div>
      </div>

      <p className="text-muted small mt-3 mb-0">{recommendation.disclaimer}</p>
    </div>
  );
}
