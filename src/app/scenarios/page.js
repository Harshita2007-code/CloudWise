// ============================================================================
// CloudWise — Saved Scenarios  (/scenarios)
// ----------------------------------------------------------------------------
// Lists the analyses stored in the database, with three actions per scenario:
// open the full snapshot, add it to a comparison, or delete it.
//
// Honest states built in:
//   • storage not configured  → explains how to enable it (never fakes data)
//   • loading / error
//   • empty library
// ============================================================================

"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Container from "react-bootstrap/Container";
import Row from "react-bootstrap/Row";
import Col from "react-bootstrap/Col";
import Button from "react-bootstrap/Button";
import Alert from "react-bootstrap/Alert";
import Badge from "react-bootstrap/Badge";
import Spinner from "react-bootstrap/Spinner";
import Form from "react-bootstrap/Form";
import { formatINR } from "@/utils/costHelpers";

const MAX_COMPARE = 4;

export default function ScenariosPage() {
  const router = useRouter();
  const [state, setState] = useState({ status: "loading", scenarios: [], message: null, error: null });
  const [savedScenario, setSavedScenario] = useState(null);
  const [selected, setSelected] = useState([]);
  const [deletingId, setDeletingId] = useState(null);
  const [confirmId, setConfirmId] = useState(null);

  const load = useCallback(async () => {
    setState((prev) => ({ ...prev, status: "loading", error: null }));
    try {
      const res = await fetch("/api/scenarios", { cache: "no-store" });
      const json = await res.json();

      if (!res.ok || !json.success) {
        setState({
          status: "error",
          scenarios: [],
          message: null,
          error: json.error || "Could not load your saved scenarios.",
        });
        return;
      }

      setState({
        status: json.data.configured ? "ready" : "not-configured",
        scenarios: json.data.scenarios ?? [],
        message: json.data.message ?? null,
        error: null,
      });
      const savedId = new URLSearchParams(window.location.search).get("saved");
      setSavedScenario((json.data.scenarios ?? []).find((scenario) => scenario.id === savedId) ?? null);
    } catch {
      setState({
        status: "error",
        scenarios: [],
        message: null,
        error: "Could not reach the scenario service.",
      });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleSelected = (id) => {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= MAX_COMPARE) return prev;
      return [...prev, id];
    });
  };

  const handleDelete = async (id) => {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/scenarios/${id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setState((prev) => ({ ...prev, error: json.error || "Could not delete the scenario." }));
        return;
      }
      setConfirmId(null);
      setSelected((prev) => prev.filter((x) => x !== id));
      await load();
    } catch {
      setState((prev) => ({ ...prev, error: "Could not reach the scenario service." }));
    } finally {
      setDeletingId(null);
    }
  };

  const formatDate = (value) => {
    if (!value) return "—";
    try {
      return new Date(value).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      });
    } catch {
      return "—";
    }
  };

  return (
    <section className="cw-section pt-5">
      <Container>
        <div className="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-4">
          <div>
            <h1 className="fw-bold mb-1" style={{ color: "var(--cw-navy)" }}>
              Saved Scenarios
            </h1>
            <p className="text-muted mb-0">
              Every saved analysis keeps the workload it was built from and the numbers it
              produced, so you can revisit or compare plans later.
            </p>
          </div>
          <div className="d-flex gap-2">
            {selected.length >= 2 && (
              <Button
                variant="outline-secondary"
                onClick={() => router.push(`/scenarios/compare?ids=${selected.join(",")}`)}
              >
                Compare {selected.length} scenarios
              </Button>
            )}
            <Link href="/workspace" className="btn cw-btn-primary">
              New analysis
            </Link>
          </div>
        </div>

        {state.error && (
          <Alert variant="danger" className="rounded-4" dismissible onClose={() => setState((p) => ({ ...p, error: null }))}>
            {state.error}
          </Alert>
        )}

        {savedScenario && (
          <Alert variant="success" className="rounded-4">
            <strong>Scenario saved.</strong> “{savedScenario.name}” was inserted and loaded
            from the scenario database.{" "}
            <Link href={`/scenario/${savedScenario.id}`} className="alert-link">
              Open the saved scenario
            </Link>
          </Alert>
        )}

        {/* ---------- Storage not configured ---------- */}
        {state.status === "not-configured" && (
          <div className="cw-empty-state">
            <h3 className="fw-bold mb-2" style={{ color: "var(--cw-navy)" }}>
              Scenario storage is not configured
            </h3>
            <p className="text-muted">
              {state.message ??
                "Saving scenarios needs a database connection. Everything else in CloudWise works without it."}
            </p>
            <div className="cw-alt-box text-start mx-auto" style={{ maxWidth: 620 }}>
              <h6 className="fw-bold mb-2">How to enable saved scenarios</h6>
              <ol className="small mb-0 ps-3">
                <li>
                  Create a free Neon PostgreSQL database and copy its connection string.
                </li>
                <li>
                  Add it to <code>.env.local</code> as <code>DATABASE_URL=…</code> (or set it
                  in your hosting provider&apos;s environment variables).
                </li>
                <li>
                  Run <code>npm run db:migrate</code> to create the scenarios table.
                </li>
                <li>Reload this page — scenarios you save will appear here.</li>
              </ol>
            </div>
          </div>
        )}

        {/* ---------- Loading ---------- */}
        {state.status === "loading" && (
          <div className="text-center py-5">
            <Spinner animation="border" style={{ color: "var(--cw-cyan)" }} />
            <p className="text-muted mt-3 mb-0">Loading your scenarios…</p>
          </div>
        )}

        {/* ---------- Empty ---------- */}
        {state.status === "ready" && state.scenarios.length === 0 && (
          <div className="cw-empty-state">
            <h3 className="fw-bold mb-2" style={{ color: "var(--cw-navy)" }}>
              No saved scenarios yet
            </h3>
            <p className="text-muted">
              Run an analysis in the Cloud Analysis Workspace and press{" "}
              <strong>Save Scenario</strong> to keep it here.
            </p>
            <Link href="/workspace" className="btn cw-btn-primary">
              Open the workspace
            </Link>
          </div>
        )}

        {/* ---------- List ---------- */}
        {state.status === "ready" && state.scenarios.length > 0 && (
          <>
            {selected.length > 0 && (
              <Alert variant="info" className="rounded-4">
                {selected.length} scenario{selected.length > 1 ? "s" : ""} selected — select at
                least two (maximum {MAX_COMPARE}) to compare them.
              </Alert>
            )}

            <Row className="g-3">
              {state.scenarios.map((scenario) => (
                <Col key={scenario.id} md={6} xl={4}>
                  <div className="cw-scenario-card h-100">
                    <div className="d-flex justify-content-between align-items-start gap-2">
                      <div>
                        <h5 className="fw-bold mb-1" style={{ color: "var(--cw-navy)" }}>
                          {scenario.name}
                        </h5>
                        <div className="text-muted small">
                          {scenario.workloadName || "Unnamed workload"} ·{" "}
                          {formatDate(scenario.createdAt)}
                        </div>
                      </div>
                      <Form.Check
                        type="checkbox"
                        aria-label={`Select ${scenario.name} for comparison`}
                        checked={selected.includes(scenario.id)}
                        onChange={() => toggleSelected(scenario.id)}
                        disabled={
                          !selected.includes(scenario.id) && selected.length >= MAX_COMPARE
                        }
                      />
                    </div>

                    {scenario.description && (
                      <p className="text-muted small mt-2 mb-0">{scenario.description}</p>
                    )}

                    <div className="cw-scenario-chips mt-3">
                      {scenario.serviceModel && (
                        <Badge bg="info" text="dark">
                          {scenario.serviceModel}
                        </Badge>
                      )}
                      {scenario.deploymentModel && (
                        <Badge bg="success">{scenario.deploymentModel}</Badge>
                      )}
                      {typeof scenario.monthlyCost === "number" && (
                        <Badge bg="light" text="dark" className="border">
                          best {formatINR(scenario.monthlyCost)}/mo
                        </Badge>
                      )}
                    </div>

                    {scenario.shareId && (
                      <p className="text-muted small mt-2 mb-0">
                        Share: <code>/scenarios/s/{scenario.shareId}</code>
                      </p>
                    )}

                    <div className="d-flex flex-wrap gap-2 mt-3">
                      <Link href={`/scenarios/${scenario.id}`} className="btn btn-sm cw-btn-primary">
                        Open
                      </Link>

                      {confirmId === scenario.id ? (
                        <>
                          <Button
                            size="sm"
                            variant="danger"
                            disabled={deletingId === scenario.id}
                            onClick={() => handleDelete(scenario.id)}
                          >
                            {deletingId === scenario.id ? "Deleting…" : "Confirm delete"}
                          </Button>
                          <Button size="sm" variant="outline-secondary" onClick={() => setConfirmId(null)}>
                            Cancel
                          </Button>
                        </>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline-danger"
                          onClick={() => setConfirmId(scenario.id)}
                        >
                          Delete
                        </Button>
                      )}
                    </div>
                  </div>
                </Col>
              ))}
            </Row>
          </>
        )}
      </Container>
    </section>
  );
}
