// ============================================================================
// CloudWise — Cloud Analysis Workspace  (/workspace)
// ----------------------------------------------------------------------------
// ONE page, ONE workload, THREE results:
//   1. Workload Configuration   (the only form on the page)
//   2. Cloud Recommendation     (service + deployment model)
//   3. Monthly Cost Comparison  (five options)
//   4. Elasticity Simulator     (24-hour simulation of the same curve)
//
// DATA FLOW
//   The workspace holds a single `workload` object in React state. Pressing
//   Calculate sends it to POST /api/analyze, which runs the three engines
//   against that one object and returns one bundle. Sections 2–4 are pure
//   renderers of that bundle, so they can never disagree with each other.
//   Editing an input marks the results stale; recalculating refreshes all three
//   at once. Nothing is duplicated in the page components.
// ============================================================================

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Container from "react-bootstrap/Container";
import Alert from "react-bootstrap/Alert";
import Button from "react-bootstrap/Button";
import Form from "react-bootstrap/Form";
import Spinner from "react-bootstrap/Spinner";
import WorkloadForm from "@/components/analysis/WorkloadForm";
import RecommendationSection from "@/components/analysis/RecommendationSection";
import CostSection from "@/components/analysis/CostSection";
import ElasticitySection from "@/components/analysis/ElasticitySection";
import { emptyTrafficCurve, TRAFFIC_TEMPLATES } from "@/config/trafficTemplates";
import { validateWorkload } from "@/services/recommendationService";
import { SYSTEM_PARAMS } from "@/config/cloudConfig";
import {
  saveWorkload,
  loadWorkload,
  loadSimulatorSettings,
  clearSimulatorSettings,
} from "@/utils/workloadStorage";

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

const SECTION_LINKS = [
  { id: "workload", label: "1 · Workload", enabled: true },
  { id: "recommendation", label: "2 · Recommendation", enabled: true },
  { id: "cost", label: "3 · Cost comparison", enabled: true },
  { id: "elasticity", label: "4 · Elasticity", enabled: true },
];

export default function WorkspacePage() {
  const router = useRouter();
  // ---- Workload state (single source of truth for all sections) ----------
  const [form, setForm] = useState(EMPTY_FORM);
  const [hours, setHours] = useState(emptyTrafficCurve());
  const [templateId, setTemplateId] = useState("manual");
  const [touched, setTouched] = useState({});
  const [attempted, setAttempted] = useState(false);

  // ---- Simulator settings (part of the same analysis request) ------------
  const [instanceType, setInstanceType] = useState("iaasSmall");
  const [useCustom, setUseCustom] = useState(false);
  const [custom, setCustom] = useState({
    targetUtilization: SYSTEM_PARAMS.targetUtilization,
    minInstances: SYSTEM_PARAMS.minInstances,
    scaleUpDelayHours: SYSTEM_PARAMS.scaleUpDelayHours,
  });

  // ---- Results -----------------------------------------------------------
  const [results, setResults] = useState(null); // { recommendation, cost, elasticity, meta }
  const [status, setStatus] = useState("idle"); // idle | loading | error | ready
  const [error, setError] = useState(null);
  const [isStale, setIsStale] = useState(false);

  // ---- Save-scenario panel ----------------------------------------------
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [saveDescription, setSaveDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const savingRef = useRef(false);

  const saveFormRef = useRef(null);
  const resultsRef = useRef(null);

  // ---- Validation (shared with the API — same rules, same module) --------
  const payload = useMemo(() => ({ ...form, hourlyTraffic: hours }), [form, hours]);
  const validation = useMemo(() => validateWorkload(payload), [payload]);

  const buildRequestPayload = useCallback(
    () => ({
      workload: {
        ...form,
        users: Number(form.users),
        avgRps: Number(form.avgRps),
        peakRps: Number(form.peakRps),
        storageGb: Number(form.storageGb),
        dataTransferGb: Number(form.dataTransferGb),
        hourlyTraffic: hours.map((v) => Number(v)),
      },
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
    [form, hours, instanceType, useCustom, custom]
  );

  // ---- Run the analysis --------------------------------------------------
  const calculate = useCallback(
    async (requestPayload) => {
      setStatus("loading");
      setError(null);

      try {
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(requestPayload ?? buildRequestPayload()),
        });
        const json = await res.json();

        if (!res.ok || !json.success) {
          setStatus("error");
          setError(json.error || "The analysis could not be completed.");
          return;
        }

        setResults(json.data);
        resultsRef.current = json.data;
        setStatus("ready");
        setIsStale(false);
        setSaveError(null);

        // Keep the workload available to other pages (saved scenarios, reloads).
        saveWorkload(requestPayload?.workload ?? buildRequestPayload().workload);
      } catch {
        setStatus("error");
        setError("Could not reach the analysis service. Please try again.");
      }
    },
    [buildRequestPayload]
  );

  // ---- Restore a previous workload on mount ------------------------------
  useEffect(() => {
    const saved = loadWorkload();
    if (!saved || !Array.isArray(saved.hourlyTraffic) || saved.hourlyTraffic.length !== 24) {
      return;
    }

    const restoredForm = {
      workloadName: saved.workloadName ?? "",
      applicationType: saved.applicationType ?? "",
      appDelivery: saved.appDelivery ?? "",
      users: saved.users ?? "",
      avgRps: saved.avgRps ?? "",
      peakRps: saved.peakRps ?? "",
      storageGb: saved.storageGb ?? "",
      dataTransferGb: saved.dataTransferGb ?? "",
      osControl: saved.osControl ?? "",
      campusRestriction: saved.campusRestriction ?? "",
      nonRestrictedOutside: saved.nonRestrictedOutside ?? "",
    };

    setForm(
      Object.fromEntries(
        Object.entries(restoredForm).map(([k, v]) => [k, v === null || v === undefined ? "" : String(v)])
      )
    );
    setHours(saved.hourlyTraffic.map((v) => String(v)));

    // A saved scenario may have queued simulator settings ("Restore in
    // workspace"). Apply them once, then clear them so a later refresh does not
    // silently re-apply old settings.
    const simulator = loadSimulatorSettings();
    if (simulator) {
      if (typeof simulator.instanceType === "string") setInstanceType(simulator.instanceType);
      setUseCustom(Boolean(simulator.useCustomParams));
      setCustom((prev) => ({
        targetUtilization:
          Number(simulator.targetUtilization) > 0
            ? Number(simulator.targetUtilization)
            : prev.targetUtilization,
        minInstances:
          Number(simulator.minInstances) > 0 ? Number(simulator.minInstances) : prev.minInstances,
        scaleUpDelayHours:
          Number(simulator.scaleUpDelayHours) >= 0
            ? Number(simulator.scaleUpDelayHours)
            : prev.scaleUpDelayHours,
      }));
      clearSimulatorSettings();
    }
  }, []);

  // ---- Handlers ----------------------------------------------------------
  const handleFieldChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (results) setIsStale(true);
  };

  const handleHourChange = (index, value) => {
    setHours((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
    setTemplateId("manual");
    if (results) setIsStale(true);
  };

  const handleTemplateSelect = (id) => {
    setTemplateId(id);
    if (id === "manual") {
      setHours(emptyTrafficCurve());
      if (results) setIsStale(true);
      return;
    }
    const tpl = TRAFFIC_TEMPLATES[id];
    if (!tpl) return;

    setHours(tpl.values.map((v) => String(v)));
    const peak = Math.max(...tpl.values);
    const avg =
      Math.round((tpl.values.reduce((a, b) => a + b, 0) / tpl.values.length) * 100) / 100;

    setForm((prev) => ({
      ...prev,
      avgRps: prev.avgRps === "" ? String(avg) : prev.avgRps,
      peakRps: prev.peakRps === "" ? String(peak) : prev.peakRps,
    }));
    if (results) setIsStale(true);
  };

  const handleResetCurve = () => {
    setHours(emptyTrafficCurve());
    setTemplateId("manual");
    if (results) setIsStale(true);
  };

  const handleClear = () => {
    setForm(EMPTY_FORM);
    setHours(emptyTrafficCurve());
    setTemplateId("manual");
    setTouched({});
    setAttempted(false);
    setResults(null);
    resultsRef.current = null;
    setStatus("idle");
    setError(null);
    setIsStale(false);
    setSaveError(null);
    setSaveOpen(false);
  };

  const handleCalculate = () => {
    setAttempted(true);
    if (!validation.valid) {
      const firstKey = Object.keys(validation.errors)[0];
      const el = document.querySelector(`[data-field="${firstKey}"]`);
      if (el && typeof el.scrollIntoView === "function") {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }
    calculate();
  };

  /** Machine type / advanced parameters re-run the simulation immediately. */
  const recalculateWith = (overrides) => {
    if (!results) return;
    calculate({
      ...buildRequestPayload(),
      ...overrides,
    });
  };

  const handleInstanceTypeChange = (key) => {
    setInstanceType(key);
    recalculateWith({ instanceType: key });
  };

  const handleCustomToggle = (checked) => {
    setUseCustom(checked);
    recalculateWith({
      useCustomParams: checked,
      ...(checked
        ? {
            targetUtilization: Number(custom.targetUtilization),
            minInstances: Number(custom.minInstances),
            scaleUpDelayHours: Number(custom.scaleUpDelayHours),
          }
        : {}),
    });
  };

  const handleCustomChange = (next) => {
    setCustom(next);
    recalculateWith({
      useCustomParams: true,
      targetUtilization: Number(next.targetUtilization),
      minInstances: Number(next.minInstances),
      scaleUpDelayHours: Number(next.scaleUpDelayHours),
    });
  };

  // ---- Save scenario -----------------------------------------------------
  const openSaveForm = () => {
    setSaveName(form.workloadName ? `${form.workloadName} analysis` : "");
    setSaveDescription("");
    setSaveError(null);
    setSaveOpen(true);
    requestAnimationFrame(() => {
      saveFormRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  };

  const handleSave = async () => {
    if (savingRef.current) return;

    const name = saveName.trim();
    if (!name) {
      setSaveError("Enter a name for this scenario.");
      return;
    }
    if (!canSave || !results) {
      setSaveError("Calculate a valid workload and refresh stale results before saving.");
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setSaveError(null);
    try {
      const simulationParams = results.elasticity?.systemParams ?? {};
      const res = await fetch("/api/scenarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description: saveDescription,
          workload: results.inputs.workload,
          instanceType: results.inputs.instanceType,
          useCustomParams: results.inputs.useCustomParams,
          ...(results.inputs.useCustomParams
            ? {
                targetUtilization: simulationParams.targetUtilization,
                minInstances: simulationParams.minInstances,
                scaleUpDelayHours: simulationParams.scaleUpDelayHours,
              }
            : {}),
        }),
      });
      const json = await res.json();

      if (res.status !== 201 || !json.success || !json.data?.id) {
        setSaveError(json.error || "The database did not confirm that the scenario was saved.");
        return;
      }

      setSaveOpen(false);
      router.push(`/scenarios?saved=${encodeURIComponent(json.data.id)}`);
    } catch {
      setSaveError("Could not save the scenario because the scenario service could not be reached. Please try again.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const canSave = status === "ready" && Boolean(results) && !isStale && validation.valid;

  // ---- Render ------------------------------------------------------------
  return (
    <div className="cw-workspace">
      {/* Sticky section navigation */}
      <div className="cw-section-nav">
        <Container>
          <div className="cw-section-nav-inner">
            <span className="cw-section-nav-title">Cloud Analysis Workspace</span>
            <div className="cw-section-nav-links">
              {SECTION_LINKS.map((link) => (
                <a key={link.id} href={`#${link.id}`} className="cw-section-nav-link">
                  {link.label}
                </a>
              ))}
            </div>
            <div className="cw-section-nav-actions">
              <Button
                size="sm"
                className="cw-btn-primary"
                onClick={handleCalculate}
                disabled={status === "loading"}
              >
                {status === "loading" ? "Calculating…" : isStale ? "Recalculate" : "Calculate"}
              </Button>
              <Button
                size="sm"
                variant="success"
                onClick={openSaveForm}
                disabled={saving}
              >
                Save Scenario
              </Button>
            </div>
          </div>
        </Container>
      </div>

      <Container className="py-4">
        <div className="mb-4">
          <h1 className="fw-bold mb-1" style={{ color: "var(--cw-navy)" }}>
            Cloud Analysis Workspace
          </h1>
          <p className="text-muted mb-0">
            Configure one workload, then see its recommended cloud model, the monthly cost
            of five deployment options and a 24-hour elasticity simulation — all calculated
            from the same inputs.
          </p>
        </div>

        {/* Save feedback */}
        {saveError && (
          <Alert variant="danger" className="rounded-4" dismissible onClose={() => setSaveError(null)}>
            <strong>Could not save the scenario.</strong> {saveError}
          </Alert>
        )}

        {saveOpen && (
          <div ref={saveFormRef} className="cw-form-section mb-4">
            <h5 className="cw-subheading">Save this analysis</h5>
            <Form
              onSubmit={(e) => {
                e.preventDefault();
                handleSave();
              }}
            >
              <div className="row g-3 align-items-end">
                <div className="col-md-5">
                  <Form.Group controlId="saveName">
                    <Form.Label className="cw-form-label">Scenario name *</Form.Label>
                    <Form.Control
                      type="text"
                      placeholder="e.g. Student Portal — Q1 plan"
                      value={saveName}
                      required
                      maxLength={120}
                      onChange={(e) => setSaveName(e.target.value)}
                    />
                    <Form.Control.Feedback type="invalid">
                      Enter a scenario name of no more than 120 characters.
                    </Form.Control.Feedback>
                  </Form.Group>
                </div>
                <div className="col-md-5">
                  <Form.Group controlId="saveDescription">
                    <Form.Label className="cw-form-label">Note (optional)</Form.Label>
                    <Form.Control
                      type="text"
                      placeholder="e.g. Before the exam-season traffic increase"
                      value={saveDescription}
                      onChange={(e) => setSaveDescription(e.target.value)}
                    />
                  </Form.Group>
                </div>
                <div className="col-md-2 d-flex gap-2">
                  <Button type="submit" variant="success" disabled={saving}>
                    {saving ? <Spinner animation="border" size="sm" /> : "Save"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline-secondary"
                    disabled={saving}
                    onClick={() => setSaveOpen(false)}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </Form>
            <p className="text-muted small mt-3 mb-0">
              The analysis is recomputed on the server before it is stored, so a saved
              scenario always contains the numbers this workload actually produces.
            </p>
          </div>
        )}

        {error && (
          <Alert variant="danger" className="rounded-4">
            <strong>Analysis failed.</strong> {error}
          </Alert>
        )}

        {/* ---------- Section 1: the only form ---------- */}
        <WorkloadForm
          form={form}
          hours={hours}
          templateId={templateId}
          errors={validation.errors}
          hourlyCells={validation.hourlyCells}
          warnings={validation.warnings}
          touched={touched}
          attempted={attempted}
          busy={status === "loading"}
          isStale={isStale}
          onFieldChange={handleFieldChange}
          onHourChange={handleHourChange}
          onTouch={(key) => setTouched((prev) => ({ ...prev, [key]: true }))}
          onTemplateSelect={handleTemplateSelect}
          onResetCurve={handleResetCurve}
          onClear={handleClear}
          onCalculate={handleCalculate}
          onSave={openSaveForm}
          saving={saving}
        />

        {/* ---------- Sections 2–4: renderers of one result bundle ---------- */}
        {status === "loading" && !results && (
          <div className="cw-workspace-section text-center py-5">
            <Spinner animation="border" style={{ color: "var(--cw-cyan)" }} />
            <p className="text-muted mt-3 mb-0">Running the analysis…</p>
          </div>
        )}

        {!results && status !== "loading" && (
          <div className="cw-empty-state">
            <h3 className="fw-bold mb-2" style={{ color: "var(--cw-navy)" }}>
              Your results will appear here
            </h3>
            <p className="text-muted mb-0">
              Fill in the workload above and press <strong>Calculate</strong>. The cloud
              recommendation, the monthly cost comparison and the elasticity simulation are
              all generated from that single workload.
            </p>
          </div>
        )}

        {results && (
          <>
            {isStale && (
              <Alert variant="warning" className="rounded-4 d-flex justify-content-between align-items-center flex-wrap gap-2">
                <span>
                  <strong>Inputs changed.</strong> The results below were calculated from the
                  previous values.
                </span>
                <Button size="sm" className="cw-btn-primary" onClick={handleCalculate}>
                  Recalculate now
                </Button>
              </Alert>
            )}

            <RecommendationSection recommendation={results.recommendation} />
            <CostSection cost={results.cost} />
            <ElasticitySection
              elasticity={results.elasticity}
              instanceType={instanceType}
              onInstanceTypeChange={handleInstanceTypeChange}
              useCustom={useCustom}
              onCustomToggle={handleCustomToggle}
              custom={custom}
              onCustomChange={handleCustomChange}
              busy={status === "loading"}
            />

            <div className="cw-workspace-footer">
              <Button variant="outline-secondary" onClick={handleClear}>
                Start a new analysis
              </Button>
              <Button variant="success" onClick={openSaveForm} disabled={saving}>
                Save Scenario
              </Button>
              <Link href="/scenarios" className="btn btn-outline-secondary">
                View saved scenarios
              </Link>
            </div>
          </>
        )}
      </Container>
    </div>
  );
}
