// ============================================================================
// CloudWise — /elasticity  (Phase 3)
// ----------------------------------------------------------------------------
// Interactive 24-hour auto-scaling simulation.
//
// The maths lives in src/services/elasticityService.js (called through
// POST /api/simulate). This page only renders the result and lets the user
// switch machine types or opt into custom simulation parameters.
//
// Official ABES parameters are ON by default and are shown separately from the
// optional "custom scenario" settings, so nobody changes them by accident.
// ============================================================================

"use client";

import { useCallback, useEffect, useState } from "react";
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
import Form from "react-bootstrap/Form";
import CwChart from "@/components/charts/CwChart";
import { HOUR_LABELS } from "@/config/trafficTemplates";
import { INSTANCE_TYPES } from "@/utils/scalingHelpers";
import { SYSTEM_PARAMS } from "@/config/cloudConfig";
import { loadWorkload, clearWorkloadData } from "@/utils/workloadStorage";
import { formatINR } from "@/utils/costHelpers";

export default function ElasticityPage() {
  const router = useRouter();

  const [workload, setWorkload] = useState(null);
  const [instanceType, setInstanceType] = useState("iaasSmall");
  const [useCustom, setUseCustom] = useState(false);
  const [custom, setCustom] = useState({
    targetUtilization: SYSTEM_PARAMS.targetUtilization,
    minInstances: SYSTEM_PARAMS.minInstances,
    scaleUpDelayHours: SYSTEM_PARAMS.scaleUpDelayHours,
  });

  const [state, setState] = useState({ status: "loading", data: null, error: null });

  // ---- Load the workload once --------------------------------------------
  useEffect(() => {
    const stored = loadWorkload();
    if (!stored) {
      router.replace("/workload");
      setState({ status: "redirect", data: null, error: null });
      return;
    }
    setWorkload(stored);
  }, [router]);

  // ---- Run the simulation whenever the settings change --------------------
  const runSimulation = useCallback(async () => {
    if (!workload) return;
    setState((prev) => ({ ...prev, status: "loading", error: null }));

    try {
      const res = await fetch("/api/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hourlyTraffic: workload.hourlyTraffic,
          instanceType,
          useCustomParams: useCustom,
          ...(useCustom
            ? {
                targetUtilization: Number(custom.targetUtilization),
                minInstances: Number(custom.minInstances),
                scaleUpDelayHours: Number(custom.scaleUpDelayHours),
              }
            : {}),
        }),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        setState({
          status: "error",
          data: null,
          error: json.error || "The simulator could not process this traffic curve.",
          fieldErrors: json.errors ?? null,
        });
        return;
      }

      setState({ status: "ready", data: json.data, error: null });
    } catch {
      setState({
        status: "error",
        data: null,
        error: "Could not reach /api/simulate. Is the server running?",
      });
    }
  }, [workload, instanceType, useCustom, custom]);

  useEffect(() => {
    if (workload) runSimulation();
  }, [workload, runSimulation]);

  // ---- Redirect / loading -------------------------------------------------
  if (state.status === "redirect") {
    return (
      <section className="cw-section">
        <Container className="text-center py-5">
          <Spinner animation="border" style={{ color: "var(--cw-cyan)" }} />
          <p className="text-muted mt-3 mb-0">
            No workload in this tab — taking you to the workload form…
          </p>
        </Container>
      </section>
    );
  }

  if (!workload || (state.status === "loading" && !state.data)) {
    return (
      <section className="cw-section">
        <Container className="text-center py-5">
          <Spinner animation="border" style={{ color: "var(--cw-cyan)" }} />
          <p className="text-muted mt-3 mb-0">Simulating 24 hours of scaling…</p>
        </Container>
      </section>
    );
  }

  if (state.status === "error" && !state.data) {
    return (
      <section className="cw-section">
        <Container>
          <Row className="justify-content-center">
            <Col lg={8}>
              <div className="cw-widget p-5">
                <h2 className="fw-bold mb-3" style={{ color: "var(--cw-navy)" }}>
                  Simulation failed
                </h2>
                <Alert variant="danger" className="rounded-4">
                  {state.error}
                </Alert>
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
  const s = d.summary;
  const hours = d.hours;

  return (
    <section className="cw-section pt-5">
      <Container>
        <div className="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-4">
          <div>
            <span className="cw-badge-phase">Phase 3 · Step 4 of 4</span>
            <h1 className="fw-bold mt-2 mb-1" style={{ color: "var(--cw-navy)" }}>
              24-Hour Elasticity Simulator
            </h1>
            <p className="text-muted mb-0">
              {workload.workloadName || "Your workload"} · hour-by-hour auto-scaling
              with a {d.systemParams.scaleUpDelayHours}-hour scale-up delay.
            </p>
          </div>
          <div className="d-flex gap-2">
            <Link href="/cost-comparison" className="btn btn-outline-secondary btn-sm">
              ← Cost Comparison
            </Link>
            <Button
              size="sm"
              variant="outline-danger"
              onClick={() => {
                clearWorkloadData();
                router.push("/workload");
              }}
            >
              New Workload
            </Button>
          </div>
        </div>

        {/* ---------------------- Controls ---------------------------- */}
        <div className="cw-form-section mb-4">
          <div className="cw-form-section-head">
            <span className="cw-step-badge">A</span>
            <div>
              <h5 className="fw-bold mb-0">Simulation controls</h5>
              <div className="text-muted small">
                Pick the machine type. Official values stay active unless you
                explicitly enable custom settings.
              </div>
            </div>
          </div>

          <Row className="g-3 align-items-end">
            <Col md={5}>
              <Form.Group controlId="instanceType">
                <Form.Label className="cw-form-label">Instance type</Form.Label>
                <Form.Select
                  value={instanceType}
                  onChange={(e) => setInstanceType(e.target.value)}
                >
                  {Object.values(INSTANCE_TYPES).map((t) => (
                    <option key={t.key} value={t.key}>
                      {t.label} — ₹{t.hourlyRate}/hour · {t.capacityReqPerSec} req/s · {t.specs}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>

            <Col md={7}>
              <div className="cw-official-params">
                <div>
                  <span className="cw-param-label">Target utilization</span>
                  <div className="fw-bold">
                    {Math.round(d.systemParams.targetUtilization * 100)}%
                  </div>
                </div>
                <div>
                  <span className="cw-param-label">Min instances</span>
                  <div className="fw-bold">{d.systemParams.minInstances}</div>
                </div>
                <div>
                  <span className="cw-param-label">Scale-up delay</span>
                  <div className="fw-bold">{d.systemParams.scaleUpDelayHours} hour</div>
                </div>
                <Badge bg={d.systemParams.usingOfficialParams ? "success" : "warning"} text="dark">
                  {d.systemParams.usingOfficialParams ? "Official ABES values" : "Custom scenario"}
                </Badge>
              </div>
            </Col>
          </Row>

          <div className="mt-3">
            <Form.Check
              type="switch"
              id="useCustom"
              label="Advanced: run a custom what-if scenario (does not change official values used elsewhere)"
              checked={useCustom}
              onChange={(e) => setUseCustom(e.target.checked)}
            />
          </div>

          {useCustom && (
            <Row className="g-3 mt-1">
              <Col md={4}>
                <Form.Group controlId="customUtil">
                  <Form.Label className="cw-form-label">
                    Target utilization (0–1)
                  </Form.Label>
                  <Form.Control
                    type="number"
                    min="0.1"
                    max="1"
                    step="0.05"
                    value={custom.targetUtilization}
                    onChange={(e) =>
                      setCustom((p) => ({ ...p, targetUtilization: e.target.value }))
                    }
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group controlId="customMin">
                  <Form.Label className="cw-form-label">Minimum instances</Form.Label>
                  <Form.Control
                    type="number"
                    min="1"
                    step="1"
                    value={custom.minInstances}
                    onChange={(e) => setCustom((p) => ({ ...p, minInstances: e.target.value }))}
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group controlId="customDelay">
                  <Form.Label className="cw-form-label">Scale-up delay (hours)</Form.Label>
                  <Form.Control
                    type="number"
                    min="0"
                    max="6"
                    step="1"
                    value={custom.scaleUpDelayHours}
                    onChange={(e) =>
                      setCustom((p) => ({ ...p, scaleUpDelayHours: e.target.value }))
                    }
                  />
                </Form.Group>
              </Col>
              <Col xs={12}>
                <Alert variant="warning" className="rounded-4 mb-0">
                  You are running a custom scenario. The official configuration
                  (70% utilization, 1 minimum instance, 1-hour delay) is still what
                  the cost comparison uses.
                </Alert>
              </Col>
            </Row>
          )}

          {state.status === "loading" && (
            <div className="mt-3 text-muted small">
              <Spinner animation="border" size="sm" className="me-2" />
              Recalculating…
            </div>
          )}
        </div>

        {/* ---------------------- Summary cards ----------------------- */}
        <Row className="g-3 mb-4">
          {[
            ["Peak traffic", `${s.peakTraffic} req/s`],
            ["Max required instances", s.peakRequiredInstances],
            ["Average active instances", s.averageActiveInstances],
            ["Simulated 24-h cost", formatINR(s.elasticTotal)],
            ["Over-provisioning waste (fixed)", `${s.wastePercent}%`],
            ["Saved by scaling", formatINR(s.savingsAbsolute)],
          ].map(([label, value]) => (
            <Col key={label} xs={6} md={4} xl={2}>
              <div className="cw-stat-card h-100">
                <div className="cw-param-label">{label}</div>
                <div className="cw-param-value" style={{ fontSize: "1.25rem" }}>
                  {value}
                </div>
              </div>
            </Col>
          ))}
        </Row>

        {/* SLA breach banner — never hidden */}
        {s.slaBreachCount > 0 ? (
          <Alert variant="danger" className="rounded-4">
            <strong>
              {s.slaBreachCount} SLA breach hour{s.slaBreachCount > 1 ? "s" : ""} detected.
            </strong>{" "}
            The one-hour scale-up delay means new instances cannot serve traffic in the
            hour they are requested. Breach hours: {d.sla.breaches.map((b) => b.hour).join(", ")}.
            <div className="small mt-2">{d.sla.rule}</div>
          </Alert>
        ) : (
          <Alert variant="success" className="rounded-4">
            <strong>No SLA breaches.</strong> Capacity stayed at or above demand in
            every hour, even with the {d.systemParams.scaleUpDelayHours}-hour scale-up
            delay. {d.sla.rule}
          </Alert>
        )}

        {/* ---------------------- Charts ------------------------------ */}
        <Row className="g-3 mb-4">
          <Col lg={6}>
            <div className="cw-chart-box h-100">
              <h6 className="fw-bold mb-2" style={{ color: "var(--cw-navy)" }}>
                Required vs active instances
              </h6>
              <CwChart
                labels={HOUR_LABELS}
                datasets={[
                  {
                    label: "Required (from formula)",
                    data: hours.map((h) => h.required),
                    color: "#0a2540",
                    dashed: true,
                    fill: false,
                  },
                  {
                    label: "Active (with delay)",
                    data: hours.map((h) => h.active),
                    color: "#00b4d8",
                  },
                ]}
                height={280}
                yTitle="instances"
              />
            </div>
          </Col>

          <Col lg={6}>
            <div className="cw-chart-box h-100">
              <h6 className="fw-bold mb-2" style={{ color: "var(--cw-navy)" }}>
                Fixed provisioning vs elastic provisioning
              </h6>
              <CwChart
                labels={HOUR_LABELS}
                datasets={[
                  {
                    label: "Fixed (peak-sized, constant)",
                    data: hours.map(() => d.fixed.instances),
                    color: "#ef4444",
                    dashed: true,
                    fill: false,
                  },
                  {
                    label: "Elastic (simulated)",
                    data: hours.map((h) => h.active),
                    color: "#22c55e",
                  },
                ]}
                height={280}
                yTitle="instances"
              />
            </div>
          </Col>

          <Col lg={6}>
            <div className="cw-chart-box h-100">
              <h6 className="fw-bold mb-2" style={{ color: "var(--cw-navy)" }}>
                Traffic demand vs usable capacity
              </h6>
              <CwChart
                labels={HOUR_LABELS}
                datasets={[
                  { label: "Traffic demand", data: hours.map((h) => h.traffic), color: "#0a2540" },
                  {
                    label: "Usable capacity (active × capacity × 70%)",
                    data: hours.map((h) => h.effectiveCapacity),
                    color: "#00b4d8",
                    fill: false,
                  },
                ]}
                height={280}
                yTitle="req/s"
              />
            </div>
          </Col>

          <Col lg={6}>
            <div className="cw-chart-box h-100">
              <h6 className="fw-bold mb-2" style={{ color: "var(--cw-navy)" }}>
                Hourly infrastructure cost
              </h6>
              <CwChart
                type="bar"
                labels={HOUR_LABELS}
                datasets={[
                  { label: "Hourly cost (₹)", data: hours.map((h) => h.hourlyCost), color: "#00b4d8" },
                ]}
                height={280}
                yTitle="₹ per hour"
                valueSuffix=" ₹"
              />
            </div>
          </Col>
        </Row>

        {/* ---------------------- Fixed vs elastic -------------------- */}
        <div className="cw-form-section mb-4">
          <div className="cw-form-section-head">
            <span className="cw-step-badge">B</span>
            <div>
              <h5 className="fw-bold mb-0">Fixed vs Elastic provisioning</h5>
              <div className="text-muted small">
                Both use {d.instanceType.label} at ₹{d.instanceType.hourlyRate}/hour.
              </div>
            </div>
          </div>

          <Row className="g-3">
            <Col md={6}>
              <div className="cw-cost-card h-100">
                <h6 className="fw-bold">Fixed provisioning</h6>
                <div className="cw-cost-total">{d.fixed.instances} instances</div>
                <ul className="small text-muted ps-3 mb-2">
                  <li>{d.fixed.definition}</li>
                  <li>Hourly cost: {formatINR(d.fixed.hourlyCost)}</li>
                  <li>24-hour cost: {formatINR(d.fixed.total)}</li>
                  <li>Usable capacity: {d.fixed.effectiveCapacity} req/s</li>
                  <li>SLA breaches: {d.fixed.breaches}</li>
                </ul>
              </div>
            </Col>
            <Col md={6}>
              <div className="cw-cost-card h-100 cw-cost-card-best">
                <h6 className="fw-bold">Elastic provisioning</h6>
                <div className="cw-cost-total">{formatINR(d.elastic.total)}</div>
                <ul className="small text-muted ps-3 mb-2">
                  <li>{d.elastic.definition}</li>
                  <li>Average active instances: {d.elastic.averageActive}</li>
                  <li>Instance-hours used: {d.elastic.instanceHours}</li>
                  <li>SLA breaches: {d.elastic.breaches}</li>
                </ul>
              </div>
            </Col>

            <Col xs={12}>
              <div className="cw-alt-box">
                <h6 className="fw-bold mb-2">Transparent definitions</h6>
                <ul className="mb-2 small">
                  <li>{d.comparison.savingsDefinition}</li>
                  <li>{d.comparison.wasteDefinition}</li>
                  <li>
                    Fixed instance-hours: {d.comparison.fixedInstanceHours} · required
                    instance-hours: {d.comparison.requiredInstanceHours} · elastic
                    instance-hours: {d.comparison.elasticInstanceHours}
                  </li>
                </ul>
                <div className="d-flex flex-wrap gap-4">
                  <div>
                    <span className="cw-param-label">Money saved (24 h)</span>
                    <div
                      className={`fw-bold ${d.comparison.savingsAbsolute >= 0 ? "text-success" : "text-danger"}`}
                    >
                      {formatINR(d.comparison.savingsAbsolute)} ({d.comparison.savingsPercent}%)
                    </div>
                  </div>
                  <div>
                    <span className="cw-param-label">Waste avoided (fixed)</span>
                    <div className="fw-bold">{d.comparison.wastePercent}%</div>
                  </div>
                  <div>
                    <span className="cw-param-label">Extrapolated month (×{d.monthlyExtrapolation.days})</span>
                    <div className="fw-bold">
                      {formatINR(d.monthlyExtrapolation.elasticMonthly)} elastic vs{" "}
                      {formatINR(d.monthlyExtrapolation.fixedMonthly)} fixed
                    </div>
                  </div>
                </div>
                <p className="text-muted small mt-2 mb-0">
                  {d.monthlyExtrapolation.definition}
                </p>
                {d.comparison.savingsAbsolute < 0 && (
                  <Alert variant="warning" className="rounded-4 mt-3 mb-0">
                    In this scenario elastic provisioning actually costs{" "}
                    {formatINR(Math.abs(d.comparison.savingsAbsolute))} more over 24
                    hours than keeping a fixed fleet, because the traffic never drops
                    long enough for the extra instances to pay back their start-up
                    hours. We report it exactly as calculated.
                  </Alert>
                )}
              </div>
            </Col>
          </Row>
        </div>

        {/* ---------------------- SLA breach table -------------------- */}
        {d.sla.breachCount > 0 && (
          <div className="cw-form-section mb-4">
            <div className="cw-form-section-head">
              <span className="cw-step-badge">C</span>
              <div>
                <h5 className="fw-bold mb-0">SLA breach details</h5>
                <div className="text-muted small">{d.sla.rule}</div>
              </div>
            </div>
            <Table size="sm" responsive bordered className="cw-table mb-0">
              <thead>
                <tr>
                  <th>Hour</th>
                  <th className="text-end">Traffic demand</th>
                  <th className="text-end">Active instances</th>
                  <th className="text-end">Usable capacity</th>
                  <th className="text-end">Shortfall</th>
                </tr>
              </thead>
              <tbody>
                {d.sla.breaches.map((b) => (
                  <tr key={b.hour}>
                    <td className="fw-semibold">{b.hour}</td>
                    <td className="text-end">{b.traffic} req/s</td>
                    <td className="text-end">{b.activeInstances}</td>
                    <td className="text-end">{b.effectiveCapacity} req/s</td>
                    <td className="text-end text-danger fw-bold">{b.shortfall} req/s</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}

        {/* ---------------------- Hourly table ------------------------ */}
        <div className="cw-form-section mb-4">
          <div className="cw-form-section-head">
            <span className="cw-step-badge">D</span>
            <div>
              <h5 className="fw-bold mb-0">Hour-by-hour calculation</h5>
              <div className="text-muted small">
                All 24 hours — required instances, running instances, capacity, cost
                and SLA status.
              </div>
            </div>
          </div>

          <Table responsive bordered hover className="cw-table align-middle mb-0">
            <thead>
              <tr>
                <th>Hour</th>
                <th className="text-end">Traffic (req/s)</th>
                <th className="text-end">Required</th>
                <th className="text-end">Active</th>
                <th className="text-end">Usable capacity</th>
                <th className="text-end">Hourly cost</th>
                <th>Scaling action</th>
                <th>SLA</th>
              </tr>
            </thead>
            <tbody>
              {hours.map((h) => (
                <tr key={h.hour} className={h.breach ? "table-danger" : ""}>
                  <td className="fw-semibold">{h.label}</td>
                  <td className="text-end">{h.traffic}</td>
                  <td className="text-end">{h.required}</td>
                  <td className="text-end">{h.active}</td>
                  <td className="text-end">{h.effectiveCapacity}</td>
                  <td className="text-end">{formatINR(h.hourlyCost)}</td>
                  <td className="small text-muted">
                    {h.arrived > 0 && <div>+{h.arrived} instance(s) arrived</div>}
                    {h.scheduledAdd > 0 && (
                      <div>
                        +{h.scheduledAdd} scheduled
                        {h.scheduledArrivalHour ? ` for ${h.scheduledArrivalHour}` : " (beyond today)"}
                      </div>
                    )}
                    {h.scaledDownBy > 0 && <div>−{h.scaledDownBy} scaled down</div>}
                    {h.arrived === 0 && h.scheduledAdd === 0 && h.scaledDownBy === 0 && "—"}
                  </td>
                  <td>
                    {h.breach ? (
                      <Badge bg="danger">Breach −{h.shortfall} req/s</Badge>
                    ) : (
                      <Badge bg="success">OK</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th colSpan={5} className="text-end">
                  Total (24 hours)
                </th>
                <th className="text-end">{formatINR(d.elastic.total)}</th>
                <th colSpan={2}>
                  {d.sla.breachCount} breach hour{d.sla.breachCount === 1 ? "" : "s"}
                </th>
              </tr>
            </tfoot>
          </Table>
        </div>

        {/* ---------------------- How it works ------------------------ */}
        <div className="cw-form-section">
          <div className="cw-form-section-head">
            <span className="cw-step-badge">E</span>
            <div>
              <h5 className="fw-bold mb-0">How the simulation works</h5>
              <div className="text-muted small">The exact order of operations</div>
            </div>
          </div>
          <ol className="mb-2">
            <li>
              Instances scheduled in an earlier hour become available <em>before</em>{" "}
              this hour starts.
            </li>
            <li>Read this hour&apos;s traffic demand from your 24-hour curve.</li>
            <li>
              Compute the required instances:{" "}
              <code>CEILING(demand ÷ ({d.instanceType.capacityReqPerSec} × 0.70))</code>,
              minimum {d.systemParams.minInstances}.
            </li>
            <li>
              Usable capacity = active instances × {d.instanceType.capacityReqPerSec}{" "}
              req/s × 70%.
            </li>
            <li>
              If demand is higher than usable capacity, that hour is an SLA breach and
              the shortfall is recorded.
            </li>
            <li>
              Cost for the hour = active instances × ₹{d.instanceType.hourlyRate}.
            </li>
            <li>
              If more instances are needed, they are scheduled and arrive{" "}
              {d.systemParams.scaleUpDelayHours} hour later. If fewer are needed, the
              surplus is removed immediately, never below {d.systemParams.minInstances}.
            </li>
          </ol>
          <p className="text-muted small mb-0">
            This is why a sudden spike shows a red breach even though the &quot;required&quot;
            row already knows the right number: knowing you need a machine and having it
            running are two different things.
          </p>
        </div>

        <p className="text-muted small mt-4 mb-0">
          Costs shown are simulated 24-hour figures from the official ABES rate card.
          Monthly values are extrapolations (×30), clearly labelled as such.
        </p>
      </Container>
    </section>
  );
}
