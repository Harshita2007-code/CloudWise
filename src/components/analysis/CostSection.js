// ============================================================================
// CloudWise — Section 3: Monthly Cost Comparison
// ----------------------------------------------------------------------------
// Renders the cost bundle from costCalculationService.js. Shared by the
// Cloud Analysis Workspace and the saved-scenario detail view.
//
// Props:
//   cost — the `cost` object from /api/analyze
// ============================================================================

"use client";

import Row from "react-bootstrap/Row";
import Col from "react-bootstrap/Col";
import Table from "react-bootstrap/Table";
import Badge from "react-bootstrap/Badge";
import Accordion from "react-bootstrap/Accordion";
import CwChart from "@/components/charts/CwChart";
import { HOUR_LABELS } from "@/config/trafficTemplates";
import { formatINR, formatINRShort, percentOf } from "@/utils/costHelpers";

/** Plain-language explanation of why the cheapest option won. */
function cheapestReason(cost) {
  const cheap = cost.options.find((o) => o.id === cost.cheapest.id);
  if (!cheap) return "";

  const computeShare = percentOf(cheap.compute, cheap.total);
  const byId = {
    iaasOnDemand:
      "on-demand IaaS bills each instance only for the hours it actually runs, so quiet night hours cost almost nothing.",
    iaasReserved:
      "Reserved IaaS trades flexibility for a 40% discount on the hourly rate. Reserved capacity is billed for all 720 hours, so it wins when the workload needs that capacity almost all the time.",
    paas:
      "PaaS charges ₹6 per instance-hour with 150 req/s per instance and no operating-system work, which is cheaper than renting IaaS machines of similar capacity for this workload.",
    saas:
      "SaaS is a flat per-user price with unlimited capacity, so a workload with a small user base gets the simplest and cheapest bill of all.",
    onPremise:
      "On-premise spreads a fixed ₹2,40,000 over 36 months and adds ₹3,000 upkeep, so once traffic is high enough to keep a unit well used, the fixed monthly cost undercuts hourly cloud billing.",
  };

  return `${cheap.name} is the cheapest option for this workload at ${formatINR(
    cheap.total
  )} per month, with compute making up ${computeShare}% of that total. In plain terms: ${
    byId[cost.cheapest.id] ?? "its compute, storage and transfer total is lower than every other option."
  }`;
}

export default function CostSection({ cost }) {
  if (!cost) return null;

  const options = cost.options ?? [];
  const cheapestId = cost.cheapest?.id;

  const totalLabels = options.map((o) => o.name);
  const totalsData = [
    { label: "Total monthly cost (₹)", data: options.map((o) => o.total), color: "#00b4d8" },
  ];
  const stackedData = [
    { label: "Compute", data: options.map((o) => o.compute), color: "#0a2540" },
    { label: "Storage", data: options.map((o) => o.storage), color: "#00b4d8" },
    { label: "Transfer", data: options.map((o) => o.transfer), color: "#f59e0b" },
  ];

  return (
    <div id="cost" className="cw-workspace-section">
      <div className="cw-section-heading">
        <span className="cw-step-badge">3</span>
        <div>
          <h2 className="fw-bold mb-0">Monthly Cost Comparison</h2>
          <p className="text-muted mb-0">
            Five deployment options priced with the CloudWise Reference Pricing Model
            for the same workload.
          </p>
        </div>
      </div>

      <div className="cw-alt-box mb-4">
        <strong>How a month is calculated:</strong> {cost.assumption} Storage and data
        transfer use the same published rates for every option — no invented discounts
        or hidden fees. These are illustrative estimates, not provider quotations.
      </div>

      <div className="cw-alt-box mb-4">
        <strong>Traffic inputs:</strong>{" "}
        Declared workload average {cost.workload?.declaredAverageTraffic ?? "not provided"} req/s
        {" · "}declared peak {cost.workload?.declaredPeakTraffic ?? "not provided"} req/s.
        {" "}Calculated from the submitted 24-hour curve: average{" "}
        {cost.workload?.calculatedAverageTraffic ?? cost.workload?.averageTraffic} req/s and peak{" "}
        {cost.workload?.calculatedPeakTraffic ?? cost.workload?.peakTraffic} req/s.
        {" "}Both cost comparison and elasticity simulation use that submitted curve.
      </div>

      {/* Summary */}
      <Row className="g-3 mb-4">
        <Col xs={12} md={6} xl={3}>
          <div className="cw-stat-card h-100 border-success">
            <div className="cw-param-label">Cheapest option</div>
            <div className="cw-param-value" style={{ fontSize: "1.3rem" }}>
              {cost.cheapest?.name}
            </div>
            <div className="text-success fw-bold">{formatINR(cost.cheapest?.total ?? 0)}/month</div>
          </div>
        </Col>
        <Col xs={12} md={6} xl={3}>
          <div className="cw-stat-card h-100 border-danger">
            <div className="cw-param-label">Most expensive</div>
            <div className="cw-param-value" style={{ fontSize: "1.3rem" }}>
              {cost.mostExpensive?.name}
            </div>
            <div className="text-danger fw-bold">{formatINR(cost.mostExpensive?.total ?? 0)}/month</div>
          </div>
        </Col>
        <Col xs={12} md={6} xl={3}>
          <div className="cw-stat-card h-100">
            <div className="cw-param-label">Monthly savings</div>
            <div className="cw-param-value">{formatINR(cost.savings?.absolute ?? 0)}</div>
            <div className="text-muted small">
              {cost.savings?.percent ?? 0}% cheaper than the costliest option
            </div>
          </div>
        </Col>
        <Col xs={12} md={6} xl={3}>
          <div className="cw-stat-card h-100">
            <div className="cw-param-label">Machine size chosen</div>
            <div className="cw-param-value" style={{ fontSize: "1.3rem" }}>
              {cost.workload?.vmSelected}
            </div>
            <div className="text-muted small">Smallest size covering the peak at 70%</div>
          </div>
        </Col>
      </Row>

      {/* Table */}
      <div className="cw-subsection">
        <h5 className="cw-subheading">Cost comparison (per month)</h5>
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
            {options.map((o) => (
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
                  {o.id === cost.mostExpensive?.id && <Badge bg="danger">Most expensive</Badge>}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>

      {/* Charts */}
      <Row className="g-3 my-2">
        <Col lg={6}>
          <div className="cw-chart-box h-100">
            <h6 className="fw-bold mb-2" style={{ color: "var(--cw-navy)" }}>
              Total monthly cost by option
            </h6>
            <CwChart
              type="bar"
              labels={totalLabels}
              datasets={totalsData}
              height={280}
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
              labels={totalLabels}
              datasets={stackedData}
              height={280}
              yTitle="₹ per month"
              valueSuffix=" ₹"
            />
          </div>
        </Col>
      </Row>

      {/* Breakdown cards */}
      <div className="cw-subsection">
        <h5 className="cw-subheading">Cost breakdown</h5>
        <Row className="g-3">
          {options.map((o) => (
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
                  {(o.notes ?? []).map((n) => (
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

      {/* Detailed maths */}
      <div className="cw-subsection">
        <h5 className="cw-subheading">Detailed calculation</h5>
        <Accordion flush>
          {options.map((o, index) => (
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
                          <th>
                            Storage ({cost.workload?.storageGb} GB × ₹{o.storageRate}/GB)
                          </th>
                          <td className="text-end">{formatINR(o.storage)}</td>
                        </tr>
                        <tr>
                          <th>
                            Transfer ({cost.workload?.dataTransferGb} GB × ₹{o.transferRate}/GB)
                          </th>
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
                        {Object.entries(o.details ?? {})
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

                {o.details?.hourlyCurve && (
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

      {/* Why cheapest */}
      <div className="cw-subsection mb-0">
        <h5 className="cw-subheading">Why is {cost.cheapest?.name} the cheapest?</h5>
        <p className="mb-2">{cheapestReason(cost)}</p>
        <p className="text-muted small mb-0">{cost.savings?.definition}</p>
      </div>
    </div>
  );
}
