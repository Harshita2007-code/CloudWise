// ============================================================================
// CloudWise — Saved scenario detail  (/scenarios/[id])
// ----------------------------------------------------------------------------
// Shows one stored snapshot using exactly the same section components as the
// workspace, so a saved analysis looks identical to a live one.
//
// The URL itself is the shareable link — anyone with it (and access to the
// deployment) sees the same stored analysis. A "Copy link" button is provided.
// ============================================================================

"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Container from "react-bootstrap/Container";
import Alert from "react-bootstrap/Alert";
import Button from "react-bootstrap/Button";
import Spinner from "react-bootstrap/Spinner";
import Badge from "react-bootstrap/Badge";
import RecommendationSection from "@/components/analysis/RecommendationSection";
import CostSection from "@/components/analysis/CostSection";
import ElasticitySection from "@/components/analysis/ElasticitySection";

export default function ScenarioDetailPage({ params }) {
  const { id } = use(params);
  const router = useRouter();

  const [state, setState] = useState({ status: "loading", scenario: null, error: null });
  const [copied, setCopied] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/scenarios/${id}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setState({
          status: res.status === 404 ? "not-found" : "error",
          scenario: null,
          error: json.error || "Could not load this scenario.",
        });
        return;
      }
      setState({ status: "ready", scenario: json.data, error: null });
    } catch {
      setState({
        status: "error",
        scenario: null,
        error: "Could not reach the scenario service.",
      });
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const res = await fetch(`/api/scenarios/${id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setState((prev) => ({ ...prev, error: json.error || "Could not delete the scenario." }));
        return;
      }
      router.push("/scenarios");
    } catch {
      setState((prev) => ({ ...prev, error: "Could not reach the scenario service." }));
    } finally {
      setDeleting(false);
    }
  };

  if (state.status === "loading") {
    return (
      <section className="cw-section">
        <Container className="text-center py-5">
          <Spinner animation="border" style={{ color: "var(--cw-cyan)" }} />
          <p className="text-muted mt-3 mb-0">Loading the saved scenario…</p>
        </Container>
      </section>
    );
  }

  if (state.status === "not-found" || state.status === "error") {
    return (
      <section className="cw-section">
        <Container>
          <div className="cw-empty-state">
            <h3 className="fw-bold mb-2" style={{ color: "var(--cw-navy)" }}>
              {state.status === "not-found" ? "Scenario not found" : "Could not load the scenario"}
            </h3>
            <p className="text-muted">{state.error}</p>
            <Link href="/scenarios" className="btn cw-btn-primary">
              Back to saved scenarios
            </Link>
          </div>
        </Container>
      </section>
    );
  }

  const scenario = state.scenario;
  const results = scenario.results ?? {};
  const inputs = scenario.inputs ?? {};

  return (
    <section className="cw-section pt-5">
      <Container>
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
          <div>
            <Link href="/scenarios" className="text-decoration-none small text-muted">
              ← All saved scenarios
            </Link>
            <h1 className="fw-bold mt-2 mb-1" style={{ color: "var(--cw-navy)" }}>
              {scenario.name}
            </h1>
            <p className="text-muted mb-2">
              {scenario.workloadName || "Unnamed workload"} · saved{" "}
              {new Date(scenario.createdAt).toLocaleString("en-IN", {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </p>
            <div className="cw-scenario-chips">
              {scenario.serviceModel && <Badge bg="info" text="dark">{scenario.serviceModel}</Badge>}
              {scenario.deploymentModel && <Badge bg="success">{scenario.deploymentModel}</Badge>}
              {results.meta?.rulesVersion && (
                <Badge bg="light" text="dark" className="border">
                  rules v{results.meta.rulesVersion}
                </Badge>
              )}
            </div>
          </div>

          <div className="d-flex flex-wrap gap-2">
            <Button variant="outline-secondary" size="sm" onClick={copyLink}>
              {copied ? "Link copied ✓" : "Copy link"}
            </Button>
            <Link href="/workspace" className="btn btn-sm btn-outline-secondary">
              Open workspace
            </Link>
            {confirmingDelete ? (
              <>
                <Button size="sm" variant="danger" disabled={deleting} onClick={handleDelete}>
                  {deleting ? "Deleting…" : "Confirm delete"}
                </Button>
                <Button size="sm" variant="outline-secondary" onClick={() => setConfirmingDelete(false)}>
                  Cancel
                </Button>
              </>
            ) : (
              <Button size="sm" variant="outline-danger" onClick={() => setConfirmingDelete(true)}>
                Delete
              </Button>
            )}
          </div>
        </div>

        {scenario.description && (
          <Alert variant="light" className="rounded-4 border">
            {scenario.description}
          </Alert>
        )}

        <Alert variant="info" className="rounded-4">
          <strong>Saved snapshot.</strong> These numbers were computed when the scenario was
          saved and are shown exactly as stored. Edit the workload in the workspace and run a
          new analysis if you want updated figures.
        </Alert>

        <RecommendationSection recommendation={results.recommendation} />
        <CostSection cost={results.cost} />
        <ElasticitySection
          elasticity={results.elasticity}
          instanceType={inputs.instanceType ?? "iaasSmall"}
          readOnly
        />
      </Container>
    </section>
  );
}
