// ============================================================================
// CloudWise — /how-it-works
// ----------------------------------------------------------------------------
// Explains, in plain language:
//   • every service model (IaaS / PaaS / SaaS)
//   • every deployment model (Public / Private / Hybrid / Community)
//   • the exact decision tables the engine uses
//   • the difference between service model and deployment model
//   • a visual decision-flow diagram
//
// ⚠️ HONESTY: these are CloudWise's application-level rules. They are NOT
// official provider quotations. The definitions are imported from the same
// knowledge base the engine uses, so the page can never drift from the code.
// ============================================================================

import Container from "react-bootstrap/Container";
import Row from "react-bootstrap/Row";
import Col from "react-bootstrap/Col";
import Table from "react-bootstrap/Table";
import {
  SERVICE_KNOWLEDGE,
  DEPLOYMENT_KNOWLEDGE,
  BURST_RATIO_THRESHOLD,
  RULES_VERSION,
  DISCLAIMER,
} from "@/services/recommendationService";
import { SYSTEM_PARAMS, RATE_CARD } from "@/config/cloudConfig";

export const metadata = {
  title: "How It Works — CloudWise",
  description:
    "The transparent, documented rules CloudWise uses to recommend a cloud service model and deployment model.",
};

/** A single model block used for both service and deployment models. */
function ModelBlock({ id, model, tint }) {
  return (
    <div className="cw-form-section mb-3" id={id}>
      <div className="cw-form-section-head">
        <div className={`cw-model-chip ${tint}`}>{id}</div>
        <div>
          <h5 className="fw-bold mb-0">{model.fullName}</h5>
        </div>
      </div>

      <Row className="g-3">
        <Col lg={6}>
          <div className="cw-alt-box h-100">
            <h6 className="fw-bold mb-1">Definition</h6>
            <p className="mb-3">{model.definition}</p>
            <h6 className="fw-bold mb-1">How it works</h6>
            <p className="mb-0 text-muted">
              {id === "IaaS" &&
                "The provider runs the physical servers, network and storage. You choose a virtual machine size, install your own operating system and manage everything above the hypervisor. You pay per hour per machine."}
              {id === "PaaS" &&
                "You push your code to the platform. The provider runs the OS, language runtime, scaling engine and databases. You pay per instance-hour and the platform adds or removes instances for you."}
              {id === "SaaS" &&
                "The vendor hosts a finished application. You sign in with a browser, pay per user per month, and never touch servers or code."}
              {id === "Public Cloud" &&
                "Infrastructure lives in the provider's data centres and is shared with other customers through secure isolation (virtual networks, tenants)."}
              {id === "Private Cloud" &&
                "Infrastructure is dedicated to a single organisation — usually running in your own campus data centre — so nobody else's workload shares it."}
              {id === "Hybrid Cloud" &&
                "Two environments are connected by a secure link. Restricted data and services stay in the private part; other components run in the public part."}
              {id === "Community Cloud" &&
                "Several organisations with shared goals (e.g. affiliated colleges) jointly use one dedicated cloud under a common governance and security policy."}
            </p>
          </div>
        </Col>

        <Col lg={6}>
          <div className="cw-alt-box h-100">
            <h6 className="fw-bold mb-1">When it is appropriate</h6>
            <p className="mb-3">{model.whenAppropriate}</p>
            <Row className="g-2">
              <Col sm={6}>
                <div className="fw-bold text-success small mb-1">Advantages</div>
                <ul className="ps-3 small mb-0">
                  {model.advantages.map((a) => (
                    <li key={a} className="mb-1">
                      {a}
                    </li>
                  ))}
                </ul>
              </Col>
              <Col sm={6}>
                <div className="fw-bold text-danger small mb-1">Limitations</div>
                <ul className="ps-3 small mb-0">
                  {model.limitations.map((l) => (
                    <li key={l} className="mb-1">
                      {l}
                    </li>
                  ))}
                </ul>
              </Col>
            </Row>
          </div>
        </Col>
      </Row>
    </div>
  );
}

export default function HowWeDecidePage() {
  const serviceRules = [
    {
      id: "S1",
      condition: "OS-level control required = Yes",
      result: "IaaS",
      note: "Highest priority — control requirements override everything else.",
    },
    {
      id: "S2",
      condition: "OS control = No, application is ready-made (off-the-shelf)",
      result: "SaaS",
      note: "Nothing to build or host — consume the finished product.",
    },
    {
      id: "S3",
      condition: "OS control = No, you deploy your own application code",
      result: "PaaS",
      note: "Managed platform runs your code without infrastructure work.",
    },
    {
      id: "S4",
      condition: "OS control = No, delivery = Not sure",
      result: "PaaS (with a documented assumption)",
      note: "Balanced default; SaaS is suggested as the alternative.",
    },
  ];

  const deploymentRules = [
    {
      id: "D1",
      condition: "Data must stay on campus = No",
      result: "Public Cloud",
      note: "No restriction, so elasticity and shared cost win.",
    },
    {
      id: "D2",
      condition: "Campus = Yes AND non-restricted parts may run outside = Yes",
      result: "Hybrid Cloud",
      note: "Restricted part private, rest public.",
    },
    {
      id: "D3",
      condition: "Campus = Yes AND nothing may run outside = No",
      result: "Private Cloud",
      note: "Everything stays dedicated and on campus.",
    },
    {
      id: "D4",
      condition: "Campus = Yes AND outside = Not sure",
      result: `Traffic heuristic → Hybrid if peak ≥ ${BURST_RATIO_THRESHOLD}× average (or peak > ${RATE_CARD.onPremise.capacityReqPerSec} req/s), otherwise Private`,
      note: "Bursty traffic benefits from public burst capacity; steady traffic does not.",
    },
    {
      id: "D5",
      condition: "Multiple organisations share the platform",
      result: "Community Cloud — never auto-recommended",
      note: "The workload form does not ask about multi-organisation sharing, so CloudWise explains Community Cloud instead of guessing.",
    },
  ];

  return (
    <section className="cw-section pt-5">
      <Container>
        <h1 className="fw-bold mt-2 mb-2" style={{ color: "var(--cw-navy)" }}>
          How It Works
        </h1>
        <p className="text-muted" style={{ maxWidth: "70ch" }}>
          Every recommendation CloudWise produces comes from the rules on this page,
          and every price comes from one published pricing model. Nothing is random, nothing is hidden, and the same answers always
          produce the same result. Rules version{" "}
          <strong>{RULES_VERSION}</strong>.
        </p>

        <div className="cw-alt-box mb-4">
          <strong>Please read this first:</strong> {DISCLAIMER} CloudWise has
          written these rules to mirror how a cloud architect reasons, and shows
          the applied rule on every recommendation.
        </div>

        {/* -------------------- Service vs Deployment -------------------- */}
        <div className="cw-form-section mb-4">
          <h3 className="fw-bold mb-3" style={{ color: "var(--cw-navy)" }}>
            Service model vs deployment model — two different questions
          </h3>
          <Row className="g-3">
            <Col md={6}>
              <div className="cw-alt-box h-100">
                <h6 className="fw-bold">Service model — “what do I get?”</h6>
                <p className="mb-0 text-muted">
                  How much of the stack the provider manages for you. IaaS gives
                  you machines, PaaS gives you a platform, SaaS gives you finished
                  software. This is about your team&apos;s workload.
                </p>
              </div>
            </Col>
            <Col md={6}>
              <div className="cw-alt-box h-100">
                <h6 className="fw-bold">Deployment model — “where does it run?”</h6>
                <p className="mb-0 text-muted">
                  Who owns the infrastructure and who shares it. Public, Private,
                  Hybrid and Community describe location, ownership and tenancy.
                  This is about data, control and compliance.
                </p>
              </div>
            </Col>
            <Col xs={12}>
              <p className="text-muted mb-0">
                Example: “PaaS on a Private Cloud” means you deploy your own code
                on a managed platform <em>that runs inside your campus</em>. They
                are independent choices — hence two separate recommendations.
              </p>
            </Col>
          </Row>
        </div>

        {/* -------------------------- Service models --------------------- */}
        <h3 className="fw-bold mb-3 mt-5" style={{ color: "var(--cw-navy)" }}>
          Service models
        </h3>

        <div className="cw-anchor-nav d-flex flex-wrap mb-3">
          {Object.keys(SERVICE_KNOWLEDGE).map((key) => (
            <span key={key}>
              <a className="cw-anchor-link" href={`#${key}`}>
                {key}
              </a>
            </span>
          ))}
        </div>

        {Object.entries(SERVICE_KNOWLEDGE).map(([key, model]) => (
          <ModelBlock key={key} id={key} model={model} tint="cw-chip-service" />
        ))}

        {/* ------------------------ Deployment models -------------------- */}
        <h3 className="fw-bold mb-3 mt-5" style={{ color: "var(--cw-navy)" }}>
          Deployment models
        </h3>

        <div className="cw-anchor-nav d-flex flex-wrap mb-3">
          {Object.keys(DEPLOYMENT_KNOWLEDGE).map((key) => (
            <span key={key}>
              <a className="cw-anchor-link" href={`#${key.replace(/\s/g, "-")}`}>
                {key}
              </a>
            </span>
          ))}
        </div>

        {Object.entries(DEPLOYMENT_KNOWLEDGE).map(([key, model]) => (
          <ModelBlock
            key={key}
            id={key}
            model={model}
            tint="cw-chip-deploy"
          />
        ))}

        {/* ------------------------ Pricing model ------------------------- */}
        <h3 className="fw-bold mb-3 mt-5" id="pricing" style={{ color: "var(--cw-navy)" }}>
          Pricing model and assumptions
        </h3>
        <p className="text-muted" style={{ maxWidth: "75ch" }}>
          Every cost in CloudWise is calculated from one published model — the{" "}
          <strong>CloudWise Reference Pricing Model</strong>. The numbers are illustrative
          and used to compare options on equal terms. They are not live market prices, not
          quotations from any provider, and CloudWise is not affiliated with any cloud
          vendor.
        </p>

        <Table responsive bordered hover className="cw-table align-middle">
          <thead>
            <tr>
              <th>Item</th>
              <th>Rate used in every calculation</th>
              <th>Capacity</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="fw-semibold">{RATE_CARD.iaasSmall.name}</td>
              <td>₹{RATE_CARD.iaasSmall.hourlyRate}/hour</td>
              <td>{RATE_CARD.iaasSmall.capacityReqPerSec} req/s · 2 vCPU · 4 GB</td>
            </tr>
            <tr>
              <td className="fw-semibold">{RATE_CARD.iaasMedium.name}</td>
              <td>₹{RATE_CARD.iaasMedium.hourlyRate}/hour</td>
              <td>{RATE_CARD.iaasMedium.capacityReqPerSec} req/s · 4 vCPU · 8 GB</td>
            </tr>
            <tr>
              <td className="fw-semibold">{RATE_CARD.iaasLarge.name}</td>
              <td>₹{RATE_CARD.iaasLarge.hourlyRate}/hour</td>
              <td>{RATE_CARD.iaasLarge.capacityReqPerSec} req/s · 8 vCPU · 16 GB</td>
            </tr>
            <tr>
              <td className="fw-semibold">Reserved IaaS</td>
              <td>{RATE_CARD.reservedIaas.discountPercent}% discount, billed for all {RATE_CARD.reservedIaas.billingHours} hours</td>
              <td>Same capacity as on-demand</td>
            </tr>
            <tr>
              <td className="fw-semibold">{RATE_CARD.paas.name}</td>
              <td>₹{RATE_CARD.paas.hourlyRate}/hour per instance</td>
              <td>{RATE_CARD.paas.capacityReqPerSec} req/s raw · {Math.round(SYSTEM_PARAMS.targetUtilization * 100)}% target utilization ({Math.round(RATE_CARD.paas.capacityReqPerSec * SYSTEM_PARAMS.targetUtilization)} usable req/s) · scales one instance at a time</td>
            </tr>
            <tr>
              <td className="fw-semibold">{RATE_CARD.saas.name}</td>
              <td>₹{RATE_CARD.saas.monthlyRatePerUser}/user/month</td>
              <td>Unlimited capacity</td>
            </tr>
            <tr>
              <td className="fw-semibold">On-premise</td>
              <td>
                ₹{RATE_CARD.onPremise.initialCost.toLocaleString("en-IN")} over{" "}
                {RATE_CARD.onPremise.amortizationMonths} months + ₹
                {RATE_CARD.onPremise.monthlyUpkeep.toLocaleString("en-IN")}/month upkeep
              </td>
              <td>{RATE_CARD.onPremise.capacityReqPerSec} req/s per unit</td>
            </tr>
            <tr>
              <td className="fw-semibold">{RATE_CARD.storage.name}</td>
              <td>₹{RATE_CARD.storage.ratePerGbMonth}/GB per month</td>
              <td>—</td>
            </tr>
            <tr>
              <td className="fw-semibold">Data transfer</td>
              <td>₹{RATE_CARD.dataTransfer.ratePerGb}/GB transferred</td>
              <td>—</td>
            </tr>
          </tbody>
        </Table>

        <div className="cw-alt-box mt-3">
          <h6 className="fw-bold mb-2">Assumptions applied to every estimate</h6>
          <ul className="mb-0 small">
            <li>
              One billing month is {SYSTEM_PARAMS.billingMonthDays} days ={" "}
              {SYSTEM_PARAMS.billingHours} hours.
            </li>
            <li>
              Monthly costs repeat your 24-hour traffic curve across{" "}
              {SYSTEM_PARAMS.billingMonthDays} identical days. The 24-hour figures from the
              simulator are exact; monthly figures are an explicit extrapolation.
            </li>
            <li>
              Instances are sized at {Math.round(SYSTEM_PARAMS.targetUtilization * 100)}%
              target utilization, with a minimum of {SYSTEM_PARAMS.minInstances} instance.
            </li>
            <li>
              PaaS instance counts use the same target: {RATE_CARD.paas.capacityReqPerSec} req/s
              raw capacity × {Math.round(SYSTEM_PARAMS.targetUtilization * 100)}% =
              {" "}{Math.round(RATE_CARD.paas.capacityReqPerSec * SYSTEM_PARAMS.targetUtilization)} usable req/s per instance.
            </li>
            <li>
              New instances need {SYSTEM_PARAMS.scaleUpDelayHours} hour before they can
              serve traffic; scale-down is immediate.
            </li>
            <li>Storage and data transfer use the same published rates for every option.</li>
          </ul>
        </div>

        {/* -------------------------- Decision tables -------------------- */}
        <h3 className="fw-bold mb-3 mt-5" style={{ color: "var(--cw-navy)" }}>
          Decision table — service model
        </h3>
        <p className="text-muted">
          Rules are evaluated top to bottom; the first match wins.
        </p>
        <Table responsive bordered hover className="cw-table align-middle">
          <thead>
            <tr>
              <th style={{ width: "8%" }}>Rule</th>
              <th>Condition (from your answers)</th>
              <th style={{ width: "26%" }}>Recommended model</th>
              <th>Why</th>
            </tr>
          </thead>
          <tbody>
            {serviceRules.map((r) => (
              <tr key={r.id}>
                <td className="fw-bold">{r.id}</td>
                <td>{r.condition}</td>
                <td className="fw-semibold">{r.result}</td>
                <td className="text-muted small">{r.note}</td>
              </tr>
            ))}
          </tbody>
        </Table>

        <h3 className="fw-bold mb-3 mt-5" style={{ color: "var(--cw-navy)" }}>
          Decision table — deployment model
        </h3>
        <Table responsive bordered hover className="cw-table align-middle">
          <thead>
            <tr>
              <th style={{ width: "8%" }}>Rule</th>
              <th>Condition (from your answers)</th>
              <th style={{ width: "30%" }}>Recommended deployment</th>
              <th>Why</th>
            </tr>
          </thead>
          <tbody>
            {deploymentRules.map((r) => (
              <tr key={r.id}>
                <td className="fw-bold">{r.id}</td>
                <td>{r.condition}</td>
                <td className="fw-semibold">{r.result}</td>
                <td className="text-muted small">{r.note}</td>
              </tr>
            ))}
          </tbody>
        </Table>

        <div className="cw-alt-box mt-3">
          <h6 className="fw-bold mb-2">Constants this page depends on</h6>
          <ul className="mb-0 small">
            <li>
              Target utilization: {Math.round(SYSTEM_PARAMS.targetUtilization * 100)}%
              (reference configuration)
            </li>
            <li>
              Minimum instances: {SYSTEM_PARAMS.minInstances} (reference
              configuration)
            </li>
            <li>
              Burst threshold for rule D4: {BURST_RATIO_THRESHOLD}× peak-to-average
              (an application-level constant in{" "}
              <code>recommendationService.js</code>, not a pricing input)
            </li>
            <li>
              On-premise capacity used in D4:{" "}
              {RATE_CARD.onPremise.capacityReqPerSec} req/s (reference pricing model)
            </li>
          </ul>
        </div>

        {/* ------------------------ Decision flow ------------------------ */}
        <h3 className="fw-bold mb-3 mt-5" style={{ color: "var(--cw-navy)" }}>
          Decision flow
        </h3>

        <div className="cw-flow mb-4">
          <div className="cw-flow-node cw-flow-start">Workload submitted</div>
          <div className="cw-flow-arrow">↓</div>

          <div className="cw-flow-node cw-flow-question">
            Q1 · Do you need OS-level control?
          </div>
          <div className="cw-flow-branches">
            <div className="cw-flow-branch">
              <span className="cw-flow-tag">Yes</span>
              <div className="cw-flow-node cw-flow-answer">IaaS</div>
            </div>
            <div className="cw-flow-branch">
              <span className="cw-flow-tag">No</span>
              <div className="cw-flow-node cw-flow-question">
                Q2 · Own code or ready-made app?
              </div>
              <div className="cw-flow-branches">
                <div className="cw-flow-branch">
                  <span className="cw-flow-tag">Ready-made</span>
                  <div className="cw-flow-node cw-flow-answer">SaaS</div>
                </div>
                <div className="cw-flow-branch">
                  <span className="cw-flow-tag">Own code / Not sure</span>
                  <div className="cw-flow-node cw-flow-answer">PaaS</div>
                </div>
              </div>
            </div>
          </div>

          <div className="cw-flow-arrow">↓ (deployment is decided separately)</div>

          <div className="cw-flow-node cw-flow-question">
            Q3 · Must data stay on campus?
          </div>
          <div className="cw-flow-branches">
            <div className="cw-flow-branch">
              <span className="cw-flow-tag">No</span>
              <div className="cw-flow-node cw-flow-answer">Public Cloud</div>
            </div>
            <div className="cw-flow-branch">
              <span className="cw-flow-tag">Yes</span>
              <div className="cw-flow-node cw-flow-question">
                Q4 · May non-restricted parts run outside?
              </div>
              <div className="cw-flow-branches">
                <div className="cw-flow-branch">
                  <span className="cw-flow-tag">Yes</span>
                  <div className="cw-flow-node cw-flow-answer">Hybrid Cloud</div>
                </div>
                <div className="cw-flow-branch">
                  <span className="cw-flow-tag">No</span>
                  <div className="cw-flow-node cw-flow-answer">Private Cloud</div>
                </div>
                <div className="cw-flow-branch">
                  <span className="cw-flow-tag">Not sure</span>
                  <div className="cw-flow-node cw-flow-answer">
                    Heuristic: bursty → Hybrid, steady → Private
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="cw-flow-arrow">↓</div>
          <div className="cw-flow-node cw-flow-end">
            Recommendation + reasons + alternative + assumptions
          </div>
        </div>

        {/* -------------------------- Community -------------------------- */}
        <div className="cw-form-section">
          <h5 className="fw-bold mb-2" style={{ color: "var(--cw-navy)" }}>
            Why Community Cloud is never automatically recommended
          </h5>
          <p className="mb-0">
            Community Cloud only makes sense when several organisations
            deliberately share one compliant platform. The workload form asks
            about your single application, so CloudWise cannot know whether other
            organisations participate. Recommending it would be a guess — so we
            explain it instead. If multiple colleges later agree to share a
            platform under common governance, Community Cloud becomes a strong
            candidate.
          </p>
        </div>
      </Container>
    </section>
  );
}
