// ============================================================================
// CloudWise — /recommendations  (Phase 2)
// ----------------------------------------------------------------------------
// Reads the workload from sessionStorage, sends it to POST /api/recommend and
// renders the recommendation:
//   A. Service model      B. Deployment model
//   C. Workload summary   D. Traffic analysis
//   E. Next steps (cost comparison arrives in Phase 3)
//
// If the tab has no workload (e.g. the user refreshed after closing the tab)
// we show a friendly empty state with a link back to /workload.
// ============================================================================

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Container from "react-bootstrap/Container";
import Row from "react-bootstrap/Row";
import Col from "react-bootstrap/Col";
import Alert from "react-bootstrap/Alert";
import Badge from "react-bootstrap/Badge";
import Spinner from "react-bootstrap/Spinner";
import Button from "react-bootstrap/Button";
import Table from "react-bootstrap/Table";
import TrafficChart from "@/components/TrafficChart";
import { HOUR_LABELS } from "@/config/trafficTemplates";
import {
  loadWorkload,
  saveRecommendation,
  clearWorkloadData,
} from "@/utils/workloadStorage";

/** One "definition / why / pros / cons / alternative" block. */
function ModelSection({ step, title, model, badgeClass }) {
  if (!model) return null;
  return (
    <div className="cw-form-section mb-4">
      <div className="cw-form-section-head">
        <span className="cw-step-badge">{step}</span>
        <div>
          <h5 className="fw-bold mb-0">{title}</h5>
          <div className="text-muted small">{model.fullName}</div>
        </div>
      </div>

      <div className="cw-rec-hero mb-4">
        <div>
          <div className="cw-rec-label">Recommended {title.toLowerCase()}</div>
          <div className={`cw-model-chip ${badgeClass}`}>{model.name}</div>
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
              {model.why.map((line) => (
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
            <p className="mb-0">{model.whenAppropriate}</p>
          </div>
        </Col>

        <Col md={6}>
          <div className="cw-alt-box h-100">
            <h6 className="fw-bold mb-2 text-success">Advantages</h6>
            <ul className="mb-0 ps-3">
              {model.advantages.map((a) => (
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
              {model.limitations.map((l) => (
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
    </div>
  );
}

export default function RecommendationsPage() {
  const router = useRouter();
  const [state, setState] = useState({ status: "loading", data: null, error: null });

  useEffect(() => {
    const workload = loadWorkload();

    if (!workload) {
      setState({ status: "empty", data: null, error: null });
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const res = await fetch("/api/recommend", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(workload),
        });
        const json = await res.json();

        if (cancelled) return;

        if (!res.ok || !json.success) {
          setState({
            status: "error",
            data: null,
            error:
              json.error ||
              "The recommendation engine could not process this workload.",
            fieldErrors: json.errors ?? null,
          });
          return;
        }

        saveRecommendation(json.data);
        setState({ status: "ready", data: json.data, error: null });
      } catch {
        if (!cancelled) {
          setState({
            status: "error",
            data: null,
            error:
              "Could not reach the recommendation API. Please check that the server is running and try again.",
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // ---- Loading ------------------------------------------------------------
  if (state.status === "loading") {
    return (
      <section className="cw-section">
        <Container className="text-center py-5">
          <Spinner animation="border" style={{ color: "var(--cw-cyan)" }} />
          <p className="text-muted mt-3 mb-0">Analyzing your workload…</p>
        </Container>
      </section>
    );
  }

  // ---- No workload in this tab -------------------------------------------
  if (state.status === "empty") {
    return (
      <section className="cw-section">
        <Container>
          <Row className="justify-content-center">
            <Col lg={8}>
              <div className="cw-widget p-5 text-center">
                <h2 className="fw-bold mb-2" style={{ color: "var(--cw-navy)" }}>
                  No workload found in this tab
                </h2>
                <p className="text-muted">
                  Recommendations are generated from the workload you submit.
                  Because CloudWise keeps workload data in this browser tab only
                  (no database records yet), it disappears when the tab is closed
                  or refreshed from a fresh session.
                </p>
                <Link href="/workload" className="btn cw-btn-primary mt-2">
                  Go to Workload Analysis
                </Link>
              </div>
            </Col>
          </Row>
        </Container>
      </section>
    );
  }

  // ---- API error ----------------------------------------------------------
  if (state.status === "error") {
    return (
      <section className="cw-section">
        <Container>
          <Row className="justify-content-center">
            <Col lg={8}>
              <div className="cw-widget p-5">
                <h2 className="fw-bold mb-3" style={{ color: "var(--cw-navy)" }}>
                  We could not generate a recommendation
                </h2>
                <Alert variant="danger" className="rounded-4">
                  {state.error}
                </Alert>
                {state.fieldErrors && (
                  <ul className="text-muted small">
                    {Object.entries(state.fieldErrors).map(([field, msg]) => (
                      <li key={field}>
                        <strong>{field}:</strong> {msg}
                      </li>
                    ))}
                  </ul>
                )}
                <Link href="/workload" className="btn cw-btn-primary">
                  Review my workload
                </Link>
              </div>
            </Col>
          </Row>
        </Container>
      </section>
    );
  }

  // ---- Ready --------------------------------------------------------------
  const d = state.data;
  const t = d.trafficAnalysis;

  const summaryRows = [
    ["Workload name", d.workloadSummary.name],
    ["Application type", d.workloadSummary.applicationType],
    ["Application delivery", d.workloadSummary.appDelivery],
    ["Users", d.workloadSummary.users.toLocaleString("en-IN")],
    ["Average requests/s", d.workloadSummary.avgRps],
    ["Peak requests/s", d.workloadSummary.peakRps],
    ["Storage (GB)", d.workloadSummary.storageGb],
    ["Monthly data transfer (GB)", d.workloadSummary.dataTransferGb],
    ["OS-level control needed", d.workloadSummary.osControl],
    ["Data must stay on campus", d.workloadSummary.campusRestriction],
    ["Non-restricted parts may run outside", d.workloadSummary.nonRestrictedOutside],
    ["Traffic curve source", d.workloadSummary.trafficTemplate],
  ];

  return (
    <section className="cw-section pt-5">
      <Container>
        <div className="mb-4">
          <span className="cw-badge-phase">Phase 2 · Step 2 of 3</span>
          <h1 className="fw-bold mt-2 mb-1" style={{ color: "var(--cw-navy)" }}>
            Your Cloud Recommendation
          </h1>
          <p className="text-muted mb-0">
            Generated from your workload by deterministic, documented rules
            (rules version {d.rulesVersion}). Same answers always give the same
            result.
          </p>
        </div>

        {/* Assumptions & warnings — always visible, never hidden */}
        {d.warnings?.length > 0 && (
          <Alert variant="warning" className="rounded-4">
            <strong>Traffic warning:</strong>
            <ul className="mb-0 mt-2 ps-3">
              {d.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </Alert>
        )}

        {d.assumptions?.length > 0 && (
          <Alert variant="info" className="rounded-4">
            <strong>Assumptions made:</strong>
            <ul className="mb-0 mt-2 ps-3">
              {d.assumptions.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </Alert>
        )}

        {/* A + B — the two recommendations */}
        <ModelSection
          step="A"
          title="Service Model"
          model={d.serviceModel}
          badgeClass="cw-chip-service"
        />
        <ModelSection
          step="B"
          title="Deployment Model"
          model={d.deploymentModel}
          badgeClass="cw-chip-deploy"
        />

        {/* Community cloud note — never auto-recommended */}
        <div className="cw-alt-box mb-4">
          <Badge bg="light" text="dark" className="mb-2 border">
            Note
          </Badge>
          <p className="mb-0">{d.communityNote}</p>
        </div>

        {/* C — Workload summary */}
        <div className="cw-form-section mb-4">
          <div className="cw-form-section-head">
            <span className="cw-step-badge">C</span>
            <div>
              <h5 className="fw-bold mb-0">Workload Summary</h5>
              <div className="text-muted small">Exactly what you submitted</div>
            </div>
          </div>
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

        {/* D — Traffic analysis */}
        <div className="cw-form-section mb-4">
          <div className="cw-form-section-head">
            <span className="cw-step-badge">D</span>
            <div>
              <h5 className="fw-bold mb-0">Traffic Analysis</h5>
              <div className="text-muted small">Computed from your 24-hour curve</div>
            </div>
          </div>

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
              values={t.hourlyTraffic}
              height={300}
              label="Submitted 24-hour traffic (req/s)"
            />
          </div>
        </div>

        {/* E — Next steps */}
        <div className="cw-form-section">
          <div className="cw-form-section-head">
            <span className="cw-step-badge">E</span>
            <div>
              <h5 className="fw-bold mb-0">Next Steps</h5>
              <div className="text-muted small">
                Cost comparison and elasticity simulation build on this workload.
              </div>
            </div>
          </div>

          <div className="d-flex flex-wrap gap-2">
            <Link href="/workload" className="btn btn-outline-secondary">
              Edit Workload
            </Link>
            <Button
              variant="outline-danger"
              onClick={() => {
                clearWorkloadData();
                router.push("/workload");
              }}
            >
              Analyze Another Workload
            </Button>
            <Link href="/cost-comparison" className="btn cw-btn-primary">
              Continue to Cost Comparison →
            </Link>
          </div>

          <p className="text-muted small mt-3 mb-0">
            Cost figures appear only on the cost comparison page, where they are
            calculated from the official rate card. Nothing is estimated here.
          </p>
        </div>

        <p className="text-muted small mt-4 mb-0">{d.disclaimer}</p>
      </Container>
    </section>
  );
}
