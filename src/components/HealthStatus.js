// ============================================================================
// CloudWise — Live API health widget (client component)
// ============================================================================
// Calls GET /api/health through the service layer (axios) and displays the
// REAL response. Used on the dashboard to prove the API route works.
// ============================================================================

"use client";

import { useEffect, useState } from "react";
import Spinner from "react-bootstrap/Spinner";
import { fetchHealth } from "@/services/healthService";

export default function HealthStatus() {
  const [health, setHealth] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchHealth()
      .then(setHealth)
      .catch((err) => setError(err.message));
  }, []);

  if (error) {
    return (
      <p className="mb-0">
        <span className="cw-status-dot cw-status-bad" />
        Could not reach /api/health — {error}
      </p>
    );
  }

  if (!health) {
    return (
      <p className="mb-0 d-flex align-items-center gap-2">
        <Spinner animation="border" size="sm" /> Checking API…
      </p>
    );
  }

  return (
    <div>
      <p className="mb-2">
        <span className="cw-status-dot cw-status-ok" />
        <strong>{health.status}</strong> — {health.service}
      </p>
      <p className="mb-0 text-muted small">
        Problem {health.problem} · Commit{" "}
        <code>{health.commit}</code>
      </p>
    </div>
  );
}
