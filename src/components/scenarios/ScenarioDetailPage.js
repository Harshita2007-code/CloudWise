"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Container from "react-bootstrap/Container";
import Spinner from "react-bootstrap/Spinner";
import ScenarioSnapshot from "@/components/scenarios/ScenarioSnapshot";

export default function ScenarioDetailPage({ params }) {
  const { id } = use(params);
  const [state, setState] = useState({
    status: "loading",
    scenario: null,
    error: null,
  });
  const [canEdit, setCanEdit] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/scenarios/${id}`, {
        cache: "no-store",
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        setState({
          status: res.status === 404 ? "not-found" : "error",
          scenario: null,
          error:
            json.error || "Could not load this saved scenario.",
        });
        return;
      }

      setState({
        status: "ready",
        scenario: json.data,
        error: null,
      });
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

  useEffect(() => {
    let active = true;
    setCanEdit(false);

    async function loadAccess() {
      try {
        const response = await fetch("/api/auth/session", {
          cache: "no-store",
          credentials: "same-origin",
        });
        const payload = await response.json();

        if (active) {
          setCanEdit(
            Boolean(
              response.ok &&
                payload?.success &&
                payload?.data?.authenticated
            )
          );
        }
      } catch {
        if (active) setCanEdit(false);
      }
    }

    loadAccess();

    return () => {
      active = false;
    };
  }, [id]);

  if (state.status === "loading") {
    return (
      <section className="cw-section">
        <Container className="text-center py-5">
          <Spinner
            animation="border"
            style={{ color: "var(--cw-cyan)" }}
          />
          <p className="text-muted mt-3 mb-0">
            Loading the saved scenario…
          </p>
        </Container>
      </section>
    );
  }

  if (state.status !== "ready") {
    return (
      <section className="cw-section">
        <Container>
          <div className="cw-empty-state">
            <h3
              className="fw-bold mb-2"
              style={{ color: "var(--cw-navy)" }}
            >
              {state.status === "not-found"
                ? "Scenario not found"
                : "Could not load the scenario"}
            </h3>
            <p className="text-muted">{state.error}</p>
            <Link
              href="/scenarios"
              className="btn cw-btn-primary"
            >
              Back to saved scenarios
            </Link>
          </div>
        </Container>
      </section>
    );
  }

  return (
    <section className="cw-section pt-5">
      <ScenarioSnapshot
        scenario={state.scenario}
        canEdit={canEdit}
        onUpdated={(updated) =>
          setState({
            status: "ready",
            scenario: updated,
            error: null,
          })
        }
      />
    </section>
  );
}