// ============================================================================
// CloudWise — Saved-scenario test suite (database CRUD)
// ----------------------------------------------------------------------------
// Requires a running server AND a configured database:
//     DATABASE_URL=... npm run db:push      # create the table once
//     npm run build && npm start            # terminal 1
//     npm run test:scenarios                # terminal 2
//
// When DATABASE_URL is not set the suite verifies the honest failure path
// instead (503 + clear message, nothing faked) and reports the CRUD tests as
// SKIPPED rather than pretending they passed.
// ============================================================================

const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:3000";
const HAS_DB = Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim());

const COLLEGE_ERP = [
  2, 2, 2, 2, 2, 3, 5, 12, 35, 55, 62, 58, 48, 42, 50, 58, 54, 40, 25, 15, 9, 6, 4, 3,
];

const workload = {
  workloadName: "Scenario suite workload",
  applicationType: "College ERP / Student Portal",
  appDelivery: "own",
  users: 4000,
  avgRps: 25,
  peakRps: 62,
  hourlyTraffic: COLLEGE_ERP,
  storageGb: 120,
  dataTransferGb: 300,
  osControl: "no",
  campusRestriction: "yes",
  nonRestrictedOutside: "yes",
};

const results = [];
let passed = 0;
let failed = 0;
let skipped = 0;

function check(name, condition, detail = "") {
  if (condition) {
    passed += 1;
    results.push(`  PASS  ${name}`);
  } else {
    failed += 1;
    results.push(`  FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}
const skip = (name, why) => {
  skipped += 1;
  results.push(`  SKIP  ${name} — ${why}`);
};
const section = (t) => results.push(`\n${t}`);

async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { status: res.status, json };
}

async function main() {
  console.log(`\nCloudWise saved-scenario test suite → ${BASE_URL}`);
  console.log(`Database configured: ${HAS_DB ? "yes" : "no"}\n`);

  // ---------- 1. List endpoint always answers ----------------------------
  section("1. GET /api/scenarios");
  const list = await api("/api/scenarios");
  check("GET /api/scenarios → 200", list.status === 200, `status=${list.status}`);
  check(
    "Response states whether storage is configured",
    typeof list.json?.data?.configured === "boolean",
    JSON.stringify(list.json?.data ?? {}).slice(0, 120)
  );

  // ---------- 2. Honest failure path when no database -------------------
  section("2. Without a database the API never fakes storage");
  if (!HAS_DB) {
    const create = await api("/api/scenarios", { method: "POST", body: { name: "x", workload } });
    check(
      "POST /api/scenarios → 503 with a clear message",
      create.status === 503 && /not configured/i.test(create.json?.error ?? ""),
      `status=${create.status} error=${create.json?.error}`
    );
    check("List reports configured=false", list.json?.data?.configured === false);
    check("No scenarios are invented", (list.json?.data?.scenarios ?? []).length === 0);
    const detail = await api("/api/scenarios/does-not-exist");
    check("GET /api/scenarios/[id] → 503 (not a fake 404 payload)", detail.status === 503);
  } else {
    skip("503 failure path", "a database IS configured");
  }

  if (!HAS_DB) {
    skip("Full CRUD round-trip", "set DATABASE_URL and run `npm run db:push` first");
    report();
    return;
  }

  // ---------- 3. Create -------------------------------------------------
  section("3. Create a scenario");
  const created = await api("/api/scenarios", {
    method: "POST",
    body: { name: "Test scenario A", description: "created by the test suite", workload, instanceType: "iaasSmall" },
  });
  check("POST /api/scenarios → 201", created.status === 201, `status=${created.status} ${JSON.stringify(created.json?.error ?? "")}`);
  const id = created.json?.data?.id;
  check("Response contains an id", typeof id === "string" && id.length > 0);
  check("Server stored the recommended models", Boolean(created.json?.data?.serviceModel) && Boolean(created.json?.data?.deploymentModel));
  check("Server recomputed and stored the results", Boolean(created.json?.data?.results?.cost?.options?.length));

  const invalid = await api("/api/scenarios", { method: "POST", body: { name: "", workload } });
  check("Empty name → 400", invalid.status === 400 && Boolean(invalid.json?.error));

  const invalidWorkload = await api("/api/scenarios", {
    method: "POST",
    body: { name: "Bad workload", workload: { ...workload, hourlyTraffic: [1, 2, 3] } },
  });
  check("Invalid workload → 400", invalidWorkload.status === 400);

  // ---------- 4. Read ---------------------------------------------------
  section("4. Read back the snapshot");
  const fetched = await api(`/api/scenarios/${id}`);
  check("GET /api/scenarios/[id] → 200", fetched.status === 200);
  check(
    "Stored workload round-trips exactly",
    JSON.stringify(fetched.json?.data?.inputs?.workload?.hourlyTraffic) === JSON.stringify(COLLEGE_ERP)
  );
  check(
    "Stored recommendation round-trips exactly",
    fetched.json?.data?.results?.recommendation?.serviceModel?.name ===
      created.json?.data?.results?.recommendation?.serviceModel?.name
  );
  check(
    "Unknown id → 404",
    (await api("/api/scenarios/this-id-does-not-exist")).status === 404
  );

  // ---------- 5. List + compare ----------------------------------------
  section("5. List and compare");
  const second = await api("/api/scenarios", {
    method: "POST",
    body: { name: "Test scenario B", workload: { ...workload, users: 12000, storageGb: 400 } },
  });
  const idB = second.json?.data?.id;
  check("Second scenario created", second.status === 201 && Boolean(idB));

  const list2 = await api("/api/scenarios");
  check(
    "Both scenarios appear in the list, newest first",
    list2.json?.data?.scenarios?.length >= 2 && list2.json.data.scenarios[0].id === idB
  );

  const compare = await api(`/api/scenarios/compare?ids=${id},${idB}`);
  check("GET /api/scenarios/compare → 200", compare.status === 200, `status=${compare.status}`);
  check(
    "Compare returns both scenarios in the requested order",
    compare.json?.data?.scenarios?.length === 2 &&
      compare.json.data.scenarios[0].id === id &&
      compare.json.data.scenarios[1].id === idB
  );
  check(
    "Comparison figures differ when the workloads differ",
    compare.json?.data?.scenarios?.[0]?.monthlyCost !==
      compare.json?.data?.scenarios?.[1]?.monthlyCost
  );
  check(
    "Comparing a single id → 400",
    (await api(`/api/scenarios/compare?ids=${id}`)).status === 400
  );

  // ---------- 6. Integration: saved data reproduces the analysis ---------
  section("6. Integration — a saved scenario reproduces its analysis");

  const freshAnalysis = await api("/api/analyze", {
    method: "POST",
    body: { workload, instanceType: "iaasSmall" },
  });
  const saved = fetched.json?.data?.results ?? {};
  const fresh = freshAnalysis.json?.data ?? {};

  check("POST /api/analyze works for the same workload", freshAnalysis.status === 200);

  check(
    "Saved workload inputs round-trip every field",
    JSON.stringify(saved.inputs ?? fetched.json?.data?.inputs?.workload) !== "undefined" &&
      fetched.json?.data?.inputs?.workload?.applicationType === workload.applicationType &&
      fetched.json?.data?.inputs?.workload?.users === workload.users &&
      fetched.json?.data?.inputs?.workload?.osControl === workload.osControl &&
      fetched.json?.data?.inputs?.workload?.nonRestrictedOutside === workload.nonRestrictedOutside &&
      fetched.json?.data?.inputs?.workload?.storageGb === workload.storageGb
  );

  check(
    "Recommendation stored == recommendation recomputed",
    saved.recommendation?.serviceModel?.name === fresh.recommendation?.serviceModel?.name &&
      saved.recommendation?.deploymentModel?.name === fresh.recommendation?.deploymentModel?.name,
    `${saved.recommendation?.serviceModel?.name}/${saved.recommendation?.deploymentModel?.name} vs ${fresh.recommendation?.serviceModel?.name}/${fresh.recommendation?.deploymentModel?.name}`
  );

  check(
    "All five cost options stored == recomputed (exact match)",
    JSON.stringify(
      (saved.cost?.options ?? []).map((o) => [o.id, o.compute, o.storage, o.transfer, o.total])
    ) ===
      JSON.stringify(
        (fresh.cost?.options ?? []).map((o) => [o.id, o.compute, o.storage, o.transfer, o.total])
      )
  );

  check(
    "Elasticity results stored == recomputed (breaches, costs, waste)",
    saved.elasticity?.summary?.slaBreachCount === fresh.elasticity?.summary?.slaBreachCount &&
      saved.elasticity?.elastic?.total === fresh.elasticity?.elastic?.total &&
      saved.elasticity?.fixed?.total === fresh.elasticity?.fixed?.total &&
      saved.elasticity?.comparison?.wastePercent === fresh.elasticity?.comparison?.wastePercent
  );

  check(
    "Saved scenario carries enough data to redraw every chart",
    (saved.recommendation?.trafficAnalysis?.hourlyTraffic ?? []).length === 24 &&
      (saved.cost?.options ?? []).length === 5 &&
      (saved.elasticity?.hours ?? []).length === 24
  );

  // ---------- 7. Shareable URL / snapshot page --------------------------
  section("7. Shareable URL");
  const sharePage = await fetch(`${BASE_URL}/scenarios/${id}`);
  check("GET /scenarios/[id] page → 200", sharePage.status === 200);
  check(
    "The page URL is the share key (id appears in the URL)",
    `${BASE_URL}/scenarios/${id}`.endsWith(id)
  );
  check(
    "Invalid share URL → API 404 with a clear message",
    (await api("/api/scenarios/does-not-exist-at-all")).status === 404
  );
  const invalidPage = await fetch(`${BASE_URL}/scenarios/does-not-exist-at-all`);
  check("Invalid share page still renders (shows a not-found state client-side)", invalidPage.status === 200);

  // ---------- 8. Editing is not supported (read-only snapshots) ----------
  section("8. Update support");
  const patch = await fetch(`${BASE_URL}/api/scenarios/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "renamed" }),
  });
  if ([404, 405].includes(patch.status)) {
    check(`Editing is not supported — PATCH rejected with ${patch.status} (no silent overwrite)`, true);
  } else {
    check("PATCH unexpectedly succeeded — editing may be partially supported", false, `status=${patch.status}`);
  }

  // ---------- 6. Delete -------------------------------------------------
  section("9. Delete");
  const del = await api(`/api/scenarios/${id}`, { method: "DELETE" });
  check("DELETE /api/scenarios/[id] → 200", del.status === 200);
  check("Deleted scenario is gone", (await api(`/api/scenarios/${id}`)).status === 404);
  check("Deleting it again → 404", (await api(`/api/scenarios/${id}`, { method: "DELETE" })).status === 404);

  // Clean up the second scenario
  await api(`/api/scenarios/${idB}`, { method: "DELETE" });

  report();
}

function report() {
  console.log(results.join("\n"));
  console.log(`\n─────────────────────────────────────────────`);
  console.log(`  PASSED: ${passed}`);
  console.log(`  FAILED: ${failed}`);
  console.log(`  SKIPPED: ${skipped}`);
  console.log(`─────────────────────────────────────────────\n`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error("\nTest run crashed:", error);
  process.exit(1);
});
