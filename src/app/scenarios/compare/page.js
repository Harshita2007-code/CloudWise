// ============================================================================
// CloudWise — Scenario comparison  (/scenarios/compare?ids=a,b)
// ----------------------------------------------------------------------------
// Lines up 2–4 saved scenarios: the inputs they were built from, the models
// CloudWise recommended, the monthly cost of every option, and the elasticity
// outcome. Comparison is read from the stored snapshots — nothing is recomputed
// or invented here.
// ============================================================================

"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Container from "react-bootstrap/Container";
import Table from "react-bootstrap/Table";
import Alert from "react-bootstrap/Alert";
import Spinner from "react-bootstrap/Spinner";
import Badge from "react-bootstrap/Badge";
import CwChart from "@/components/charts/CwChart";
import { formatINR } from "@/utils/costHelpers";

function CompareScenariosContent() {
  const searchParams = useSearchParams();
  const idsParam = searchParams.get("ids") ?? "";

  const [state, setState] = useState({ status: "loading", scenarios: [], error: null });

  useEffect(() => {
    const ids = idsParam.split(",").map((s) => s.trim()).filter(Boolean);

    if (ids.length < 2) {
      setState({
        status: "error",
        scenarios: [],
        error: "Select at least two scenarios on the Saved Scenarios page to compare them.",
      });
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/scenarios/compare?ids=${ids.join(",")}`, { cache: "no-store" });
        const json = await res.json();
        if (cancelled) return;

        if (!res.ok || !json.success) {
          setState({ status: "error", scenarios: [], error: json.error || "Could not compare these scenarios." });
          return;
        }
        setState({ status: "ready", scenarios: json.data.scenarios, error: null });
      } catch {
        if (!cancelled) {
          setState({ status: "error", scenarios: [], error: "Could not reach the scenario service." });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [idsParam]);

  if (state.status === "loading") {
    return (
      <section className="cw-section">
        <Container className="text-center py-5">
          <Spinner animation="border" style={{ color: "var(--cw-cyan)" }} />
          <p className="text-muted mt-3 mb-0">Comparing scenarios…</p>
        </Container>
      </section>
    );
  }

  if (state.status === "error") {
    return (
      <section className="cw-section">
        <Container>
          <div className="cw-empty-state">
            <h3 className="fw-bold mb-2" style={{ color: "var(--cw-navy)" }}>
              Nothing to compare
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

  const scenarios = state.scenarios;

  /** Row definitions: label + how to read a value from one scenario. */
  const rows = [
    { label: "Workload", get: (s) => s.workloadName ?? "—" },
    {
      label: "Users",
      get: (s) => (s.inputs?.workload?.users ?? 0).toLocaleString("en-IN"),
    },
    { label: "Peak traffic", get: (s) => `${s.inputs?.workload?.peakRps ?? 0} req/s` },
    { label: "Storage", get: (s) => `${s.inputs?.workload?.storageGb ?? 0} GB` },
    { label: "Data transfer", get: (s) => `${s.inputs?.workload?.dataTransferGb ?? 0} GB/month` },
    { label: "Service model", get: (s) => s.serviceModel ?? "—" },
    { label: "Deployment model", get: (s) => s.deploymentModel ?? "—" },
    {
      label: "On-demand IaaS",
      get: (s) => formatINR(optionTotal(s, "iaasOnDemand")),
    },
    { label: "Reserved IaaS", get: (s) => formatINR(optionTotal(s, "iaasReserved")) },
    { label: "PaaS", get: (s) => formatINR(optionTotal(s, "paas")) },
    { label: "SaaS", get: (s) => formatINR(optionTotal(s, "saas")) },
    { label: "On-premise", get: (s) => formatINR(optionTotal(s, "onPremise")) },
    {
      label: "Cheapest option",
      get: (s) => `${s.results?.cost?.cheapest?.name ?? "—"} (${formatINR(s.monthlyCost ?? 0)})`,
    },
    {
      label: "SLA breach hours",
      get: (s) => String(s.results?.elasticity?.summary?.slaBreachCount ?? 0),
    },
    {
      label: "Elastic 24-h cost",
      get: (s) => formatINR(s.results?.elasticity?.elastic?.total ?? 0),
    },
    {
      label: "Fixed 24-h cost",
      get: (s) => formatINR(s.results?.elasticity?.fixed?.total ?? 0),
    },
    {
      label: "Savings from scaling",
      get: (s) => formatINR(s.results?.elasticity?.comparison?.savingsAbsolute ?? 0),
    },
    {
      label: "Over-provisioning waste",
      get: (s) => `${s.results?.elasticity?.comparison?.wastePercent ?? 0}%`,
    },
  ];

  function optionTotal(scenario, optionId) {
    const option = (scenario.results?.cost?.options ?? []).find((o) => o.id === optionId);
    return option?.total ?? 0;
  }

  // Cheapest monthly cost per scenario — the headline comparison.
  const costChart = {
    labels: scenarios.map((s) => s.name),
    datasets: [
      {
        label: "Cheapest monthly cost (₹)",
        data: scenarios.map((s) => s.monthlyCost ?? 0),
        color: "#00b4d8",
      },
    ],
  };

  return (
    <section className="cw-section pt-5">
      <Container>
        <div className="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-4">
          <div>
            <Link href="/scenarios" className="text-decoration-none small text-muted">
              ← All saved scenarios
            </Link>
            <h1 className="fw-bold mt-2 mb-1" style={{ color: "var(--cw-navy)" }}>
              Scenario Comparison
            </h1>
            <p className="text-muted mb-0">
              {scenarios.length} saved analyses, side by side. Every figure is read from the
              stored snapshot.
            </p>
          </div>
          <ClassLegend />
        </div>

        <Alert variant="info" className="rounded-4">
          <strong>Reading this table:</strong> the cost rows show the total monthly
          cost for that scenario. The elasticity rows show what the 24-hour simulation found
          for the same scenario.
        </Alert>

        <div className="cw-chart-box mb-4">
          <h6 className="fw-bold mb-2" style={{ color: "var(--cw-navy)" }}>
            Cheapest monthly cost per scenario
          </h6>
          <CwChart
            type="bar"
            labels={costChart.labels}
            datasets={costChart.datasets}
            height={280}
            yTitle="₹ per month"
            valueSuffix=" ₹"
          />
        </div>

        <Table responsive bordered hover className="cw-table align-middle">
          <thead>
            <tr>
              <th style={{ minWidth: 190 }}>Metric</th>
              {scenarios.map((s) => (
                <th key={s.id} className="text-end">
                  {s.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <th>{row.label}</th>
                {scenarios.map((s) => (
                  <td key={s.id} className="text-end">
                    {row.get(s)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </Table>

        <div className="d-flex flex-wrap gap-2 mt-4">
          <Link href="/scenarios" className="btn btn-outline-secondary">
            Back to saved scenarios
          </Link>
          <Link href="/workspace" className="btn cw-btn-primary">
            Run a new analysis
          </Link>
        </div>
      </Container>
    </section>
  );
}

/** Page wrapper — Suspense keeps the search-params read safe for static builds. */
export default function CompareScenariosPage() {
  return (
    <Suspense
      fallback={
        <section className="cw-section">
          <Container className="text-center py-5">
            <Spinner animation="border" style={{ color: "var(--cw-cyan)" }} />
            <p className="text-muted mt-3 mb-0">Comparing scenarios…</p>
          </Container>
        </section>
      }
    >
      <CompareScenariosContent />
    </Suspense>
  );
}

/** Small legend explaining where the numbers come from. */
function ClassLegend() {
  return (
    <div className="d-flex flex-wrap gap-2">
      <Badge bg="light" text="dark" className="border">
        Prices: CloudWise Reference Pricing Model
      </Badge>
      <Badge bg="light" text="dark" className="border">
        Snapshots, not live recalculation
      </Badge>
    </div>
  );
}
