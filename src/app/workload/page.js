// ============================================================================
// CloudWise — /workload  (Phase 2)
// ----------------------------------------------------------------------------
// Four sections:
//   A. Basic Information
//   B. Traffic Pattern (templates + manual 24-hour entry + live chart)
//   C. Storage & Data Transfer
//   D. Technical Requirements
//
// Behaviour:
//   • Inline validation with the shared engine (recommendationService.js)
//   • Invalid forms never submit
//   • Submitting stores the workload in sessionStorage and moves to
//     /recommendations (no database writes in Phase 2)
//   • State is restored when the user navigates back
// ============================================================================

"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Container from "react-bootstrap/Container";
import Row from "react-bootstrap/Row";
import Col from "react-bootstrap/Col";
import Form from "react-bootstrap/Form";
import Button from "react-bootstrap/Button";
import Alert from "react-bootstrap/Alert";
import TrafficChart from "@/components/TrafficChart";
import {
  HOUR_LABELS,
  TEMPLATE_OPTIONS,
  TRAFFIC_TEMPLATES,
  emptyTrafficCurve,
} from "@/config/trafficTemplates";
import { validateWorkload } from "@/services/recommendationService";
import { saveWorkload, loadWorkload, clearWorkloadData } from "@/utils/workloadStorage";

/** The seven application types offered in Section A. */
const APPLICATION_TYPES = [
  "College ERP / Student Portal",
  "Food Delivery Application",
  "E-Commerce Store",
  "Online Learning Platform",
  "Hospital Management System",
  "Media Streaming / Social App",
  "Other Custom Application",
];

const EMPTY_FORM = {
  workloadName: "",
  applicationType: "",
  appDelivery: "",
  users: "",
  avgRps: "",
  peakRps: "",
  storageGb: "",
  dataTransferGb: "",
  osControl: "",
  campusRestriction: "",
  nonRestrictedOutside: "",
};

export default function WorkloadPage() {
  const router = useRouter();

  const [form, setForm] = useState(EMPTY_FORM);
  const [hours, setHours] = useState(emptyTrafficCurve());
  const [templateId, setTemplateId] = useState("manual");
  const [attempted, setAttempted] = useState(false);
  const [touched, setTouched] = useState({});
  const [notice, setNotice] = useState("");
  const [restored, setRestored] = useState(false);

  // ---- Restore any workload already in this browser tab -------------------
  useEffect(() => {
    const saved = loadWorkload();
    if (!saved) return;
    setForm({
      workloadName: saved.workloadName ?? "",
      applicationType: saved.applicationType ?? "",
      appDelivery: saved.appDelivery ?? "",
      users: saved.users === undefined || saved.users === null ? "" : String(saved.users),
      avgRps: saved.avgRps === undefined || saved.avgRps === null ? "" : String(saved.avgRps),
      peakRps: saved.peakRps === undefined || saved.peakRps === null ? "" : String(saved.peakRps),
      storageGb: saved.storageGb === undefined || saved.storageGb === null ? "" : String(saved.storageGb),
      dataTransferGb:
        saved.dataTransferGb === undefined || saved.dataTransferGb === null
          ? ""
          : String(saved.dataTransferGb),
      osControl: saved.osControl ?? "",
      campusRestriction: saved.campusRestriction ?? "",
      nonRestrictedOutside: saved.nonRestrictedOutside ?? "",
    });
    if (Array.isArray(saved.hourlyTraffic) && saved.hourlyTraffic.length === 24) {
      setHours(saved.hourlyTraffic.map((v) => (v === null || v === undefined ? "" : String(v))));
    }
    setRestored(true);
  }, []);

  // ---- Live validation ----------------------------------------------------
  const payload = useMemo(
    () => ({ ...form, hourlyTraffic: hours }),
    [form, hours]
  );

  const validation = useMemo(() => validateWorkload(payload), [payload]);

  /** Show a field error only after the user interacted with it (or tried to submit). */
  const showError = (field) => (attempted || touched[field]) && validation.errors[field];

  const chartValues = useMemo(
    () =>
      hours.map((raw) => {
        if (raw === "") return null;
        const n = Number(raw);
        return Number.isFinite(n) && n >= 0 ? n : null;
      }),
    [hours]
  );

  // ---- Handlers -----------------------------------------------------------
  const setField = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));
  const markTouched = (field) => setTouched((prev) => ({ ...prev, [field]: true }));

  const setHour = (index, value) => {
    setHours((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
    setTemplateId("manual");
  };

  /** Load one of the sample templates and pre-fill avg/peak if still empty. */
  const loadTemplate = (id) => {
    setTemplateId(id);
    if (id === "manual") {
      setHours(emptyTrafficCurve());
      return;
    }
    const tpl = TRAFFIC_TEMPLATES[id];
    if (!tpl) return;

    setHours(tpl.values.map((v) => String(v)));
    const peak = Math.max(...tpl.values);
    const avg = Math.round((tpl.values.reduce((a, b) => a + b, 0) / tpl.values.length) * 100) / 100;

    setForm((prev) => ({
      ...prev,
      // Only fill blanks — never overwrite what the user typed.
      avgRps: prev.avgRps === "" ? String(avg) : prev.avgRps,
      peakRps: prev.peakRps === "" ? String(peak) : prev.peakRps,
    }));
    setNotice(
      `Loaded "${tpl.name}". Average and peak request rates were pre-filled from the curve — you can edit any value.`
    );
  };

  /** Reset only the 24-hour curve. */
  const resetCurve = () => {
    setHours(emptyTrafficCurve());
    setTemplateId("manual");
    setNotice("Traffic curve reset. Choose a template or type your own 24 values.");
  };

  /** Clear the entire form (and the stored workload). */
  const clearForm = () => {
    setForm(EMPTY_FORM);
    setHours(emptyTrafficCurve());
    setTemplateId("manual");
    setAttempted(false);
    setTouched({});
    setNotice("Form cleared. All fields are empty and the saved workload was removed.");
    clearWorkloadData();
  };

  /** Validate, store in sessionStorage, then continue. */
  const analyze = (event) => {
    event.preventDefault();
    setAttempted(true);

    if (!validation.valid) {
      setNotice("");
      // Move focus to the first invalid control so the user sees the error.
      const firstKey = Object.keys(validation.errors)[0];
      const el = document.querySelector(`[data-field="${firstKey}"]`);
      if (el && typeof el.scrollIntoView === "function") {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }

    saveWorkload({
      ...form,
      users: Number(form.users),
      avgRps: Number(form.avgRps),
      peakRps: Number(form.peakRps),
      storageGb: Number(form.storageGb),
      dataTransferGb: Number(form.dataTransferGb),
      hourlyTraffic: hours.map((v) => Number(v)),
    });

    router.push("/recommendations");
  };

  const errorCount = Object.keys(validation.errors).length;

  return (
    <section className="cw-section pt-5">
      <Container>
        <div className="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-4">
          <div>
            <span className="cw-badge-phase">Phase 2 · Step 1 of 3</span>
            <h1 className="fw-bold mt-2 mb-1" style={{ color: "var(--cw-navy)" }}>
              Workload Analysis
            </h1>
            <p className="text-muted mb-0">
              Describe your application and its 24-hour traffic. CloudWise uses
              these answers to recommend a service model and a deployment model.
            </p>
          </div>
          <div className="text-muted small">
            Stored in this browser tab only — nothing is saved to a database yet.
          </div>
        </div>

        {restored && (
          <Alert variant="info" className="rounded-4">
            <strong>Welcome back.</strong> Your previously submitted workload was
            restored from this browser tab, so you can edit it and analyze again.
          </Alert>
        )}

        {notice && (
          <Alert
            variant="light"
            className="rounded-4 border"
            dismissible
            onClose={() => setNotice("")}
          >
            {notice}
          </Alert>
        )}

        <Form noValidate onSubmit={analyze}>
          {/* ================= SECTION A — BASIC INFORMATION ================= */}
          <div className="cw-form-section mb-4">
            <div className="cw-form-section-head">
              <span className="cw-step-badge">A</span>
              <div>
                <h5 className="fw-bold mb-0">Basic Information</h5>
                <div className="text-muted small">What is the application and who uses it?</div>
              </div>
            </div>

            <Row className="g-3">
              <Col md={6} data-field="workloadName">
                <Form.Group controlId="workloadName">
                  <Form.Label className="cw-form-label">Workload name *</Form.Label>
                  <Form.Control
                    type="text"
                    placeholder="e.g. ABES Student Portal"
                    value={form.workloadName}
                    isInvalid={Boolean(showError("workloadName"))}
                    onChange={(e) => setField("workloadName", e.target.value)}
                    onBlur={() => markTouched("workloadName")}
                  />
                  <Form.Control.Feedback type="invalid">
                    {validation.errors.workloadName}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>

              <Col md={6} data-field="applicationType">
                <Form.Group controlId="applicationType">
                  <Form.Label className="cw-form-label">Application type *</Form.Label>
                  <Form.Select
                    value={form.applicationType}
                    isInvalid={Boolean(showError("applicationType"))}
                    onChange={(e) => setField("applicationType", e.target.value)}
                    onBlur={() => markTouched("applicationType")}
                  >
                    <option value="">Select an application type…</option>
                    {APPLICATION_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </Form.Select>
                  <Form.Control.Feedback type="invalid">
                    {validation.errors.applicationType}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>

              <Col md={6} data-field="appDelivery">
                <Form.Group controlId="appDelivery">
                  <Form.Label className="cw-form-label">
                    How will the application be provided? *
                  </Form.Label>
                  <Form.Select
                    value={form.appDelivery}
                    isInvalid={Boolean(showError("appDelivery"))}
                    onChange={(e) => setField("appDelivery", e.target.value)}
                    onBlur={() => markTouched("appDelivery")}
                  >
                    <option value="">Select an option…</option>
                    <option value="own">We will deploy our own application</option>
                    <option value="ready">A ready-to-use (off-the-shelf) application</option>
                    <option value="unsure">Not sure yet</option>
                  </Form.Select>
                  <Form.Text className="text-muted">
                    This answers the exam-style question: do you build it, or do
                    you buy it?
                  </Form.Text>
                  <Form.Control.Feedback type="invalid">
                    {validation.errors.appDelivery}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>

              <Col md={6} data-field="users">
                <Form.Group controlId="users">
                  <Form.Label className="cw-form-label">Number of users *</Form.Label>
                  <Form.Control
                    type="number"
                    min="1"
                    step="1"
                    placeholder="e.g. 5000"
                    value={form.users}
                    isInvalid={Boolean(showError("users"))}
                    onChange={(e) => setField("users", e.target.value)}
                    onBlur={() => markTouched("users")}
                  />
                  <Form.Control.Feedback type="invalid">
                    {validation.errors.users}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>

              <Col md={6} data-field="avgRps">
                <Form.Group controlId="avgRps">
                  <Form.Label className="cw-form-label">
                    Average requests per second *
                  </Form.Label>
                  <Form.Control
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="e.g. 25"
                    value={form.avgRps}
                    isInvalid={Boolean(showError("avgRps"))}
                    onChange={(e) => setField("avgRps", e.target.value)}
                    onBlur={() => markTouched("avgRps")}
                  />
                  <Form.Control.Feedback type="invalid">
                    {validation.errors.avgRps}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>

              <Col md={6} data-field="peakRps">
                <Form.Group controlId="peakRps">
                  <Form.Label className="cw-form-label">
                    Peak requests per second *
                  </Form.Label>
                  <Form.Control
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="e.g. 62"
                    value={form.peakRps}
                    isInvalid={Boolean(showError("peakRps"))}
                    onChange={(e) => setField("peakRps", e.target.value)}
                    onBlur={() => markTouched("peakRps")}
                  />
                  <Form.Control.Feedback type="invalid">
                    {validation.errors.peakRps}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>
            </Row>
          </div>

          {/* ================== SECTION B — TRAFFIC PATTERN ================= */}
          <div className="cw-form-section mb-4" data-field="hourlyTraffic">
            <div className="cw-form-section-head">
              <span className="cw-step-badge">B</span>
              <div>
                <h5 className="fw-bold mb-0">Traffic Pattern (24 Hours)</h5>
                <div className="text-muted small">
                  Requests per second for every hour, from 00:00 to 23:00.
                </div>
              </div>
            </div>

            <Row className="g-3 align-items-end mb-3">
              <Col md={6}>
                <Form.Group controlId="template">
                  <Form.Label className="cw-form-label">Start from a template</Form.Label>
                  <div className="d-flex gap-2">
                    <Form.Select
                      value={templateId}
                      onChange={(e) => loadTemplate(e.target.value)}
                    >
                      {TEMPLATE_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </Form.Select>
                    <Button variant="outline-secondary" onClick={resetCurve} type="button">
                      Reset Curve
                    </Button>
                  </div>
                  <Form.Text className="text-muted">
                    {TRAFFIC_TEMPLATES[templateId]?.note ??
                      "Templates are editable samples, not official data."}
                  </Form.Text>
                </Form.Group>
              </Col>
              <Col md={6}>
                <div className="cw-hint-box">
                  <strong>Why 24 values?</strong> The whole day is modelled hour
                  by hour so CloudWise can see your peak hour, your quiet hours
                  and how bursty your traffic really is.
                </div>
              </Col>
            </Row>

            {/* 24 hourly inputs */}
            <div className="cw-hour-grid">
              {HOUR_LABELS.map((label, i) => {
                const cellError = validation.hourlyCells[i];
                return (
                  <div key={label} className="cw-hour-cell">
                    <label htmlFor={`hour-${i}`} className="cw-hour-label">
                      {label}
                    </label>
                    <Form.Control
                      id={`hour-${i}`}
                      type="number"
                      min="0"
                      step="1"
                      size="sm"
                      value={hours[i]}
                      isInvalid={Boolean(cellError && (attempted || touched[`h${i}`]))}
                      onChange={(e) => setHour(i, e.target.value)}
                      onBlur={() => markTouched(`h${i}`)}
                      aria-label={`Traffic at ${label} in requests per second`}
                    />
                    {cellError && (attempted || touched[`h${i}`]) && (
                      <div className="cw-field-error">{cellError}</div>
                    )}
                  </div>
                );
              })}
            </div>

            {showError("hourlyTraffic") && (
              <div className="cw-field-error mt-2">{validation.errors.hourlyTraffic}</div>
            )}

            {/* Soft (non-blocking) consistency warning */}
            {validation.warnings.map((w) => (
              <Alert key={w} variant="warning" className="rounded-4 mt-3 mb-0">
                <strong>Heads-up:</strong> {w}
              </Alert>
            ))}

            {/* Live chart */}
            <div className="cw-chart-box mt-3">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h6 className="fw-bold mb-0" style={{ color: "var(--cw-navy)" }}>
                  Live traffic preview
                </h6>
                <span className="text-muted small">Updates as you type</span>
              </div>
              <TrafficChart labels={HOUR_LABELS} values={chartValues} height={280} />
            </div>
          </div>

          {/* ============= SECTION C — STORAGE & DATA TRANSFER ============== */}
          <div className="cw-form-section mb-4">
            <div className="cw-form-section-head">
              <span className="cw-step-badge">C</span>
              <div>
                <h5 className="fw-bold mb-0">Storage &amp; Data Transfer</h5>
                <div className="text-muted small">
                  Needed later for cost comparison (Phase 3) — no costs are
                  calculated on this page.
                </div>
              </div>
            </div>

            <Row className="g-3">
              <Col md={6} data-field="storageGb">
                <Form.Group controlId="storageGb">
                  <Form.Label className="cw-form-label">Storage required (GB) *</Form.Label>
                  <Form.Control
                    type="number"
                    min="0"
                    step="0.1"
                    placeholder="e.g. 250"
                    value={form.storageGb}
                    isInvalid={Boolean(showError("storageGb"))}
                    onChange={(e) => setField("storageGb", e.target.value)}
                    onBlur={() => markTouched("storageGb")}
                  />
                  <Form.Control.Feedback type="invalid">
                    {validation.errors.storageGb}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>

              <Col md={6} data-field="dataTransferGb">
                <Form.Group controlId="dataTransferGb">
                  <Form.Label className="cw-form-label">
                    Monthly data transfer (GB) *
                  </Form.Label>
                  <Form.Control
                    type="number"
                    min="0"
                    step="0.1"
                    placeholder="e.g. 400"
                    value={form.dataTransferGb}
                    isInvalid={Boolean(showError("dataTransferGb"))}
                    onChange={(e) => setField("dataTransferGb", e.target.value)}
                    onBlur={() => markTouched("dataTransferGb")}
                  />
                  <Form.Control.Feedback type="invalid">
                    {validation.errors.dataTransferGb}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>
            </Row>
          </div>

          {/* ============ SECTION D — TECHNICAL REQUIREMENTS ================ */}
          <div className="cw-form-section mb-4">
            <div className="cw-form-section-head">
              <span className="cw-step-badge">D</span>
              <div>
                <h5 className="fw-bold mb-0">Technical Requirements</h5>
                <div className="text-muted small">
                  These two answers drive the deployment-model recommendation.
                </div>
              </div>
            </div>

            <Row className="g-4">
              <Col md={6} data-field="osControl">
                <Form.Group controlId="osControl">
                  <Form.Label className="cw-form-label">
                    Do you need control over the operating system? *
                  </Form.Label>
                  <div className="d-flex gap-3">
                    {["yes", "no"].map((opt) => (
                      <Form.Check
                        key={opt}
                        type="radio"
                        name="osControl"
                        id={`os-${opt}`}
                        label={opt === "yes" ? "Yes" : "No"}
                        checked={form.osControl === opt}
                        onChange={() => {
                          setField("osControl", opt);
                          markTouched("osControl");
                        }}
                        isInvalid={Boolean(showError("osControl"))}
                      />
                    ))}
                  </div>
                  <Form.Text className="text-muted">
                    Yes means you install and configure the OS yourself (e.g.
                    custom software, special kernel settings).
                  </Form.Text>
                  {showError("osControl") && (
                    <div className="cw-field-error">{validation.errors.osControl}</div>
                  )}
                </Form.Group>
              </Col>

              <Col md={6} data-field="campusRestriction">
                <Form.Group controlId="campusRestriction">
                  <Form.Label className="cw-form-label">
                    Must the data remain on campus? *
                  </Form.Label>
                  <div className="d-flex gap-3">
                    {["yes", "no"].map((opt) => (
                      <Form.Check
                        key={opt}
                        type="radio"
                        name="campusRestriction"
                        id={`campus-${opt}`}
                        label={opt === "yes" ? "Yes" : "No"}
                        checked={form.campusRestriction === opt}
                        onChange={() => {
                          setField("campusRestriction", opt);
                          markTouched("campusRestriction");
                        }}
                      />
                    ))}
                  </div>
                  <Form.Text className="text-muted">
                    Yes means confidential records must stay inside the college
                    network.
                  </Form.Text>
                  {showError("campusRestriction") && (
                    <div className="cw-field-error">{validation.errors.campusRestriction}</div>
                  )}
                </Form.Group>
              </Col>

              <Col md={12} data-field="nonRestrictedOutside">
                <Form.Group controlId="nonRestrictedOutside">
                  <Form.Label className="cw-form-label">
                    May non-restricted parts of the workload run outside the campus? *
                  </Form.Label>
                  <div className="d-flex gap-4">
                    {[
                      ["yes", "Yes"],
                      ["no", "No"],
                      ["unsure", "Not sure"],
                    ].map(([value, label]) => (
                      <Form.Check
                        key={value}
                        type="radio"
                        name="nonRestrictedOutside"
                        id={`outside-${value}`}
                        label={label}
                        checked={form.nonRestrictedOutside === value}
                        onChange={() => {
                          setField("nonRestrictedOutside", value);
                          markTouched("nonRestrictedOutside");
                        }}
                      />
                    ))}
                  </div>
                  <Form.Text className="text-muted">
                    Example: a public-facing media gallery can live in the public
                    cloud while student records stay on campus.
                  </Form.Text>
                  {showError("nonRestrictedOutside") && (
                    <div className="cw-field-error">
                      {validation.errors.nonRestrictedOutside}
                    </div>
                  )}
                </Form.Group>
              </Col>
            </Row>
          </div>

          {/* ======================= ACTION BUTTONS ======================== */}
          <div className="d-flex flex-wrap gap-2 align-items-center">
            <Button type="submit" className="cw-btn-primary" disabled={errorCount > 0 && attempted}>
              Analyze Workload →
            </Button>
            <Button type="button" variant="outline-secondary" onClick={resetCurve}>
              Reset Traffic Curve
            </Button>
            <Button type="button" variant="outline-danger" onClick={clearForm}>
              Clear Form
            </Button>

            <span className="ms-auto text-muted small">
              {errorCount === 0
                ? "All checks passed — ready to analyze."
                : `${errorCount} field${errorCount > 1 ? "s" : ""} still need attention.`}
            </span>
          </div>

          {attempted && errorCount > 0 && (
            <Alert variant="danger" className="rounded-4 mt-3 mb-0">
              <strong>Cannot analyze yet.</strong> Please fix the highlighted
              fields — CloudWise never submits an invalid workload.
            </Alert>
          )}
        </Form>
      </Container>
    </section>
  );
}
