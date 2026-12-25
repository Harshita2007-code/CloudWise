// ============================================================================
// CloudWise — Section 1: Workload Configuration
// ----------------------------------------------------------------------------
// Fully controlled component: the workspace owns the state so a recalculation
// updates the recommendation, the cost comparison and the simulator together.
//
// Props:
//   form, hours, templateId        — current values
//   errors, hourlyCells, warnings  — validation result
//   touched, attempted             — when to reveal errors
//   busy                           — a calculation is running
//   isStale                        — inputs changed since the last calculation
//   onFieldChange(field, value) · onHourChange(index, value) · onTouch(key)
//   onTemplateSelect(id) · onResetCurve() · onClear()
//   onCalculate() · onSave()
//   canSave / saving / saveMessage
// ============================================================================

"use client";

import Row from "react-bootstrap/Row";
import Col from "react-bootstrap/Col";
import Form from "react-bootstrap/Form";
import Button from "react-bootstrap/Button";
import Alert from "react-bootstrap/Alert";
import Spinner from "react-bootstrap/Spinner";
import TrafficChart from "@/components/TrafficChart";
import { HOUR_LABELS, TEMPLATE_OPTIONS, TRAFFIC_TEMPLATES } from "@/config/trafficTemplates";

/** The seven application types offered in the form. */
export const APPLICATION_TYPES = [
  "College ERP / Student Portal",
  "Food Delivery Application",
  "E-Commerce Store",
  "Online Learning Platform",
  "Hospital Management System",
  "Media Streaming / Social App",
  "Other Custom Application",
];

export default function WorkloadForm({
  form,
  hours,
  templateId,
  errors = {},
  hourlyCells = {},
  warnings = [],
  touched = {},
  attempted = false,
  busy = false,
  isStale = false,
  onFieldChange,
  onHourChange,
  onTouch,
  onTemplateSelect,
  onResetCurve,
  onClear,
  onCalculate,
  onSave,
  canSave = false,
  saving = false,
}) {
  const showError = (field) => (attempted || touched[field]) && errors[field];

  const chartValues = hours.map((raw) => {
    if (raw === "") return null;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? n : null;
  });

  const errorCount = Object.keys(errors).length;

  return (
    <div id="workload" className="cw-workspace-section">
      <div className="cw-section-heading">
        <span className="cw-step-badge">1</span>
        <div>
          <h2 className="fw-bold mb-0">Workload Configuration</h2>
          <p className="text-muted mb-0">
            Describe the application once. Every result further down this page is
            calculated from exactly these values.
          </p>
        </div>
      </div>

      <Form noValidate onSubmit={(e) => { e.preventDefault(); onCalculate?.(); }}>
        {/* ---------------- Basic information ---------------- */}
        <div className="cw-form-section mb-4">
          <h5 className="cw-subheading">Basic information</h5>

          <Row className="g-3">
            <Col md={6} data-field="workloadName">
              <Form.Group controlId="workloadName">
                <Form.Label className="cw-form-label">Workload name *</Form.Label>
                <Form.Control
                  type="text"
                  placeholder="e.g. Student Portal"
                  value={form.workloadName}
                  isInvalid={Boolean(showError("workloadName"))}
                  onChange={(e) => onFieldChange("workloadName", e.target.value)}
                  onBlur={() => onTouch("workloadName")}
                />
                <Form.Control.Feedback type="invalid">{errors.workloadName}</Form.Control.Feedback>
              </Form.Group>
            </Col>

            <Col md={6} data-field="applicationType">
              <Form.Group controlId="applicationType">
                <Form.Label className="cw-form-label">Application type *</Form.Label>
                <Form.Select
                  value={form.applicationType}
                  isInvalid={Boolean(showError("applicationType"))}
                  onChange={(e) => onFieldChange("applicationType", e.target.value)}
                  onBlur={() => onTouch("applicationType")}
                >
                  <option value="">Select an application type…</option>
                  {APPLICATION_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </Form.Select>
                <Form.Control.Feedback type="invalid">{errors.applicationType}</Form.Control.Feedback>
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
                  onChange={(e) => onFieldChange("appDelivery", e.target.value)}
                  onBlur={() => onTouch("appDelivery")}
                >
                  <option value="">Select an option…</option>
                  <option value="own">We will deploy our own application</option>
                  <option value="ready">A ready-to-use (off-the-shelf) application</option>
                  <option value="unsure">Not sure yet</option>
                </Form.Select>
                <Form.Text className="text-muted">Do you build it, or do you buy it?</Form.Text>
                <Form.Control.Feedback type="invalid">{errors.appDelivery}</Form.Control.Feedback>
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
                  onChange={(e) => onFieldChange("users", e.target.value)}
                  onBlur={() => onTouch("users")}
                />
                <Form.Control.Feedback type="invalid">{errors.users}</Form.Control.Feedback>
              </Form.Group>
            </Col>

            <Col md={6} data-field="avgRps">
              <Form.Group controlId="avgRps">
                <Form.Label className="cw-form-label">Average requests per second *</Form.Label>
                <Form.Control
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="e.g. 25"
                  value={form.avgRps}
                  isInvalid={Boolean(showError("avgRps"))}
                  onChange={(e) => onFieldChange("avgRps", e.target.value)}
                  onBlur={() => onTouch("avgRps")}
                />
                <Form.Control.Feedback type="invalid">{errors.avgRps}</Form.Control.Feedback>
              </Form.Group>
            </Col>

            <Col md={6} data-field="peakRps">
              <Form.Group controlId="peakRps">
                <Form.Label className="cw-form-label">Peak requests per second *</Form.Label>
                <Form.Control
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="e.g. 62"
                  value={form.peakRps}
                  isInvalid={Boolean(showError("peakRps"))}
                  onChange={(e) => onFieldChange("peakRps", e.target.value)}
                  onBlur={() => onTouch("peakRps")}
                />
                <Form.Control.Feedback type="invalid">{errors.peakRps}</Form.Control.Feedback>
              </Form.Group>
            </Col>
          </Row>
        </div>

        {/* ---------------- 24-hour traffic ---------------- */}
        <div className="cw-form-section mb-4" data-field="hourlyTraffic">
          <h5 className="cw-subheading">24-hour traffic pattern</h5>

          <Row className="g-3 align-items-end mb-3">
            <Col md={6}>
              <Form.Group controlId="template">
                <Form.Label className="cw-form-label">Start from a template</Form.Label>
                <div className="d-flex gap-2">
                  <Form.Select
                    value={templateId}
                    onChange={(e) => onTemplateSelect?.(e.target.value)}
                  >
                    {TEMPLATE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </Form.Select>
                  <Button variant="outline-secondary" type="button" onClick={onResetCurve}>
                    Reset
                  </Button>
                </div>
                <Form.Text className="text-muted">
                  {TRAFFIC_TEMPLATES[templateId]?.note ??
                    "Templates are editable samples, not measured production data."}
                </Form.Text>
              </Form.Group>
            </Col>
            <Col md={6}>
              <div className="cw-hint-box">
                <strong>Why 24 values?</strong> The whole day is modelled hour by hour so
                CloudWise can see the peak hour, the quiet hours and how bursty the traffic
                really is.
              </div>
            </Col>
          </Row>

          <div className="cw-hour-grid">
            {HOUR_LABELS.map((label, i) => {
              const cellError = hourlyCells[i];
              const reveal = attempted || touched[`h${i}`];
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
                    isInvalid={Boolean(cellError && reveal)}
                    onChange={(e) => onHourChange(i, e.target.value)}
                    onBlur={() => onTouch(`h${i}`)}
                    aria-label={`Traffic at ${label} in requests per second`}
                  />
                  {cellError && reveal && <div className="cw-field-error">{cellError}</div>}
                </div>
              );
            })}
          </div>

          {showError("hourlyTraffic") && (
            <div className="cw-field-error mt-2">{errors.hourlyTraffic}</div>
          )}

          {warnings.map((w) => (
            <Alert key={w} variant="warning" className="rounded-4 mt-3 mb-0">
              <strong>Heads-up:</strong> {w}
            </Alert>
          ))}

          <div className="cw-chart-box mt-3">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h6 className="fw-bold mb-0" style={{ color: "var(--cw-navy)" }}>
                Traffic preview
              </h6>
              <span className="text-muted small">Updates as you type</span>
            </div>
            <TrafficChart labels={HOUR_LABELS} values={chartValues} height={260} />
          </div>
        </div>

        {/* ---------------- Storage & transfer ---------------- */}
        <div className="cw-form-section mb-4">
          <h5 className="cw-subheading">Storage &amp; data transfer</h5>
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
                  onChange={(e) => onFieldChange("storageGb", e.target.value)}
                  onBlur={() => onTouch("storageGb")}
                />
                <Form.Control.Feedback type="invalid">{errors.storageGb}</Form.Control.Feedback>
              </Form.Group>
            </Col>
            <Col md={6} data-field="dataTransferGb">
              <Form.Group controlId="dataTransferGb">
                <Form.Label className="cw-form-label">Monthly data transfer (GB) *</Form.Label>
                <Form.Control
                  type="number"
                  min="0"
                  step="0.1"
                  placeholder="e.g. 400"
                  value={form.dataTransferGb}
                  isInvalid={Boolean(showError("dataTransferGb"))}
                  onChange={(e) => onFieldChange("dataTransferGb", e.target.value)}
                  onBlur={() => onTouch("dataTransferGb")}
                />
                <Form.Control.Feedback type="invalid">{errors.dataTransferGb}</Form.Control.Feedback>
              </Form.Group>
            </Col>
          </Row>
        </div>

        {/* ---------------- Technical requirements ---------------- */}
        <div className="cw-form-section mb-4">
          <h5 className="cw-subheading">Technical requirements</h5>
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
                        onFieldChange("osControl", opt);
                        onTouch("osControl");
                      }}
                    />
                  ))}
                </div>
                <Form.Text className="text-muted">
                  Yes means you install and configure the OS yourself.
                </Form.Text>
                {showError("osControl") && <div className="cw-field-error">{errors.osControl}</div>}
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
                        onFieldChange("campusRestriction", opt);
                        onTouch("campusRestriction");
                      }}
                    />
                  ))}
                </div>
                <Form.Text className="text-muted">
                  Yes means confidential records must stay inside your own network.
                </Form.Text>
                {showError("campusRestriction") && (
                  <div className="cw-field-error">{errors.campusRestriction}</div>
                )}
              </Form.Group>
            </Col>

            <Col xs={12} data-field="nonRestrictedOutside">
              <Form.Group controlId="nonRestrictedOutside">
                <Form.Label className="cw-form-label">
                  May non-restricted parts of the workload run outside your network? *
                </Form.Label>
                <div className="d-flex flex-wrap gap-4">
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
                        onFieldChange("nonRestrictedOutside", value);
                        onTouch("nonRestrictedOutside");
                      }}
                    />
                  ))}
                </div>
                <Form.Text className="text-muted">
                  Example: a public media gallery can live in the public cloud while
                  student records stay on campus.
                </Form.Text>
                {showError("nonRestrictedOutside") && (
                  <div className="cw-field-error">{errors.nonRestrictedOutside}</div>
                )}
              </Form.Group>
            </Col>
          </Row>
        </div>

        {/* ---------------- Actions ---------------- */}
        <div className="cw-action-bar">
          <Button type="submit" className="cw-btn-primary" disabled={busy}>
            {busy ? (
              <>
                <Spinner animation="border" size="sm" className="me-2" />
                Calculating…
              </>
            ) : isStale ? (
              "Recalculate"
            ) : (
              "Calculate"
            )}
          </Button>

          <Button type="button" variant="outline-secondary" onClick={onResetCurve}>
            Reset traffic curve
          </Button>

          <Button type="button" variant="outline-secondary" onClick={onClear}>
            Clear form
          </Button>

          <Button
            type="button"
            variant="success"
            className="ms-md-auto"
            disabled={!canSave || saving}
            onClick={onSave}
          >
            {saving ? (
              <>
                <Spinner animation="border" size="sm" className="me-2" />
                Saving…
              </>
            ) : (
              "Save Scenario"
            )}
          </Button>

          <span className="cw-action-note">
            {errorCount === 0
              ? isStale
                ? "Inputs changed — recalculate to refresh the results below."
                : "All checks passed."
              : `${errorCount} field${errorCount > 1 ? "s" : ""} still need attention.`}
          </span>
        </div>

        {attempted && errorCount > 0 && (
          <Alert variant="danger" className="rounded-4 mt-3 mb-0">
            <strong>Cannot calculate yet.</strong> Please fix the highlighted fields —
            CloudWise never runs an analysis on an invalid workload.
          </Alert>
        )}
      </Form>
    </div>
  );
}
