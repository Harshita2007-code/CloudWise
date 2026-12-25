// ============================================================================
// CloudWise — Phase 2 test suite
// ----------------------------------------------------------------------------
// Runs against a STARTED server (production build recommended):
//     npm run build && npm start          # in one terminal
//     npm run test:phase2                 # in another
//
// Override the target with BASE_URL=http://localhost:3000
//
// Every assertion below hits the real API — nothing is mocked.
// ============================================================================

const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:3000";

// Sample 24-hour curve (College ERP template from trafficTemplates.js).
// peak = 62, used as the reference "peakRps" in the fixtures below.
const COLLEGE_ERP = [
  2, 2, 2, 2, 2, 3, 5, 12, 35, 55, 62, 58, 48, 42, 50, 58, 54, 40, 25, 15, 9, 6, 4, 3,
];

// A deliberately steady curve (peak 62, average 62) for the D4 heuristic.
const STEADY = Array(24).fill(62);

const baseWorkload = {
  workloadName: "ABES Student Portal",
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

// ---- tiny assertion harness ------------------------------------------------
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

async function get(url) {
  const res = await fetch(`${BASE_URL}${url}`);
  const text = await res.text();
  return { status: res.status, text };
}

function section(title) {
  results.push(`\n${title}`);
}

// ---- main -----------------------------------------------------------------
async function main() {
  console.log(`\nCloudWise Phase 2 test suite → ${BASE_URL}\n`);

  // ---------- 1. The six required rule cases ------------------------------
  section("1. Recommendation rule cases (POST /api/recommend)");

  const r1 = await post("/api/recommend", {
    ...baseWorkload,
    osControl: "yes",
    campusRestriction: "no",
  });
  check(
    "Rule S1 · OS control = Yes → IaaS",
    r1.status === 200 && r1.json?.data?.serviceModel?.name === "IaaS",
    `status=${r1.status} model=${r1.json?.data?.serviceModel?.name}`
  );
  check(
    "Rule D1 · campus = No → Public Cloud (case 1)",
    r1.json?.data?.deploymentModel?.name === "Public Cloud",
    `got ${r1.json?.data?.deploymentModel?.name}`
  );

  const r2 = await post("/api/recommend", { ...baseWorkload });
  check(
    "Rule S3 · no OS control + own application → PaaS",
    r2.status === 200 && r2.json?.data?.serviceModel?.name === "PaaS",
    `status=${r2.status} model=${r2.json?.data?.serviceModel?.name}`
  );

  const r3 = await post("/api/recommend", { ...baseWorkload, appDelivery: "ready" });
  check(
    "Rule S2 · ready-made application → SaaS",
    r3.status === 200 && r3.json?.data?.serviceModel?.name === "SaaS",
    `status=${r3.status} model=${r3.json?.data?.serviceModel?.name}`
  );

  const r4 = await post("/api/recommend", {
    ...baseWorkload,
    campusRestriction: "yes",
    nonRestrictedOutside: "yes",
  });
  check(
    "Rule D2 · campus = Yes + outside = Yes → Hybrid Cloud",
    r4.status === 200 && r4.json?.data?.deploymentModel?.name === "Hybrid Cloud",
    `got ${r4.json?.data?.deploymentModel?.name}`
  );

  const r5 = await post("/api/recommend", {
    ...baseWorkload,
    campusRestriction: "yes",
    nonRestrictedOutside: "no",
  });
  check(
    "Rule D3 · campus = Yes + outside = No → Private Cloud",
    r5.status === 200 && r5.json?.data?.deploymentModel?.name === "Private Cloud",
    `got ${r5.json?.data?.deploymentModel?.name}`
  );

  const r6 = await post("/api/recommend", {
    ...baseWorkload,
    campusRestriction: "no",
    nonRestrictedOutside: "no",
  });
  check(
    "Rule D1 · campus = No beats the outside answer → Public Cloud",
    r6.status === 200 && r6.json?.data?.deploymentModel?.name === "Public Cloud",
    `got ${r6.json?.data?.deploymentModel?.name}`
  );

  // ---------- 2. Determinism + notes --------------------------------------
  section("2. Determinism and honesty guarantees");

  const again = await post("/api/recommend", { ...baseWorkload });
  check(
    "Same input twice → identical service and deployment model",
    JSON.stringify(r2.json?.data?.serviceModel?.name) ===
      JSON.stringify(again.json?.data?.serviceModel?.name) &&
      JSON.stringify(r2.json?.data?.deploymentModel?.name) ===
        JSON.stringify(again.json?.data?.deploymentModel?.name)
  );

  const allResponses = [r1, r2, r3, r4, r5, r6, again];
  check(
    "Community Cloud is never auto-recommended",
    allResponses.every(
      (r) =>
        r.json?.data?.deploymentModel?.name !== "Community Cloud" &&
        typeof r.json?.data?.communityNote === "string" &&
        r.json.data.communityNote.length > 20
    )
  );

  check(
    "Every result carries why / advantages / limitations / alternative / ruleApplied",
    allResponses.every((r) => {
      const s = r.json?.data?.serviceModel;
      return (
        Array.isArray(s?.why) &&
        s.why.length > 0 &&
        Array.isArray(s?.advantages) &&
        Array.isArray(s?.limitations) &&
        Boolean(s?.ruleApplied) &&
        Boolean(s?.alternative?.name)
      );
    })
  );

  check(
    "Traffic analysis returns average / peak / lowest / peak hour",
    r2.json?.data?.trafficAnalysis?.peak === 62 &&
      r2.json?.data?.trafficAnalysis?.peakHour === "10:00" &&
      typeof r2.json?.data?.trafficAnalysis?.average === "number" &&
      typeof r2.json?.data?.trafficAnalysis?.lowest === "number",
    JSON.stringify(r2.json?.data?.trafficAnalysis ?? {}).slice(0, 120)
  );

  // ---------- 3. Rule D4 heuristic ---------------------------------------
  section("3. Rule D4 — campus = Yes + outside = Not sure (traffic heuristic)");

  const bursty = await post("/api/recommend", {
    ...baseWorkload,
    campusRestriction: "yes",
    nonRestrictedOutside: "unsure",
  });
  check(
    "Bursty curve (peak 62 vs avg ~27) → Hybrid Cloud",
    bursty.status === 200 && bursty.json?.data?.deploymentModel?.name === "Hybrid Cloud",
    `got ${bursty.json?.data?.deploymentModel?.name}`
  );
  check(
    "Heuristic decision is accompanied by a documented assumption",
    (bursty.json?.data?.assumptions ?? []).some((a) => a.includes("Not sure"))
  );

  const steady = await post("/api/recommend", {
    ...baseWorkload,
    avgRps: 62,
    peakRps: 62,
    hourlyTraffic: STEADY,
    campusRestriction: "yes",
    nonRestrictedOutside: "unsure",
  });
  check(
    "Steady curve (peak 62 vs avg 62) → Private Cloud",
    steady.status === 200 && steady.json?.data?.deploymentModel?.name === "Private Cloud",
    `got ${steady.json?.data?.deploymentModel?.name}`
  );

  // ---------- 4. Validation ----------------------------------------------
  section("4. Validation (invalid input must never be accepted)");

  const empty = await post("/api/recommend", {});
  check(
    "Empty form → 400 with field errors",
    empty.status === 400 &&
      Boolean(empty.json?.errors?.workloadName) &&
      Boolean(empty.json?.errors?.users) &&
      Boolean(empty.json?.errors?.hourlyTraffic),
    `status=${empty.status}`
  );

  const badUsers = await post("/api/recommend", { ...baseWorkload, users: 0 });
  check(
    "users = 0 → 400 (must be a positive whole number)",
    badUsers.status === 400 && Boolean(badUsers.json?.errors?.users),
    `status=${badUsers.status}`
  );

  const decimalUsers = await post("/api/recommend", { ...baseWorkload, users: 12.5 });
  check(
    "users = 12.5 → 400 (whole numbers only)",
    decimalUsers.status === 400 && Boolean(decimalUsers.json?.errors?.users)
  );

  const negative = [...COLLEGE_ERP];
  negative[5] = -3;
  const negRes = await post("/api/recommend", { ...baseWorkload, hourlyTraffic: negative });
  check(
    "Negative hourly traffic → 400",
    negRes.status === 400 && Boolean(negRes.json?.errors?.hourlyTraffic),
    `status=${negRes.status}`
  );

  const missing = COLLEGE_ERP.slice(0, 23);
  const missingRes = await post("/api/recommend", { ...baseWorkload, hourlyTraffic: missing });
  check(
    "23 hourly values → 400 (exactly 24 required)",
    missingRes.status === 400 && Boolean(missingRes.json?.errors?.hourlyTraffic),
    `status=${missingRes.status}`
  );

  const extra = [...COLLEGE_ERP, 5];
  const extraRes = await post("/api/recommend", { ...baseWorkload, hourlyTraffic: extra });
  check(
    "25 hourly values → 400",
    extraRes.status === 400 && Boolean(extraRes.json?.errors?.hourlyTraffic)
  );

  const avgOverPeak = await post("/api/recommend", {
    ...baseWorkload,
    avgRps: 90,
    peakRps: 62,
  });
  check(
    "average RPS greater than peak RPS → 400",
    avgOverPeak.status === 400 && Boolean(avgOverPeak.json?.errors?.avgRps),
    `status=${avgOverPeak.status}`
  );

  const negativeStorage = await post("/api/recommend", { ...baseWorkload, storageGb: -10 });
  check(
    "Negative storage → 400",
    negativeStorage.status === 400 && Boolean(negativeStorage.json?.errors?.storageGb)
  );

  // Stated peak (10 req/s) is far below the curve maximum (62 req/s):
  // this is a WARNING, not a blocker, so the request must still succeed.
  const peakMismatch = await post("/api/recommend", {
    ...baseWorkload,
    avgRps: 5,
    peakRps: 10,
  });
  check(
    "Peak lower than the curve maximum → 200 with a warning (non-blocking)",
    peakMismatch.status === 200 &&
      (peakMismatch.json?.data?.warnings ?? []).length > 0 &&
      peakMismatch.json?.data?.trafficAnalysis?.peak === 62,
    `status=${peakMismatch.status} warnings=${JSON.stringify(peakMismatch.json?.data?.warnings ?? [])}`
  );

  const badJson = await post("/api/recommend", "{ not json ");
  check("Malformed JSON body → 400", badJson.status === 400, `status=${badJson.status}`);

  const wrongMethod = await get("/api/recommend");
  check("GET /api/recommend → 405 Method Not Allowed", wrongMethod.status === 405);

  // ---------- 5. Pages + Phase 1 regression ------------------------------
  section("5. Pages render and Phase 1 still works");

  for (const page of [
    "/",
    "/dashboard",
    "/workload",
    "/recommendations",
    "/how-we-decide",
    "/api/health",
  ]) {
    const res = await get(page);
    check(`GET ${page} → 200`, res.status === 200, `status=${res.status}`);
  }

  const health = await get("/api/health");
  check(
    "/api/health still reports a real commit hash",
    health.status === 200 && /"commit"\s*:\s*"[^"]+"/.test(health.text)
  );

  const howPage = await get("/how-we-decide");
  check(
    "How We Decide page documents IaaS, PaaS, SaaS and all four deployment models",
    ["IaaS", "PaaS", "SaaS", "Public Cloud", "Private Cloud", "Hybrid Cloud", "Community Cloud", "Decision table"].every(
      (term) => howPage.text.includes(term)
    )
  );

  // ---------- summary ----------------------------------------------------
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
