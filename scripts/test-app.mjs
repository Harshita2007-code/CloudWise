// ============================================================================
// CloudWise — Application test suite (routes, workspace, rules, validation)
// ----------------------------------------------------------------------------
// Runs against a STARTED server:
//     npm run build && npm start      # terminal 1
//     npm test                        # terminal 2
//
// Covers:
//   • every page renders
//   • legacy routes redirect into the workspace (no broken links)
//   • the recommendation rules produce the documented answers
//   • validation rejects bad workloads
//   • no phase / competition wording is served to users
//   • the health endpoint still reports a real commit
// ============================================================================

const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:3000";

const COLLEGE_ERP = [
  2, 2, 2, 2, 2, 3, 5, 12, 35, 55, 62, 58, 48, 42, 50, 58, 54, 40, 25, 15, 9, 6, 4, 3,
];
const STEADY = Array(24).fill(62);

const baseWorkload = {
  workloadName: "Student Portal",
  applicationType: "College ERP / Student Portal",
  appDelivery: "own",
  users: 5000,
  avgRps: 25,
  peakRps: 62,
  hourlyTraffic: COLLEGE_ERP,
  storageGb: 200,
  dataTransferGb: 400,
  osControl: "no",
  campusRestriction: "no",
  nonRestrictedOutside: "yes",
};

// ---- harness ---------------------------------------------------------------
const results = [];
let passed = 0;
let failed = 0;

function check(name, condition, detail = "") {
  if (condition) {
    passed += 1;
    results.push(`  PASS  ${name}`);
  } else {
    failed += 1;
    results.push(`  FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

const section = (t) => results.push(`\n${t}`);

async function post(path, body) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { status: res.status, json };
}

async function get(path, { redirect = "follow" } = {}) {
  const res = await fetch(`${BASE_URL}${path}`, { redirect });
  const text = await res.text();
  return {
    status: res.status,
    text,
    location: res.headers.get("location"),
    url: res.url,
  };
}

async function main() {
  console.log(`\nCloudWise application test suite → ${BASE_URL}\n`);

  // ---------- 1. Pages ----------------------------------------------------
  section("1. Pages render");
  for (const page of ["/", "/dashboard", "/workspace", "/scenarios", "/how-it-works", "/about"]) {
    const res = await get(page);
    check(`GET ${page} → 200`, res.status === 200, `status=${res.status}`);
  }

  // ---------- 2. Legacy routes redirect (no broken links) -----------------
  section("2. Legacy routes redirect into the workspace");
  const redirects = [
    ["/workload", "/workspace#workload"],
    ["/recommendations", "/workspace#recommendation"],
    ["/cost-comparison", "/workspace#cost"],
    ["/elasticity", "/workspace#elasticity"],
    ["/how-we-decide", "/how-it-works"],
  ];
  for (const [from, to] of redirects) {
    // do not follow: we want to inspect the redirect target itself
    const res = await get(from, { redirect: "manual" });
    const location = res.location ?? "";
    check(
      `${from} → ${to}`,
      [301, 302, 307, 308].includes(res.status) && location.includes(to),
      `status=${res.status} location=${location}`
    );
    // and the followed URL must resolve to a real page
    const followed = await get(from);
    check(`${from} resolves to a live page (followed)`, followed.status === 200);
  }

  // ---------- 3. Workspace contains all four sections ---------------------
  section("3. Workspace hosts all four sections");
  const workspace = await get("/workspace");

  // Sections 2–4 are client-rendered after a calculation, so they are verified
  // in the shipped page bundle rather than in the initial HTML.
  const chunkUrls = [...new Set(workspace.text.match(/_next\/static\/[^"]+\.js/g) ?? [])];
  let pageBundle = workspace.text;
  for (const url of chunkUrls) {
    pageBundle += await get(`/${url}`).then((r) => r.text).catch(() => "");
  }

  for (const marker of [
    "Workload Configuration",
    "Cloud Recommendation",
    "Monthly Cost Comparison",
    "Elasticity Simulator",
  ]) {
    check(`Workspace ships the “${marker}” section`, pageBundle.includes(marker));
  }

  check(
    "Workspace section navigation links to all four sections",
    ["#workload", "#recommendation", "#cost", "#elasticity"].every((anchor) =>
      workspace.text.includes(anchor)
    )
  );
  check(
    "Workspace shows an empty state before the first calculation",
    workspace.text.includes("Your results will appear here")
  );
  check(
    "Workspace has a single workload form (one 24-hour grid, 24 inputs)",
    (workspace.text.match(/id="hour-\d+"/g) ?? []).length === 24
  );
  check(
    "Workspace exposes Calculate and Save Scenario actions",
    pageBundle.includes("Calculate") && workspace.text.includes("Save Scenario")
  );

  // ---------- 4. Recommendation rules -------------------------------------
  section("4. Recommendation rules (POST /api/analyze)");
  const rule = async (overrides) => {
    const res = await post("/api/analyze", { workload: { ...baseWorkload, ...overrides } });
    return res.json?.data;
  };

  const r1 = await rule({ osControl: "yes", campusRestriction: "no" });
  check("OS control = Yes → IaaS", r1?.recommendation?.serviceModel?.name === "IaaS");
  check("campus = No → Public Cloud", r1?.recommendation?.deploymentModel?.name === "Public Cloud");

  const r2 = await rule({});
  check("Own application, no OS control → PaaS", r2?.recommendation?.serviceModel?.name === "PaaS");

  const r3 = await rule({ appDelivery: "ready" });
  check("Ready-made application → SaaS", r3?.recommendation?.serviceModel?.name === "SaaS");

  const r4 = await rule({ campusRestriction: "yes", nonRestrictedOutside: "yes" });
  check("Campus = Yes + outside = Yes → Hybrid Cloud", r4?.recommendation?.deploymentModel?.name === "Hybrid Cloud");

  const r5 = await rule({ campusRestriction: "yes", nonRestrictedOutside: "no" });
  check("Campus = Yes + outside = No → Private Cloud", r5?.recommendation?.deploymentModel?.name === "Private Cloud");

  const r6 = await rule({ campusRestriction: "yes", nonRestrictedOutside: "unsure" });
  check("Campus = Yes + outside = Not sure (bursty) → Hybrid Cloud", r6?.recommendation?.deploymentModel?.name === "Hybrid Cloud");

  const r7 = await rule({
    avgRps: 62,
    peakRps: 62,
    hourlyTraffic: STEADY,
    campusRestriction: "yes",
    nonRestrictedOutside: "unsure",
  });
  check("Campus = Yes + outside = Not sure (steady) → Private Cloud", r7?.recommendation?.deploymentModel?.name === "Private Cloud");

  const all = [r1, r2, r3, r4, r5, r6, r7];
  check(
    "Community Cloud is never auto-recommended",
    all.every((d) => d?.recommendation?.deploymentModel?.name !== "Community Cloud")
  );

  // ---------- 5. Validation ------------------------------------------------
  section("5. Validation");
  const empty = await post("/api/analyze", { workload: {} });
  check("Empty workload → 400 with field errors", empty.status === 400 && Boolean(empty.json?.errors?.workloadName));

  const badUsers = await post("/api/analyze", { workload: { ...baseWorkload, users: 0 } });
  check("users = 0 → 400", badUsers.status === 400 && Boolean(badUsers.json?.errors?.users));

  const badCurve = await post("/api/analyze", {
    workload: { ...baseWorkload, hourlyTraffic: COLLEGE_ERP.slice(0, 23) },
  });
  check("23 hourly values → 400", badCurve.status === 400 && Boolean(badCurve.json?.errors?.hourlyTraffic));

  const negative = [...COLLEGE_ERP];
  negative[4] = -2;
  const negRes = await post("/api/analyze", { workload: { ...baseWorkload, hourlyTraffic: negative } });
  check("Negative hourly traffic → 400", negRes.status === 400);

  const tooManyHours = await post("/api/analyze", {
    workload: { ...baseWorkload, hourlyTraffic: [...COLLEGE_ERP, 1] },
  });
  check("25 hourly values → 400", tooManyHours.status === 400 && Boolean(tooManyHours.json?.errors?.hourlyTraffic));

  const nonNumeric = [...COLLEGE_ERP];
  nonNumeric[3] = "not-a-number";
  const invalidNumber = await post("/api/analyze", {
    workload: { ...baseWorkload, hourlyTraffic: nonNumeric },
  });
  check("Non-numeric hourly value → 400", invalidNumber.status === 400);

  const steady12 = Array(24).fill(12);
  const matchingTraffic = await post("/api/analyze", {
    workload: { ...baseWorkload, avgRps: 12, peakRps: 12, hourlyTraffic: steady12 },
  });
  const matchingWarnings = matchingTraffic.json?.data?.recommendation?.warnings ?? [];
  check(
    "Matching declared average and peak produce no consistency warnings",
    matchingTraffic.status === 200 && matchingWarnings.length === 0
  );
  check(
    "Results distinguish declared values from curve-calculated average and peak",
    matchingTraffic.json?.data?.cost?.workload?.declaredAverageTraffic === 12 &&
      matchingTraffic.json?.data?.cost?.workload?.declaredPeakTraffic === 12 &&
      matchingTraffic.json?.data?.cost?.workload?.calculatedAverageTraffic === 12 &&
      matchingTraffic.json?.data?.cost?.workload?.calculatedPeakTraffic === 12 &&
      matchingTraffic.json?.data?.elasticity?.summary?.averageTraffic === 12 &&
      matchingTraffic.json?.data?.elasticity?.summary?.peakTraffic === 12
  );

  const roundingCurve = Array(24).fill(95);
  roundingCurve[0] = 105;
  const roundingTraffic = await post("/api/analyze", {
    workload: {
      ...baseWorkload,
      avgRps: 95.4167,
      peakRps: 105.005,
      hourlyTraffic: roundingCurve,
    },
  });
  check(
    "Rounding differences within 0.01 req/s do not warn for average or peak",
    roundingTraffic.status === 200 &&
      roundingTraffic.json?.data?.recommendation?.warnings?.length === 0
  );

  const mismatchedAverage = await post("/api/analyze", {
    workload: { ...baseWorkload, avgRps: 10, peakRps: 12, hourlyTraffic: steady12 },
  });
  check(
    "Mismatched average warns with declared and calculated values without overwriting",
    mismatchedAverage.status === 200 &&
      mismatchedAverage.json?.data?.recommendation?.warnings?.some(
        (warning) => warning.includes("declared average is 10.00 req/s") &&
          warning.includes("curve averages 12.00 req/s")
      ) &&
      mismatchedAverage.json?.data?.inputs?.workload?.avgRps === 10
  );

  const mismatchedPeak = await post("/api/analyze", {
    workload: { ...baseWorkload, avgRps: 12, peakRps: 15, hourlyTraffic: steady12 },
  });
  check(
    "Mismatched peak warns with declared and calculated values without overwriting",
    mismatchedPeak.status === 200 &&
      mismatchedPeak.json?.data?.recommendation?.warnings?.some(
      (warning) => warning.includes("declared peak is 15.00 req/s") &&
        warning.includes("curve peaks at 12.00 req/s")
      ) &&
      mismatchedPeak.json?.data?.inputs?.workload?.peakRps === 15
  );

  const badType = await post("/api/analyze", { workload: baseWorkload, instanceType: "superVm" });
  check("Unknown instanceType → 400", badType.status === 400 && Boolean(badType.json?.errors?.instanceType));

  const badJson = await post("/api/analyze", "{not json");
  check("Malformed JSON → 400", badJson.status === 400);

  const wrongMethod = await get("/api/analyze");
  check("GET /api/analyze → 405", wrongMethod.status === 405);

  // ---------- 6. Consistency across the three sections --------------------
  section("6. One workload drives all three sections");
  const analysed = await post("/api/analyze", { workload: baseWorkload, instanceType: "iaasMedium" });
  const bundle = analysed.json?.data;
  check(
    "Single request returns recommendation + cost + elasticity",
    Boolean(bundle?.recommendation) && Boolean(bundle?.cost) && Boolean(bundle?.elasticity)
  );
  check(
    "Recommendation, cost and elasticity all describe the same workload",
    bundle?.recommendation?.workloadSummary?.users === 5000 &&
      bundle?.cost?.workload?.users === 5000 &&
      bundle?.elasticity?.hours?.length === 24 &&
      bundle?.elasticity?.hours?.every((h, i) => h.traffic === COLLEGE_ERP[i])
  );
  check(
    "Chosen machine type reaches the simulator",
    bundle?.elasticity?.instanceType?.key === "iaasMedium"
  );
  check(
    "Re-submitting identical inputs yields identical numbers (deterministic)",
    JSON.stringify(bundle?.cost?.options) ===
      JSON.stringify(
        (await post("/api/analyze", { workload: baseWorkload, instanceType: "iaasMedium" })).json?.data?.cost
          ?.options
      )
  );

  // ---------- 7. No development-stage wording ----------------------------
  section("7. No phase or competition wording in served pages");
  const banned = [
    /phase\s*\d/i,
    /hackathon/i,
    /\bABES\b/i,
    /problem\s*statement/i,
    /judg(e|ing)/i,
    /submission/i,
    /prototype/i,
    /coming in phase/i,
  ];
  for (const page of ["/", "/dashboard", "/workspace", "/scenarios", "/how-it-works", "/about"]) {
    const res = await get(page);
    const hits = banned.filter((rx) => rx.test(res.text));
    check(`No phase/competition wording on ${page}`, hits.length === 0, hits.map(String).join(", "));
  }

  // ---------- 8. Health + pricing model wording ---------------------------
  section("8. Health endpoint and pricing model labelling");
  const health = await get("/api/health");
  check("GET /api/health → 200", health.status === 200);
  check(
    "/api/health keeps its response shape (success, service, status, problem, commit)",
    ["success", "service", "status", "problem", "commit"].every((k) => health.text.includes(`"${k}"`))
  );
  check(
    "/dashboard labels the pricing model neutrally",
    (await get("/dashboard")).text.includes("CloudWise Reference Pricing Model")
  );

  // ---------- 9. Mandatory endpoints ---------------------------------------
  section("9. Mandatory endpoints (/health, /api/estimate) and API consistency");
  const bareHealth = await get("/health");
  check("GET /health → 200", bareHealth.status === 200, `status=${bareHealth.status}`);
  check(
    "GET /health returns the same payload as /api/health",
    bareHealth.text === health.text,
    `/health=${bareHealth.text} | /api/health=${health.text}`
  );

  const WORKLOAD = {
    workloadName: "Endpoint probe",
    applicationType: "College ERP / Student Portal",
    appDelivery: "own",
    users: 1000,
    avgRps: 100,
    peakRps: 100,
    storageGb: 100,
    dataTransferGb: 200,
    osControl: "no",
    campusRestriction: "no",
    nonRestrictedOutside: "yes",
    hourlyTraffic: Array(24).fill(100),
  };

  const estimateNested = await post("/api/estimate", { workload: WORKLOAD });
  check("POST /api/estimate accepts a nested workload → 200", estimateNested.status === 200, `status=${estimateNested.status}`);
  check(
    "POST /api/estimate returns the complete cost breakdown (5 options + cheapest + savings + params)",
    estimateNested.json?.data?.options?.length === 5 &&
      typeof estimateNested.json?.data?.cheapest?.total === "number" &&
      typeof estimateNested.json?.data?.savings?.absolute === "number" &&
      estimateNested.json?.data?.systemParams?.targetUtilization === 0.7
  );
  check(
    "Hand-checked: 100 rps / 1000 users / 100GB / 200GB → Reserved ₹4,656 cheapest",
    estimateNested.json?.data?.cheapest?.id === "iaasReserved" &&
      estimateNested.json?.data?.cheapest?.total === 4656,
    JSON.stringify(estimateNested.json?.data?.cheapest)
  );
  const estimateFlat = await post("/api/estimate", WORKLOAD);
  check(
    "POST /api/estimate accepts a flat workload and agrees with the nested form",
    estimateFlat.status === 200 &&
      JSON.stringify(estimateFlat.json?.data?.options?.map((o) => [o.id, o.total])) ===
        JSON.stringify(estimateNested.json?.data?.options?.map((o) => [o.id, o.total]))
  );
  check(
    "/api/cost-estimate is an identical alias of /api/estimate",
    (await post("/api/cost-estimate", WORKLOAD)).json?.data?.cheapest?.total ===
      estimateNested.json?.data?.cheapest?.total
  );
  check("GET /api/estimate → 405", (await get("/api/estimate")).status === 405);
  check(
    "POST /api/estimate with an invalid workload → 400",
    (await post("/api/estimate", { workload: { users: 0 } })).status === 400
  );

  const recNested = await post("/api/recommend", { workload: WORKLOAD });
  const recFlat = await post("/api/recommend", WORKLOAD);
  check(
    "Recommendation API accepts nested and flat bodies and agrees",
    recNested.status === 200 &&
      recFlat.status === 200 &&
      recNested.json?.data?.serviceModel?.name === recFlat.json?.data?.serviceModel?.name
  );
  const simNested = await post("/api/simulate", { workload: { hourlyTraffic: Array(24).fill(60) } });
  check(
    "Simulation API accepts a nested workload and returns 24 hours",
    simNested.status === 200 && simNested.json?.data?.hours?.length === 24
  );

  // ---------- summary -----------------------------------------------------
  console.log(results.join("\n"));
  console.log(`\n─────────────────────────────────────────────`);
  console.log(`  PASSED: ${passed}`);
  console.log(`  FAILED: ${failed}`);
  console.log(`─────────────────────────────────────────────\n`);

  process.exit(failed === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error("\nTest run crashed:", error);
  process.exit(1);
});
