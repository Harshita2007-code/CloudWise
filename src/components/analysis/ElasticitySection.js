// ============================================================================
// CloudWise — Section 4: Elasticity Simulator
// ----------------------------------------------------------------------------
// Renders the simulation bundle from elasticityService.js and exposes the
// machine-type / advanced-scenario controls. Shared by the Cloud Analysis
// Workspace and the saved-scenario detail view.
//
// Props:
//   elasticity      — the `elasticity` object from /api/analyze
//   instanceType    — currently selected machine type key
//   onInstanceTypeChange(key)
//   useCustom       — advanced scenario switch
//   onCustomToggle(checked)
//   custom          — { targetUtilization, minInstances, scaleUpDelayHours }
//   onCustomChange  — (nextCustomObject) => void
//   busy            — true while a recalculation is in flight
//   readOnly        — hide the controls (saved-scenario view)
// ============================================================================

"use client";

import Row from "react-bootstrap/Row";
import Col from "react-bootstrap/Col";
import Table from "react-bootstrap/Table";
import Alert from "react-bootstrap/Alert";
import Badge from "react-bootstrap/Badge";
import Form from "react-bootstrap/Form";
import Spinner from "react-bootstrap/Spinner";
import CwChart from "@/components/charts/CwChart";
import { HOUR_LABELS } from "@/config/trafficTemplates";
import { INSTANCE_TYPES } from "@/utils/scalingHelpers";
import { SYSTEM_PARAMS } from "@/config/cloudConfig";
import { formatINR } from "@/utils/costHelpers";

export default function ElasticitySection({
  elasticity,
  instanceType,
  onInstanceTypeChange,
  useCustom = false,
  onCustomToggle,
  custom,
  onCustomChange,
  busy = false,
  readOnly = false,
}) {
  if (!elasticity) return null;

  const s = elasticity.summary ?? {};
  const hours = elasticity.hours ?? [];
  const fixed = elasticity.fixed ?? {};
  const elastic = elasticity.elastic ?? {};
  const comparison = elasticity.comparison ?? {};
  const sla = elasticity.sla ?? { breachCount: 0, breaches: [] };
  const params = elasticity.systemParams ?? {};

  return (
    <div id="elasticity" className="cw-workspace-section">
      <div className="cw-section-heading">
        <span className="cw-step-badge">4</span>
        <div>
          <h2 className="fw-bold mb-0">Elasticity Simulator</h2>
          <p className="text-muted mb-0">
            The same 24-hour traffic curve, simulated hour by hour with a{" "}
            {params.scaleUpDelayHours}-hour scale-up delay.
          </p>
        </div>
      </div>

      {/* Controls */}
      {!readOnly && (
        <div className="cw-subsection">
          <h5 className="cw-subheading">Simulation settings</h5>
          <Row className="g-3 align-items-end">
            <Col md={5}>
              <Form.Group controlId="instanceType">
                <Form.Label className="cw-form-label">Machine type</Form.Label>
                <Form.Select
                  value={instanceType}
                  onChange={(e) => onInstanceTypeChange?.(e.target.value)}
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
                  <div className="fw-bold">{Math.round((params.targetUtilization ?? 0.7) * 100)}%</div>
                </div>
                <div>
                  <span className="cw-param-label">Min instances</span>
                  <div className="fw-bold">{params.minInstances}</div>
                </div>
                <div>
                  <span className="cw-param-label">Scale-up delay</span>
                  <div className="fw-bold">{params.scaleUpDelayHours} hour</div>
                </div>
                <Badge bg={params.usingOfficialParams ? "success" : "warning"} text="dark">
                  {params.usingOfficialParams ? "Reference values" : "Custom scenario"}
                </Badge>
              </div>
            </Col>
          </Row>

          <div className="mt-3">
            <Form.Check
              type="switch"
              id="useCustom"
              label="Advanced: run a custom what-if scenario (does not change the reference values used elsewhere)"
              checked={useCustom}
              onChange={(e) => onCustomToggle?.(e.target.checked)}
            />
          </div>

          {useCustom && custom && (
            <Row className="g-3 mt-1">
              <Col md={4}>
                <Form.Group controlId="customUtil">
                  <Form.Label className="cw-form-label">Target utilization (0–1)</Form.Label>
                  <Form.Control
                    type="number"
                    min="0.1"
                    max="1"
                    step="0.05"
                    value={custom.targetUtilization}
                    onChange={(e) => onCustomChange?.({ ...custom, targetUtilization: e.target.value })}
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
                    onChange={(e) => onCustomChange?.({ ...custom, minInstances: e.target.value })}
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
                    onChange={(e) => onCustomChange?.({ ...custom, scaleUpDelayHours: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col xs={12}>
                <Alert variant="warning" className="rounded-4 mb-0">
                  This is a custom scenario. The reference configuration (
                  {Math.round((SYSTEM_PARAMS.targetUtilization ?? 0.7) * 100)}% utilization,{" "}
                  {SYSTEM_PARAMS.minInstances} minimum instance,{" "}
                  {SYSTEM_PARAMS.scaleUpDelayHours}-hour delay) is still what the cost
                  comparison uses.
                </Alert>
              </Col>
            </Row>
          )}

          {busy && (
            <div className="mt-3 text-muted small">
              <Spinner animation="border" size="sm" className="me-2" />
              Recalculating…
            </div>
          )}
        </div>
      )}

      {/* Summary cards */}
      <Row className="g-3 mb-4">
        {[
          ["Peak traffic", `${s.peakTraffic} req/s`],
          ["Max required instances", s.peakRequiredInstances],
          ["Average active instances", s.averageActiveInstances],
          ["Simulated 24-h cost", formatINR(s.elasticTotal ?? 0)],
          ["Over-provisioning waste", `${s.wastePercent}%`],
          ["Saved by scaling", formatINR(s.savingsAbsolute ?? 0)],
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

      {/* SLA banner */}
      {sla.breachCount > 0 ? (
        <Alert variant="danger" className="rounded-4">
          <strong>
            {sla.breachCount} SLA breach hour{sla.breachCount > 1 ? "s" : ""} detected.
          </strong>{" "}
          The {params.scaleUpDelayHours}-hour scale-up delay means new instances cannot
          serve traffic in the hour they are requested. Breach hours:{" "}
          {sla.breaches.map((b) => b.hour).join(", ")}.
          <div className="small mt-2">{sla.rule}</div>
        </Alert>
      ) : (
        <Alert variant="success" className="rounded-4">
          <strong>No SLA breaches.</strong> Capacity stayed at or above demand in every
          hour, even with the {params.scaleUpDelayHours}-hour scale-up delay. {sla.rule}
        </Alert>
      )}

      {/* Charts */}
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
                { label: "Active (with delay)", data: hours.map((h) => h.active), color: "#00b4d8" },
              ]}
              height={260}
              yTitle="instances"
            />
          </div>
        </Col>

        <Col lg={6}>
          <div className="cw-chart-box h-100">
            <h6 className="fw-bold mb-2" style={{ color: "var(--cw-navy)" }}>
              Fixed provisioning vs elastic scaling
            </h6>
            <CwChart
              labels={HOUR_LABELS}
              datasets={[
                {
                  label: "Fixed (peak-sized, constant)",
                  data: hours.map(() => fixed.instances ?? 0),
                  color: "#ef4444",
                  dashed: true,
                  fill: false,
                },
                { label: "Elastic (simulated)", data: hours.map((h) => h.active), color: "#22c55e" },
              ]}
              height={260}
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
              height={260}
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
              height={260}
              yTitle="₹ per hour"
              valueSuffix=" ₹"
            />
          </div>
        </Col>
      </Row>

      {/* Fixed vs elastic */}
      <div className="cw-subsection">
        <h5 className="cw-subheading">Fixed vs elastic provisioning</h5>
        <Row className="g-3">
          <Col md={6}>
            <div className="cw-cost-card h-100">
              <h6 className="fw-bold">Fixed provisioning</h6>
              <div className="cw-cost-total">{fixed.instances} instances</div>
              <ul className="small text-muted ps-3 mb-2">
                <li>{fixed.definition}</li>
                <li>Hourly cost: {formatINR(fixed.hourlyCost ?? 0)}</li>
                <li>24-hour cost: {formatINR(fixed.total ?? 0)}</li>
                <li>Usable capacity: {fixed.effectiveCapacity} req/s</li>
                <li>SLA breaches: {fixed.breaches}</li>
              </ul>
            </div>
          </Col>
          <Col md={6}>
            <div className="cw-cost-card h-100 cw-cost-card-best">
              <h6 className="fw-bold">Elastic provisioning</h6>
              <div className="cw-cost-total">{formatINR(elastic.total ?? 0)}</div>
              <ul className="small text-muted ps-3 mb-2">
                <li>{elastic.definition}</li>
                <li>Average active instances: {elastic.averageActive}</li>
                <li>Instance-hours used: {elastic.instanceHours}</li>
                <li>SLA breaches: {elastic.breaches}</li>
              </ul>
            </div>
          </Col>

          <Col xs={12}>
            <div className="cw-alt-box">
              <h6 className="fw-bold mb-2">Transparent definitions</h6>
              <ul className="mb-2 small">
                <li>{comparison.savingsDefinition}</li>
                <li>{comparison.wasteDefinition}</li>
                <li>
                  Fixed instance-hours: {comparison.fixedInstanceHours} · required
                  instance-hours: {comparison.requiredInstanceHours} · elastic
                  instance-hours: {comparison.elasticInstanceHours}
                </li>
              </ul>
              <div className="d-flex flex-wrap gap-4">
                <div>
                  <span className="cw-param-label">Money saved (24 h)</span>
                  <div
                    className={`fw-bold ${
                      (comparison.savingsAbsolute ?? 0) >= 0 ? "text-success" : "text-danger"
                    }`}
                  >
                    {formatINR(comparison.savingsAbsolute ?? 0)} ({comparison.savingsPercent}%)
                  </div>
                </div>
                <div>
                  <span className="cw-param-label">Waste avoided (fixed)</span>
                  <div className="fw-bold">{comparison.wastePercent}%</div>
                </div>
                <div>
                  <span className="cw-param-label">
                    Extrapolated month (×{elasticity.monthlyExtrapolation?.days})
                  </span>
                  <div className="fw-bold">
                    {formatINR(elasticity.monthlyExtrapolation?.elasticMonthly ?? 0)} elastic vs{" "}
                    {formatINR(elasticity.monthlyExtrapolation?.fixedMonthly ?? 0)} fixed
                  </div>
                </div>
              </div>
              <p className="text-muted small mt-2 mb-0">
                {elasticity.monthlyExtrapolation?.definition}
              </p>
              {(comparison.savingsAbsolute ?? 0) < 0 && (
                <Alert variant="warning" className="rounded-4 mt-3 mb-0">
                  In this scenario elastic provisioning costs{" "}
                  {formatINR(Math.abs(comparison.savingsAbsolute))} more over 24 hours than
                  keeping a fixed fleet, because traffic never drops long enough for the
                  extra machines to pay back their start-up hours. It is reported exactly
                  as calculated.
                </Alert>
              )}
            </div>
          </Col>
        </Row>
      </div>

      {/* Breach details */}
      {sla.breachCount > 0 && (
        <div className="cw-subsection">
          <h5 className="cw-subheading">SLA breach details</h5>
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
              {sla.breaches.map((b) => (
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

      {/* Hourly table */}
      <div className="cw-subsection">
        <h5 className="cw-subheading">Hour-by-hour breakdown</h5>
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
              <th className="text-end">{formatINR(elastic.total ?? 0)}</th>
              <th colSpan={2}>
                {sla.breachCount} breach hour{sla.breachCount === 1 ? "" : "s"}
              </th>
            </tr>
          </tfoot>
        </Table>
      </div>

      {/* How it works */}
      <div className="cw-subsection mb-0">
        <h5 className="cw-subheading">How the simulation works</h5>
        <ol className="mb-2">
          <li>
            Instances scheduled in an earlier hour become available <em>before</em> this
            hour starts.
          </li>
          <li>Read this hour&apos;s traffic demand from the 24-hour curve.</li>
          <li>
            Compute the required instances:{" "}
            <code>
              CEILING(demand ÷ ({elasticity.instanceType?.capacityReqPerSec} × 0.70))
            </code>
            , minimum {params.minInstances}.
          </li>
          <li>
            Usable capacity = active instances ×{" "}
            {elasticity.instanceType?.capacityReqPerSec} req/s × 70%.
          </li>
          <li>
            If demand exceeds usable capacity, that hour is an SLA breach and the
            shortfall is recorded.
          </li>
          <li>Cost for the hour = active instances × ₹{elasticity.instanceType?.hourlyRate}.</li>
          <li>
            If more instances are needed they arrive {params.scaleUpDelayHours} hour later;
            if fewer are needed the surplus is removed immediately, never below{" "}
            {params.minInstances}.
          </li>
        </ol>
        <p className="text-muted small mb-0">
          This is why a sudden spike shows a breach even though the &quot;required&quot; row
          already knows the right number: knowing you need a machine and having it running
          are two different things.
        </p>
      </div>
    </div>
  );
}
