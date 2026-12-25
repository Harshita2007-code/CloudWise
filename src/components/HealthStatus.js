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

  // NOTE: these wrappers are <div>, not <p>. A Bootstrap <Spinner> renders a
  // block-level <div>, and a <div> inside a <p> is invalid HTML: the browser
  // closes the paragraph early, so the hydrated DOM no longer matches the
  // server HTML and React throws hydration error #418 on /dashboard.
  if (error) {
    return (
      <div className="mb-0">
        <span className="cw-status-dot cw-status-bad" />
        Could not reach /api/health — {error}
      </div>
    );
  }

  if (!health) {
    return (
      <div className="mb-0 d-flex align-items-center gap-2">
        <Spinner animation="border" size="sm" /> Checking API…
      </div>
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
