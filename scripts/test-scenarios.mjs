// ============================================================================
// CloudWise — Saved-scenario test suite (database CRUD)
// ----------------------------------------------------------------------------
// Requires a running server AND a configured Neon database:
//     DATABASE_URL=... npm run db:migrate   # create the table once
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
    skip("Full CRUD round-trip", "set DATABASE_URL and run `npm run db:migrate` first");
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
  const shareId = created.json?.data?.shareId;
  check(
    "Response contains a unique share id (different from the internal id)",
    typeof shareId === "string" && shareId.length >= 8 && shareId !== id,
    `shareId=${shareId}`
  );
  check("Server stored the recommended models", Boolean(created.json?.data?.serviceModel) && Boolean(created.json?.data?.deploymentModel));
  check("Server recomputed and stored the results", Boolean(created.json?.data?.results?.cost?.options?.length));

  const invalid = await api("/api/scenarios", { method: "POST", body: { name: "", workload } });
  check("Empty name → 400", invalid.status === 400 && Boolean(invalid.json?.error));

  const invalidNameType = await api("/api/scenarios", {
    method: "POST",
    body: { name: 123, workload },
  });
  check(
    "Non-string scenario name → 400 with a field error",
    invalidNameType.status === 400 && Boolean(invalidNameType.json?.errors?.name)
  );

  const invalidWorkload = await api("/api/scenarios", {
    method: "POST",
    body: { name: "Bad workload", workload: { ...workload, hourlyTraffic: [1, 2, 3] } },
  });
  check("Invalid workload → 400", invalidWorkload.status === 400);

  // ---------- 4. Read ---------------------------------------------------
  section("4. Read back the snapshot");
  const fetched = await api(`/api/scenarios/${id}`);
  check("GET /api/scenarios/[id] → 200", fetched.status === 200);
  const listedAfterCreate = await api("/api/scenarios");
  check(
    "Newly inserted scenario appears in the refreshed scenarios list",
    listedAfterCreate.json?.data?.scenarios?.some((scenario) => scenario.id === id)
  );
  const singularDetailPage = await fetch(`${BASE_URL}/scenario/${id}`, { redirect: "follow" });
  check(
    "Generated scenario ID opens the singular /scenario/[id] URL",
    singularDetailPage.status === 200 &&
      singularDetailPage.url.endsWith(`/scenario/${id}`)
  );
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
  check(
    "List summaries carry the share id (so links can be built without a second query)",
    (list2.json?.data?.scenarios ?? []).every((row) => typeof row.shareId === "string")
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

  // ---------- 6b. SQL injection + data integrity ------------------------
  section("6b. Parameterised SQL — injection attempts are just data");

  const nastyName = "Robert'); DROP TABLE scenarios;--";
  const nastyDescription = `Line1'); UPDATE scenarios SET name='hacked';--`;
  const injected = await api("/api/scenarios", {
    method: "POST",
    body: { name: nastyName, description: nastyDescription, workload },
  });
  check(
    "A SQL-looking name is stored verbatim, not executed",
    injected.status === 201 && injected.json?.data?.name === nastyName,
    `status=${injected.status} name=${injected.json?.data?.name}`
  );
  const afterInjection = await api("/api/scenarios");
  check(
    "The table still exists after the injection attempt (no rows lost)",
    afterInjection.status === 200 &&
      (afterInjection.json?.data?.scenarios ?? []).some((row) => row.id === injected.json?.data?.id)
  );
  const injectedRow = await api(`/api/scenarios/${injected.json?.data?.id}`);
  check(
    "The injected description is stored as text, not applied",
    injectedRow.json?.data?.description === nastyDescription
  );
  const shareWithQuote = await api(
    `/api/scenarios/share/${shareId}%27%20OR%201%3D1--`
  );
  check(
    "A crafted share-id lookup neither matches rows nor errors",
    shareWithQuote.status === 404,
    `status=${shareWithQuote.status}`
  );
  await api(`/api/scenarios/${injected.json?.data?.id}`, { method: "DELETE" });

  // Unicode and long text survive the jsonb round-trip.
  const unicodeWorkload = { ...workload, workloadName: "परीक्षा पोर्टल — 試験 🎓" };
  const unicode = await api("/api/scenarios", {
    method: "POST",
    body: { name: "Unicode scenario ✅", workload: unicodeWorkload },
  });
  const unicodeBack = await api(`/api/scenarios/${unicode.json?.data?.id}`);
  check(
    "Unicode workload names survive the jsonb round-trip",
    unicodeBack.json?.data?.inputs?.workload?.workloadName === unicodeWorkload.workloadName,
    JSON.stringify(unicodeBack.json?.data?.inputs?.workload?.workloadName)
  );
  await api(`/api/scenarios/${unicode.json?.data?.id}`, { method: "DELETE" });

  check(
    "Stored inputs include the simulator settings actually used (so Restore reproduces them)",
    typeof fetched.json?.data?.inputs?.targetUtilization === "number" &&
      typeof fetched.json?.data?.inputs?.minInstances === "number" &&
      typeof fetched.json?.data?.inputs?.scaleUpDelayHours === "number" &&
      typeof fetched.json?.data?.inputs?.instanceType === "string",
    JSON.stringify({
      targetUtilization: fetched.json?.data?.inputs?.targetUtilization,
      minInstances: fetched.json?.data?.inputs?.minInstances,
      scaleUpDelayHours: fetched.json?.data?.inputs?.scaleUpDelayHours,
      instanceType: fetched.json?.data?.inputs?.instanceType,
    })
  );

  // ---------- 7. Shareable identifier -----------------------------------
  section("7. Shareable identifier and share URLs");
  const byShare = await api(`/api/scenarios/share/${shareId}`);
  check("GET /api/scenarios/share/[shareId] → 200", byShare.status === 200, `status=${byShare.status}`);
  check(
    "Share lookup returns the same scenario as the id lookup",
    byShare.json?.data?.id === id && byShare.json?.data?.results?.cost?.cheapest?.total === saved.cost?.cheapest?.total
  );
  check(
    "Unknown share id → 404",
    (await api("/api/scenarios/share/00000000000000000000000000000000")).status === 404
  );
  check(
    "Malformed share id → 404 (never a 500)",
    (await api("/api/scenarios/share/not a token")).status === 404
  );
  const sharePage = await fetch(`${BASE_URL}/scenarios/s/${shareId}`);
  check("GET /scenarios/s/[shareId] page → 200", sharePage.status === 200);
  const detailPage = await fetch(`${BASE_URL}/scenarios/${id}`);
  check("GET /scenarios/[id] page → 200", detailPage.status === 200);
  const invalidSharePage = await fetch(`${BASE_URL}/scenarios/s/nope-not-a-token`);
  check(
    "Invalid share page still renders (not-found state handled client-side)",
    invalidSharePage.status === 200
  );

  // ---------- 8. Update --------------------------------------------------
  section("8. Update (PATCH)");
  const beforeUpdate = fetched.json.data;
  const patch = await api(`/api/scenarios/${id}`, {
    method: "PATCH",
    body: { name: "Renamed by the test suite" },
  });
  check("PATCH /api/scenarios/[id] → 200", patch.status === 200, `status=${patch.status}`);
  check("Name was actually updated", patch.json?.data?.name === "Renamed by the test suite");
  check("Internal id and share id survive an update", patch.json?.data?.id === id && patch.json?.data?.shareId === shareId);
  check(
    "updated_at moves forward while created_at is untouched",
    new Date(patch.json?.data?.updatedAt).getTime() > new Date(beforeUpdate.updatedAt).getTime() &&
      new Date(patch.json?.data?.createdAt).getTime() === new Date(beforeUpdate.createdAt).getTime()
  );
  check(
    "Re-reading returns the updated name (no fake optimistic state)",
    (await api(`/api/scenarios/${id}`)).json?.data?.name === "Renamed by the test suite"
  );

  // Updating the workload recomputes the analysis server-side.
  const biggerWorkload = { ...workload, users: 9000, peakRps: 120, storageGb: 500 };
  const patchWorkload = await api(`/api/scenarios/${id}`, {
    method: "PATCH",
    body: { workload: biggerWorkload },
  });
  const recomputed = await api("/api/analyze", {
    method: "POST",
    body: { workload: biggerWorkload, instanceType: "iaasSmall" },
  });
  check("PATCH with a new workload → 200", patchWorkload.status === 200);
  check(
    "Workload update re-ran the analysis (monthly cost changed)",
    patchWorkload.json?.data?.monthlyCost !== beforeUpdate.monthlyCost,
    `${beforeUpdate.monthlyCost} → ${patchWorkload.json?.data?.monthlyCost}`
  );
  check(
    "Recomputed snapshot equals a fresh /api/analyze of the same workload",
    patchWorkload.json?.data?.results?.cost?.cheapest?.total ===
      recomputed.json?.data?.cost?.cheapest?.total &&
      patchWorkload.json?.data?.results?.elasticity?.elastic?.total ===
        recomputed.json?.data?.elasticity?.elastic?.total
  );
  check(
    "PUT behaves like PATCH",
    (await api(`/api/scenarios/${id}`, { method: "PUT", body: { description: "via PUT" } })).status === 200
  );
  check(
    "PATCH with an empty body → 400",
    (await api(`/api/scenarios/${id}`, { method: "PATCH", body: {} })).status === 400
  );
  check(
    "PATCH with a blank name → 400",
    (await api(`/api/scenarios/${id}`, { method: "PATCH", body: { name: "   " } })).status === 400
  );
  check(
    "PATCH on a scenario that does not exist → 404",
    (await api("/api/scenarios/00000000-0000-4000-8000-000000000000", {
      method: "PATCH",
      body: { name: "ghost" },
    })).status === 404
  );
  check(
    "PATCH on a malformed id → 404 (never a 500)",
    (await api("/api/scenarios/not-a-uuid", { method: "PATCH", body: { name: "ghost" } })).status === 404
  );

  // ---------- 6. Delete -------------------------------------------------
  section("9. Delete");
  const del = await api(`/api/scenarios/${id}`, { method: "DELETE" });
  check("DELETE /api/scenarios/[id] → 200", del.status === 200);
  check("Deleted scenario is gone", (await api(`/api/scenarios/${id}`)).status === 404);
  check(
    "Its share link stops working too",
    (await api(`/api/scenarios/share/${shareId}`)).status === 404
  );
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
