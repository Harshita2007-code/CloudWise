// ============================================================================
// CloudWise — Saved scenario snapshot (shared view)
// ----------------------------------------------------------------------------
// Renders one stored analysis with exactly the same section components as the
// workspace, so a saved scenario looks identical to a live one.
//
// Used by:
//   /scenarios/[id]        — the internal view (id is the database uuid)
//   /scenarios/s/[shareId] — the shareable view (public token, no internal id)
//
// Actions
//   Copy share link   — copies the permanent /scenarios/s/<shareId> URL
//   Restore           — puts this workload back into the workspace and opens it
//   Rename            — PATCH /api/scenarios/[id]  (owner view only)
//   Delete            — DELETE /api/scenarios/[id] (owner view only)
//
// Every action talks to the real API. There are no optimistic fake states: a
// rename only shows the new name after the database confirms the update.
// ============================================================================

"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Container from "react-bootstrap/Container";
import Alert from "react-bootstrap/Alert";
import Button from "react-bootstrap/Button";
import Badge from "react-bootstrap/Badge";
import Form from "react-bootstrap/Form";
import Spinner from "react-bootstrap/Spinner";
import RecommendationSection from "@/components/analysis/RecommendationSection";
import CostSection from "@/components/analysis/CostSection";
import ElasticitySection from "@/components/analysis/ElasticitySection";
import { saveWorkload, saveSimulatorSettings } from "@/utils/workloadStorage";

export default function ScenarioSnapshot({ scenario, canEdit = false, onUpdated = null }) {
  const router = useRouter();

  const [copied, setCopied] = useState(false);
  const [copiedError, setCopiedError] = useState(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState(scenario.name);
  const [savingName, setSavingName] = useState(false);
  const [actionError, setActionError] = useState(null);

  const results = scenario.results ?? {};
  const inputs = scenario.inputs ?? {};
  const sharePath = scenario.shareId ? `/scenarios/s/${scenario.shareId}` : null;

  const copyLink = async () => {
    setCopiedError(null);
    if (!sharePath) {
      setCopiedError("This scenario has no share link yet.");
      return;
    }
    const url = `${window.location.origin}${sharePath}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopiedError(`Could not copy automatically. The link is: ${url}`);
    }
  };

  const restore = () => {
    saveWorkload(
      (inputs.workload && typeof inputs.workload === "object" ? inputs.workload : null) ??
        scenario.workload ??
        null
    );
    saveSimulatorSettings({
      instanceType: inputs.instanceType,
      useCustomParams: inputs.useCustomParams,
      targetUtilization: inputs.targetUtilization,
      minInstances: inputs.minInstances,
      scaleUpDelayHours: inputs.scaleUpDelayHours,
    });
    router.push("/workspace");
  };

  const handleRename = async () => {
    setSavingName(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/scenarios/${scenario.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: renameValue }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setActionError(json.error || "The scenario could not be renamed.");
        return;
      }
      setRenaming(false);
      if (onUpdated) onUpdated(json.data);
    } catch {
      setActionError("Could not reach the scenario service.");
    } finally {
      setSavingName(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/scenarios/${scenario.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setActionError(json.error || "The scenario could not be deleted.");
        return;
      }
      router.push("/scenarios");
    } catch {
      setActionError("Could not reach the scenario service.");
    } finally {
      setDeleting(false);
    }
  };

  return (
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
            {scenario.updatedAt && scenario.updatedAt !== scenario.createdAt && (
              <> · updated{" "}
                {new Date(scenario.updatedAt).toLocaleString("en-IN", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </>
            )}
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
          {sharePath && (
            <p className="text-muted small mt-2 mb-0">
              Share link: <code>{sharePath}</code>
            </p>
          )}
        </div>

        <div className="d-flex flex-wrap gap-2">
          <Button variant="outline-secondary" size="sm" onClick={copyLink}>
            {copied ? "Link copied ✓" : "Copy share link"}
          </Button>
          <Button variant="outline-secondary" size="sm" onClick={restore}>
            Restore in workspace
          </Button>
          {canEdit && !renaming && (
            <Button variant="outline-secondary" size="sm" onClick={() => { setRenaming(true); setRenameValue(scenario.name); }}>
              Rename
            </Button>
          )}
          {canEdit &&
            (confirmingDelete ? (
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
            ))}
        </div>
      </div>

      {copiedError && (
        <Alert variant="warning" className="rounded-4" dismissible onClose={() => setCopiedError(null)}>
          {copiedError}
        </Alert>
      )}

      {actionError && (
        <Alert variant="danger" className="rounded-4" dismissible onClose={() => setActionError(null)}>
          {actionError}
        </Alert>
      )}

      {renaming && (
        <div className="cw-alt-box mb-4">
          <Form
            onSubmit={(event) => {
              event.preventDefault();
              handleRename();
            }}
          >
            <Form.Label className="fw-semibold small">Scenario name</Form.Label>
            <div className="d-flex flex-wrap gap-2">
              <Form.Control
                value={renameValue}
                onChange={(event) => setRenameValue(event.target.value)}
                maxLength={120}
                style={{ maxWidth: 420 }}
                aria-label="Scenario name"
              />
              <Button type="submit" size="sm" className="cw-btn-primary" disabled={savingName}>
                {savingName ? <Spinner animation="border" size="sm" /> : "Save name"}
              </Button>
              <Button size="sm" variant="outline-secondary" onClick={() => setRenaming(false)}>
                Cancel
              </Button>
            </div>
          </Form>
        </div>
      )}

      {scenario.description && (
        <Alert variant="light" className="rounded-4 border">
          {scenario.description}
        </Alert>
      )}

      <Alert variant="info" className="rounded-4">
        <strong>Saved snapshot.</strong> These numbers were computed when the scenario was saved
        and are shown exactly as stored. Restore it in the workspace and run a new analysis if you
        want updated figures.
      </Alert>

      <RecommendationSection recommendation={results.recommendation} />
      <CostSection cost={results.cost} />
      <ElasticitySection
        elasticity={results.elasticity}
        instanceType={inputs.instanceType ?? "iaasSmall"}
        readOnly
      />
    </Container>
  );
}
