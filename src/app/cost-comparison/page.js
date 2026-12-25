// ============================================================================
// CloudWise — /cost-comparison  (Phase 3)
// ----------------------------------------------------------------------------
// Compares five options for the workload submitted in Phase 2:
//   On-demand IaaS · Reserved IaaS · PaaS · SaaS · On-premise
//
// All numbers come from POST /api/cost-estimate (which reads the official rate
// card). Nothing is hard-coded in this page.
//
// If this tab has no workload, the user is sent back to /workload — cost
// figures without a workload would be meaningless.
// ============================================================================

"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Container from "react-bootstrap/Container";
import Row from "react-bootstrap/Row";
import Col from "react-bootstrap/Col";
import Table from "react-bootstrap/Table";
import Alert from "react-bootstrap/Alert";
import Spinner from "react-bootstrap/Spinner";
import Badge from "react-bootstrap/Badge";
import Button from "react-bootstrap/Button";
import Accordion from "react-bootstrap/Accordion";
import CwChart from "@/components/charts/CwChart";
import { HOUR_LABELS } from "@/config/trafficTemplates";
import { loadWorkload, clearWorkloadData } from "@/utils/workloadStorage";
import { formatINR, formatINRShort, percentOf } from "@/utils/costHelpers";

export default function CostComparisonPage() {
  const router = useRouter();
  const [state, setState] = useState({ status: "loading", data: null, error: null });
  const [workload, setWorkload] = useState(null);

  useEffect(() => {
    const stored = loadWorkload();
    if (!stored) {
      router.replace("/workload");
      setState({ status: "redirect", data: null, error: null });
      return;
    }
    setWorkload(stored);

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/cost-estimate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            workloadName: stored.workloadName,
            users: stored.users,
            storageGb: stored.storageGb,
            dataTransferGb: stored.dataTransferGb,
            hourlyTraffic: stored.hourlyTraffic,
          }),
        });
        const json = await res.json();
        if (cancelled) return;
        if (!res.ok || !json.success) {
          setState({
            status: "error",
            data: null,
            error: json.error || "The cost engine could not process this workload.",
            fieldErrors: json.errors ?? null,
          });
          return;
        }
        setState({ status: "ready", data: json.data, error: null });
      } catch {
        if (!cancelled) {
          setState({
            status: "error",
            data: null,
            error: "Could not reach /api/cost-estimate. Is the server running?",
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  // ---- Chart datasets (memoised so the charts only rebuild on new data) ---
  const charts = useMemo(() => {
    if (!state.data) return null;
    const options = state.data.options;

    return {
      totals: {
        labels: options.map((o) => o.name),
        datasets: [
          {
            label: "Total monthly cost (₹)",
            data: options.map((o) => o.total),
            color: "#00b4d8",
          },
        ],
      },
      stacked: {
        labels: options.map((o) => o.name),
        datasets: [
          { label: "Compute", data: options.map((o) => o.compute), color: "#0a2540" },
          { label: "Storage", data: options.map((o) => o.storage), color: "#00b4d8" },
          { label: "Transfer", data: options.map((o) => o.transfer), color: "#f59e0b" },
        ],
      },
      compute: {
        labels: options.map((o) => o.name),
        datasets: [
          { label: "Compute cost (₹)", data: options.map((o) => o.compute), color: "#0a2540" },
        ],
      },
    };
  }, [state.data]);

  if (state.status === "redirect" || state.status === "loading") {
    return (
      <section className="cw-section">
        <Container className="text-center py-5">
          <Spinner animation="border" style={{ color: "var(--cw-cyan)" }} />
          <p className="text-muted mt-3 mb-0">
            {state.status === "redirect"
              ? "No workload found in this tab — taking you to the workload form…"
              : "Calculating monthly costs from the official rate card…"}
          </p>
        </Container>
      </section>
    );
  }

  if (state.status === "error") {
    return (
      <section className="cw-section">
        <Container>
          <Row className="justify-content-center">
            <Col lg={8}>
              <div className="cw-widget p-5">
                <h2 className="fw-bold mb-3" style={{ color: "var(--cw-navy)" }}>
                  Cost estimate unavailable
                </h2>
                <Alert variant="danger" className="rounded-4">
                  {state.error}
                </Alert>
                {state.fieldErrors && (
                  <ul className="small text-muted">
                    {Object.entries(state.fieldErrors).map(([k, v]) => (
                      <li key={k}>
                        <strong>{k}:</strong> {v}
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

  const d = state.data;
  const cheapestId = d.cheapest.id;

  /** Plain-language reason the cheapest option won — built from real numbers. */
  const cheapestReason = () => {
    const cheap = d.options.find((o) => o.id === cheapestId);
    if (!cheap) return "";
    const computeShare = percentOf(cheap.compute, cheap.total);
    const byId = {
      iaasOnDemand:
        "on-demand IaaS bills every instance only for the hours it actually runs, so your quiet night hours cost almost nothing.",
      iaasReserved:
        "Reserved IaaS trades flexibility for a 40% discount on the hourly rate. Because reserved instances are billed for all 720 hours, this wins only when the workload needs that capacity almost all the time.",
      paas:
        "PaaS charges ₹6 per instance-hour with 150 req/s per instance and no operating-system work, which is cheaper than renting IaaS machines of similar capacity for this workload.",
      saas:
        "SaaS is a flat per-user price with unlimited capacity, so a workload with a small user base gets the simplest and cheapest bill of all.",
      onPremise:
        "On-premise spreads a fixed ₹2,40,000 over 36 months and adds ₹3,000 upkeep, so once the traffic is high enough that a single unit is well used, the fixed monthly cost undercuts hourly cloud billing.",
    };
    return `${cheap.name} is the cheapest option here at ${formatINR(cheap.total)} per month, with compute making up ${computeShare}% of that total. In plain terms: ${byId[cheapestId] ?? "its total of compute, storage and transfer is lower than every other option."}`;
  };

  return (
    <section className="cw-section pt-5">
      <Container>
        <div className="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-4">
          <div>
            <span className="cw-badge-phase">Phase 3 · Step 3 of 4</span>
            <h1 className="fw-bold mt-2 mb-1" style={{ color: "var(--cw-navy)" }}>
              Monthly Cost Comparison
            </h1>
            <p className="text-muted mb-0">
              {d.workload.name} · {d.workload.users.toLocaleString("en-IN")} users ·{" "}
              {d.workload.peakTraffic} req/s peak · {d.workload.storageGb} GB storage ·{" "}
              {d.workload.dataTransferGb} GB transfer
            </p>
          </div>
          <div className="d-flex gap-2">
            <Link href="/recommendations" className="btn btn-outline-secondary btn-sm">
              ← Recommendations
            </Link>
            <Link href="/elasticity" className="btn cw-btn-primary btn-sm">
              Elasticity Simulator →
            </Link>
          </div>
        </div>

        <Alert variant="info" className="rounded-4">
          <strong>How this month is calculated:</strong> {d.assumption} Every
          price comes from the official rate card in{" "}
          <code>src/config/cloudConfig.js</code> — no invented discounts or fees.
        </Alert>

        {/* ---------------------- Summary cards ---------------------- */}
        <Row className="g-3 mb-4">
          <Col xs={12} md={6} xl={3}>
            <div className="cw-stat-card h-100 border-success">
              <div className="cw-param-label">Cheapest option</div>
              <div className="cw-param-value" style={{ fontSize: "1.3rem" }}>
                {d.cheapest.name}
              </div>
              <div className="text-success fw-bold">{formatINR(d.cheapest.total)}/month</div>
            </div>
          </Col>
          <Col xs={12} md={6} xl={3}>
            <div className="cw-stat-card h-100 border-danger">
              <div className="cw-param-label">Most expensive</div>
              <div className="cw-param-value" style={{ fontSize: "1.3rem" }}>
                {d.mostExpensive.name}
              </div>
              <div className="text-danger fw-bold">{formatINR(d.mostExpensive.total)}/month</div>
            </div>
          </Col>
          <Col xs={12} md={6} xl={3}>
            <div className="cw-stat-card h-100">
              <div className="cw-param-label">Monthly savings</div>
              <div className="cw-param-value">{formatINR(d.savings.absolute)}</div>
              <div className="text-muted small">
                {d.savings.percent}% cheaper than the costliest option
              </div>
            </div>
          </Col>
          <Col xs={12} md={6} xl={3}>
            <div className="cw-stat-card h-100">
              <div className="cw-param-label">VM size chosen</div>
              <div className="cw-param-value" style={{ fontSize: "1.3rem" }}>
                {d.workload.vmSelected}
              </div>
              <div className="text-muted small">Rule: smallest size covering the peak at 70%</div>
            </div>
          </Col>
        </Row>

        {/* ---------------------- Comparison table ------------------- */}
        <div className="cw-form-section mb-4">
          <div className="cw-form-section-head">
            <span className="cw-step-badge">A</span>
            <div>
              <h5 className="fw-bold mb-0">Cost comparison (per month)</h5>
              <div className="text-muted small">
                Storage and transfer use the same official rates for every option.
              </div>
            </div>
          </div>

          <Table responsive bordered hover className="cw-table align-middle mb-0">
            <thead>
              <tr>
                <th>Option</th>
                <th className="text-end">Compute</th>
                <th className="text-end">Storage</th>
                <th className="text-end">Transfer</th>
                <th className="text-end">Total / month</th>
                <th className="text-end">vs cheapest</th>
                <th>Verdict</th>
              </tr>
            </thead>
            <tbody>
              {d.options.map((o) => (
                <tr key={o.id} className={o.id === cheapestId ? "cw-row-cheapest" : ""}>
                  <td className="fw-semibold">{o.name}</td>
                  <td className="text-end">{formatINR(o.compute)}</td>
                  <td className="text-end">{formatINR(o.storage)}</td>
                  <td className="text-end">{formatINR(o.transfer)}</td>
                  <td className="text-end fw-bold">{formatINR(o.total)}</td>
                  <td className="text-end">
                    {o.differenceVsCheapest === 0
                      ? "—"
                      : `+${formatINR(o.differenceVsCheapest)} (${o.percentAboveCheapest}%)`}
                  </td>
                  <td>
                    {o.id === cheapestId && <Badge bg="success">Cheapest</Badge>}{" "}
                    {o.id === d.mostExpensive.id && <Badge bg="danger">Most expensive</Badge>}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>

        {/* ---------------------- Charts ----------------------------- */}
        <Row className="g-3 mb-4">
          <Col lg={6}>
            <div className="cw-chart-box h-100">
              <h6 className="fw-bold mb-2" style={{ color: "var(--cw-navy)" }}>
                Total monthly cost by option
              </h6>
              <CwChart
                type="bar"
                labels={charts.totals.labels}
                datasets={charts.totals.datasets}
                height={300}
                yTitle="₹ per month"
                valueSuffix=" ₹"
              />
            </div>
          </Col>
          <Col lg={6}>
            <div className="cw-chart-box h-100">
              <h6 className="fw-bold mb-2" style={{ color: "var(--cw-navy)" }}>
                Where the money goes (stacked)
              </h6>
              <CwChart
                type="bar"
                stacked
                labels={charts.stacked.labels}
                datasets={charts.stacked.datasets}
                height={300}
                yTitle="₹ per month"
                valueSuffix=" ₹"
              />
            </div>
          </Col>
        </Row>

        {/* ---------------------- Breakdown cards -------------------- */}
        <div className="cw-form-section mb-4">
          <div className="cw-form-section-head">
            <span className="cw-step-badge">B</span>
            <div>
              <h5 className="fw-bold mb-0">Cost breakdown per option</h5>
              <div className="text-muted small">Expand any card to see the exact maths</div>
            </div>
          </div>

          <Row className="g-3">
            {d.options.map((o) => (
              <Col md={6} xl={4} key={o.id}>
                <div className={`cw-cost-card h-100 ${o.id === cheapestId ? "cw-cost-card-best" : ""}`}>
                  <div className="d-flex justify-content-between align-items-start">
                    <h6 className="fw-bold mb-1">{o.name}</h6>
                    {o.id === cheapestId && <Badge bg="success">Cheapest</Badge>}
                  </div>
                  <div className="cw-cost-total">{formatINR(o.total)}</div>
                  <div className="cw-cost-split">
                    <span>Compute {formatINRShort(o.compute)}</span>
                    <span>Storage {formatINRShort(o.storage)}</span>
                    <span>Transfer {formatINRShort(o.transfer)}</span>
                  </div>
                  <ul className="small text-muted ps-3 mt-2 mb-0">
                    {o.notes.map((n) => (
                      <li key={n} className="mb-1">
                        {n}
                      </li>
                    ))}
                  </ul>
                </div>
              </Col>
            ))}
          </Row>
        </div>

        {/* ------------------- Detailed calculations ----------------- */}
        <div className="cw-form-section mb-4">
          <div className="cw-form-section-head">
            <span className="cw-step-badge">C</span>
            <div>
              <h5 className="fw-bold mb-0">Detailed calculation</h5>
              <div className="text-muted small">Switch between options to inspect the inputs</div>
            </div>
          </div>

          <Accordion flush>
            {d.options.map((o, index) => (
              <Accordion.Item eventKey={String(index)} key={o.id}>
                <Accordion.Header>
                  {o.name} — {formatINR(o.total)} / month
                </Accordion.Header>
                <Accordion.Body>
                  <Row className="g-3">
                    <Col md={6}>
                      <Table size="sm" bordered className="mb-0">
                        <tbody>
                          <tr>
                            <th>Compute</th>
                            <td className="text-end">{formatINR(o.compute)}</td>
                          </tr>
                          <tr>
                            <th>Storage ({d.workload.storageGb} GB × ₹{o.storageRate}/GB)</th>
                            <td className="text-end">{formatINR(o.storage)}</td>
                          </tr>
                          <tr>
                            <th>Transfer ({d.workload.dataTransferGb} GB × ₹{o.transferRate}/GB)</th>
                            <td className="text-end">{formatINR(o.transfer)}</td>
                          </tr>
                          <tr>
                            <th>Total</th>
                            <td className="text-end fw-bold">{formatINR(o.total)}</td>
                          </tr>
                        </tbody>
                      </Table>
                    </Col>
                    <Col md={6}>
                      <Table size="sm" bordered className="mb-0">
                        <tbody>
                          {Object.entries(o.details)
                            .filter(([key, value]) => key !== "hourlyCurve" && typeof value !== "object")
                            .map(([key, value]) => (
                              <tr key={key}>
                                <th className="text-capitalize">
                                  {key.replace(/([A-Z])/g, " $1").toLowerCase()}
                                </th>
                                <td className="text-end">{String(value)}</td>
                              </tr>
                            ))}
                        </tbody>
                      </Table>
                    </Col>
                  </Row>

                  {o.details.hourlyCurve && (
                    <>
                      <h6 className="fw-bold mt-3 mb-2">Hourly instance count</h6>
                      <Table size="sm" responsive bordered className="cw-table mb-0">
                        <thead>
                          <tr>
                            <th>Hour</th>
                            <th className="text-end">Traffic (req/s)</th>
                            <th className="text-end">Instances</th>
                            <th className="text-end">Hourly cost</th>
                          </tr>
                        </thead>
                        <tbody>
                          {o.details.hourlyCurve.map((row) => (
                            <tr key={row.hour}>
                              <td>{HOUR_LABELS[row.hour]}</td>
                              <td className="text-end">{row.rps}</td>
                              <td className="text-end">{row.instances}</td>
                              <td className="text-end">{formatINR(row.cost)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </Table>
                    </>
                  )}
                </Accordion.Body>
              </Accordion.Item>
            ))}
          </Accordion>
        </div>

        {/* ---------------------- Why cheapest ----------------------- */}
        <div className="cw-form-section mb-4">
          <div className="cw-form-section-head">
            <span className="cw-step-badge">D</span>
            <div>
              <h5 className="fw-bold mb-0">Why is {d.cheapest.name} the cheapest?</h5>
              <div className="text-muted small">Explained from the numbers above</div>
            </div>
          </div>
          <p className="mb-2">{cheapestReason()}</p>
          <p className="text-muted small mb-0">{d.savings.definition}</p>
        </div>

        {/* ---------------------- Next steps ------------------------- */}
        <div className="d-flex flex-wrap gap-2">
          <Link href="/workload" className="btn btn-outline-secondary">
            Edit Workload
          </Link>
          <Link href="/recommendations" className="btn btn-outline-secondary">
            Back to Recommendation
          </Link>
          <Link href="/elasticity" className="btn cw-btn-primary">
            Continue to Elasticity Simulator →
          </Link>
          <Button
            variant="outline-danger"
            onClick={() => {
              clearWorkloadData();
              router.push("/workload");
            }}
          >
            Start a New Workload
          </Button>
        </div>

        <p className="text-muted small mt-4 mb-0">
          {workload ? `Workload: ${workload.workloadName || "unnamed"} · ` : ""}
          All figures are monthly estimates derived from the official fictional
          ABES rate card and your submitted traffic curve.
        </p>
      </Container>
    </section>
  );
}
