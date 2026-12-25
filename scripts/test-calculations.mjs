// ============================================================================
// CloudWise — Calculation test suite (cost comparison + elasticity simulator)
// ----------------------------------------------------------------------------
// Run against a STARTED server:
//     npm run build && npm start
//     npm run test:calc
//
// Every expected number below was calculated BY HAND from the reference
// pricing model. The comments show the arithmetic so the values can be defended in a
// viva. Nothing here is a copy of the code output.
// ============================================================================

const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:3000";

// ---- fixtures --------------------------------------------------------------
const erg = (peak) => Array(24).fill(peak);

const CONSTANT_100 = erg(100); // steady 100 req/s
const SPIKE_300 = [...erg(0).slice(0, 10), 300, ...erg(0).slice(11)]; // 300 req/s at 10:00 only
const ZERO = erg(0);
const CONSTANT_60 = erg(60);
const SPARK_500 = [...erg(0).slice(0, 10), 500, ...erg(0).slice(11)]; // 500 req/s at 10:00 only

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

const near = (a, b, tolerance = 0.01) => Math.abs(a - b) <= tolerance;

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

const section = (t) => results.push(`\n${t}`);
const optionOf = (data, id) => data?.options?.find((o) => o.id === id);

async function main() {
  console.log(`\nCloudWise calculation test suite → ${BASE_URL}\n`);

  // =========================================================================
  section("1. HAND-VERIFIED COST CASE A — steady 100 req/s, 1000 users");
  //  VM choice: peak 100 req/s. Small usable = 100×0.70 = 70 < 100, so the
  //  next size Medium is chosen (250×0.70 = 140 usable).
  //  On-demand compute: ceil(100/140)=1 instance × ₹8 × 24 h = ₹192/day
  //                     ₹192 × 30 days = ₹5,760/month
  //  Reserved:          1 instance × ₹8 × 40% off = ₹4.80/h × 720 h = ₹3,456
  //  PaaS:              ceil(100/105)=1 × ₹6 × 24 = ₹144/day → ₹4,320
  //  SaaS:              1000 users × ₹150 = ₹1,50,000
  //  On-premise:        2,40,000/36 + 3,000 = ₹9,666.67
  //  Storage 100 GB × ₹2 = ₹200 · Transfer 200 GB × ₹5 = ₹1,000
  // =========================================================================
  const caseA = {
    workloadName: "Case A steady 100 rps",
    users: 1000,
    storageGb: 100,
    dataTransferGb: 200,
    hourlyTraffic: CONSTANT_100,
  };
  const a = await post("/api/cost-estimate", caseA);
  const aOn = optionOf(a.json?.data, "iaasOnDemand");
  const aRes = optionOf(a.json?.data, "iaasReserved");
  const aPaas = optionOf(a.json?.data, "paas");
  const aSaas = optionOf(a.json?.data, "saas");
  const aPrem = optionOf(a.json?.data, "onPremise");

  check("POST /api/cost-estimate → 200", a.status === 200, `status=${a.status}`);
  check(
    "VM size auto-selected = IaaS VM Medium (100 req/s > 70 usable on Small)",
    a.json?.data?.workload?.vmSelected === "IaaS VM Medium",
    `got ${a.json?.data?.workload?.vmSelected}`
  );
  check("On-demand IaaS compute = ₹5,760.00", near(aOn?.compute, 5760), `got ${aOn?.compute}`);
  check("Reserved IaaS compute = ₹3,456.00 (40% discount)", near(aRes?.compute, 3456), `got ${aRes?.compute}`);
  check("PaaS compute = ₹4,320.00", near(aPaas?.compute, 4320), `got ${aPaas?.compute}`);
  check(
    "PaaS uses 70% target utilization (105 usable req/s from 150 raw)",
    aPaas?.details?.targetUtilization === 0.7 &&
      aPaas?.details?.usableCapacityReqPerSec === 105
  );
  check("SaaS compute = ₹1,50,000.00 (1000 × ₹150)", near(aSaas?.compute, 150000), `got ${aSaas?.compute}`);
  check("On-premise compute = ₹9,666.67 (amortized + upkeep)", near(aPrem?.compute, 9666.67), `got ${aPrem?.compute}`);
  check(
    "Storage = ₹200.00 and transfer = ₹1,000.00 on every option",
    a.json?.data?.options?.every((o) => near(o.storage, 200) && near(o.transfer, 1000))
  );
  check(
    "Totals: on-demand ₹6,960 · reserved ₹4,656 · PaaS ₹5,520 · on-prem ₹10,866.67",
    near(aOn?.total, 6960) && near(aRes?.total, 4656) && near(aPaas?.total, 5520) && near(aPrem?.total, 10866.67),
    `on=${aOn?.total} res=${aRes?.total} paas=${aPaas?.total} prem=${aPrem?.total}`
  );
  check(
    "Cheapest option = Reserved IaaS ₹4,656",
    a.json?.data?.cheapest?.id === "iaasReserved" && near(a.json?.data?.cheapest?.total, 4656),
    JSON.stringify(a.json?.data?.cheapest)
  );
  check(
    "Most expensive = SaaS and savings are reported",
    a.json?.data?.mostExpensive?.id === "saas" &&
      near(a.json?.data?.savings?.absolute, 150000 + 1200 - 4656),
    JSON.stringify(a.json?.data?.savings)
  );

  // =========================================================================
  section("2. HAND-VERIFIED COST CASE B — single 300 req/s spike, 100 users");
  //  VM choice: 300 > 140 → Large (usable 400×0.70 = 280).
  //  On-demand: 23 hours × 1 instance + 1 hour × ceil(300/280)=2 → 25 instance
  //             hours × ₹16 = ₹400/day → ₹12,000/month
  //  Reserved:  2 × ₹9.60 × 720 = ₹13,824
  //  PaaS:      23 × 1 + ceil(300/105)=3 → 26 × ₹6 = ₹156/day → ₹4,680
  // =========================================================================
  const b = await post("/api/cost-estimate", {
    workloadName: "Case B spike",
    users: 100,
    storageGb: 0,
    dataTransferGb: 0,
    hourlyTraffic: SPIKE_300,
  });
  const bOn = optionOf(b.json?.data, "iaasOnDemand");
  const bRes = optionOf(b.json?.data, "iaasReserved");
  const bPaas = optionOf(b.json?.data, "paas");

  check(
    "VM size = IaaS VM Large for a 300 req/s peak",
    b.json?.data?.workload?.vmSelected === "IaaS VM Large",
    `got ${b.json?.data?.workload?.vmSelected}`
  );
  check("On-demand compute = ₹12,000.00", near(bOn?.compute, 12000), `got ${bOn?.compute}`);
  check("Reserved compute = ₹13,824.00 (2 reserved × 720 h)", near(bRes?.compute, 13824), `got ${bRes?.compute}`);
  check("PaaS compute = ₹4,680.00", near(bPaas?.compute, 4680), `got ${bPaas?.compute}`);
  check(
    "Zero storage and zero transfer produce ₹0.00 (not a hidden fee)",
    b.json?.data?.options?.every((o) => o.storage === 0 && o.transfer === 0)
  );
  check("Cheapest = PaaS ₹4,680 for this spiky workload", b.json?.data?.cheapest?.id === "paas");

  // =========================================================================
  section("3. Hand-verified on-premise amortization + high user count");
  //  On-premise = 2,40,000 / 36 = 6,666.666… + 3,000 = 9,666.666… → ₹9,666.67
  //  High users: 50,000 × ₹150 = ₹75,00,000 for SaaS
  // =========================================================================
  const c = await post("/api/cost-estimate", {
    users: 50000,
    storageGb: 50,
    dataTransferGb: 10,
    hourlyTraffic: ZERO,
  });
  const cPrem = optionOf(c.json?.data, "onPremise");
  const cSaas = optionOf(c.json?.data, "saas");
  check("On-premise amortization = ₹9,666.67 exactly", near(cPrem?.compute, 9666.67), `got ${cPrem?.compute}`);
  check("High user count: SaaS compute = ₹75,00,000", near(cSaas?.compute, 7500000), `got ${cSaas?.compute}`);
  check(
    "Zero-traffic curve → Small VM, 1 instance: 24 h × ₹4 = ₹96/day → ₹2,880/month",
    near(optionOf(c.json?.data, "iaasOnDemand")?.compute, 2880),
    `got ${optionOf(c.json?.data, "iaasOnDemand")?.compute}`
  );

  // =========================================================================
  section("4. Cost API validation");
  // =========================================================================
  const badCurve = await post("/api/cost-estimate", { users: 10, storageGb: 1, dataTransferGb: 1, hourlyTraffic: [1, 2, 3] });
  check("Curve with 3 values → 400", badCurve.status === 400 && Boolean(badCurve.json?.errors?.hourlyTraffic));
  const longCurve = await post("/api/cost-estimate", {
    users: 10, storageGb: 1, dataTransferGb: 1, hourlyTraffic: Array(25).fill(1),
  });
  check("Curve with 25 values → 400", longCurve.status === 400 && Boolean(longCurve.json?.errors?.hourlyTraffic));
  const negativeCurve = Array(24).fill(1);
  negativeCurve[6] = -1;
  const badNegativeCurve = await post("/api/cost-estimate", {
    users: 10, storageGb: 1, dataTransferGb: 1, hourlyTraffic: negativeCurve,
  });
  check("Negative hourly traffic → 400", badNegativeCurve.status === 400 && Boolean(badNegativeCurve.json?.errors?.hourlyTraffic));
  const negStorage = await post("/api/cost-estimate", { users: 10, storageGb: -5, dataTransferGb: 1, hourlyTraffic: CONSTANT_60 });
  check("Negative storage → 400", negStorage.status === 400 && Boolean(negStorage.json?.errors?.storageGb));
  const badUsers = await post("/api/cost-estimate", { users: 0, storageGb: 1, dataTransferGb: 1, hourlyTraffic: CONSTANT_60 });
  check("users = 0 → 400", badUsers.status === 400 && Boolean(badUsers.json?.errors?.users));
  const costGet = await get("/api/cost-estimate");
  check("GET /api/cost-estimate → 405", costGet.status === 405);

  // =========================================================================
  section("5. HAND-VERIFIED ELASTICITY — sudden spike (IaaS Small ₹4, 100 rps)");
  //  required(1 h) = ceil(500 / (100 × 0.70)) = ceil(7.14) = 8 instances
  //  00:00–09:00 → 1 instance × ₹4 × 10 h = ₹40
  //  10:00 spike → still 1 instance (scale-up not yet available) → breach,
  //                shortfall 500 − 70 = 430 req/s, 7 instances scheduled
  //  11:00 → 8 instances (7 arrived) but traffic 0 → ₹32, then scale down
  //  12:00–23:00 → 1 instance × 12 h = ₹48
  //  Elastic total = 40 + 4 + 32 + 48 = ₹124
  //  Fixed  = 8 instances × ₹4 × 24 h = ₹768 → saved ₹644 (83.85%)
  // =========================================================================
  const e = await post("/api/simulate", {
    hourlyTraffic: SPARK_500,
    instanceType: "iaasSmall",
  });
  const eh = e.json?.data?.hours ?? [];
  const spikeHour = eh[10];
  check("POST /api/simulate → 200", e.status === 200, `status=${e.status}`);
  check("24 hourly rows returned", eh.length === 24, `got ${eh.length}`);
  check("Required instances at spike = 8 (ceil 500/70)", spikeHour?.required === 8, `got ${spikeHour?.required}`);
  check("Only 1 instance active at the spike hour (delay!)", spikeHour?.active === 1, `got ${spikeHour?.active}`);
  check("Spike hour flagged as SLA breach", spikeHour?.breach === true);
  check("Shortfall = 430 req/s", near(spikeHour?.shortfall, 430), `got ${spikeHour?.shortfall}`);
  check("7 instances scheduled for the next hour", spikeHour?.scheduledAdd === 7);
  check("Spike hour cost = ₹4.00", near(spikeHour?.hourlyCost, 4), `got ${spikeHour?.hourlyCost}`);
  check("Next hour: 8 instances active (they arrived)", eh[11]?.active === 8, `got ${eh[11]?.active}`);
  check("Next hour cost = ₹32.00", near(eh[11]?.hourlyCost, 32), `got ${eh[11]?.hourlyCost}`);
  check("Exactly 1 breach hour", e.json?.data?.sla?.breachCount === 1, `got ${e.json?.data?.sla?.breachCount}`);
  check("Elastic 24-h total = ₹124.00", near(e.json?.data?.elastic?.total, 124), `got ${e.json?.data?.elastic?.total}`);
  check("Fixed 24-h total = ₹768.00 (8 instances all day)", near(e.json?.data?.fixed?.total, 768), `got ${e.json?.data?.fixed?.total}`);
  check("Savings = ₹644.00 (83.85%)", near(e.json?.data?.comparison?.savingsAbsolute, 644) && near(e.json?.data?.comparison?.savingsPercent, 83.85),
    JSON.stringify(e.json?.data?.comparison));
  check(
    // fixed = 8 × 24 = 192 instance-hours; required = 23×1 + 8 = 31
    // waste = (192 − 31) / 192 = 83.85%
    "Waste = 83.85% of fixed instance-hours never needed ((192−31)/192)",
    near(e.json?.data?.comparison?.wastePercent, 83.85),
    `got ${e.json?.data?.comparison?.wastePercent}`
  );
  check(
    "Fixed provisioning has 0 breaches (sized for peak)",
    e.json?.data?.fixed?.breaches === 0,
    `got ${e.json?.data?.fixed?.breaches}`
  );
  check(
    "Monthly extrapolation = 24-h × 30 (₹3,720 elastic vs ₹23,040 fixed)",
    near(e.json?.data?.monthlyExtrapolation?.elasticMonthly, 3720) &&
      near(e.json?.data?.monthlyExtrapolation?.fixedMonthly, 23040),
    JSON.stringify(e.json?.data?.monthlyExtrapolation)
  );

  // =========================================================================
  section("6. Elasticity — constant traffic, zero traffic, min instance");
  //  Constant 60 req/s, Small: required = ceil(60/70) = 1 → no breach at all.
  // =========================================================================
  const constRes = await post("/api/simulate", { hourlyTraffic: CONSTANT_60, instanceType: "iaasSmall" });
  check("Constant 60 req/s → no SLA breach", constRes.json?.data?.sla?.breachCount === 0);
  check(
    "Constant traffic → active equals required in every hour",
    (constRes.json?.data?.hours ?? []).every((h) => h.active === h.required)
  );
  check(
    "Constant traffic → elastic equals fixed (₹96 = 24 h × ₹4)",
    near(constRes.json?.data?.elastic?.total, 96) && near(constRes.json?.data?.fixed?.total, 96),
    `${constRes.json?.data?.elastic?.total} vs ${constRes.json?.data?.fixed?.total}`
  );
  check("Constant traffic → savings = ₹0", near(constRes.json?.data?.comparison?.savingsAbsolute, 0));

  const zeroRes = await post("/api/simulate", { hourlyTraffic: ZERO, instanceType: "iaasSmall" });
  check(
    "Zero traffic → minimum 1 instance enforced every hour",
    (zeroRes.json?.data?.hours ?? []).every((h) => h.required === 1 && h.active === 1)
  );
  check("Zero traffic → no breach", zeroRes.json?.data?.sla?.breachCount === 0);
  check("Zero traffic → cost = ₹96 (1 instance × 24 h × ₹4)", near(zeroRes.json?.data?.elastic?.total, 96));

  // =========================================================================
  section("7. Elasticity — gradually increasing and decreasing traffic");
  //  Increasing by 5 req/s per hour from 20: required goes 1 → 2 at 75 req/s
  //  (hour 11), one hour of breach, then stable.
  // =========================================================================
  const rising = Array.from({ length: 24 }, (_, i) => 20 + i * 5);
  const riseRes = await post("/api/simulate", { hourlyTraffic: rising, instanceType: "iaasSmall" });
  check(
    "Gradual increase → first scale-up happens one hour after it is needed",
    riseRes.json?.data?.hours?.[11]?.required === 2 && riseRes.json?.data?.hours?.[11]?.active === 1,
    `required=${riseRes.json?.data?.hours?.[11]?.required} active=${riseRes.json?.data?.hours?.[11]?.active}`
  );
  check("Gradual increase → exactly one breach hour", riseRes.json?.data?.sla?.breachCount === 1);

  const falling = Array.from({ length: 24 }, (_, i) => 300 - i * 12);
  const fallRes = await post("/api/simulate", { hourlyTraffic: falling, instanceType: "iaasSmall" });
  check(
    "Decreasing traffic → instances scale down (last hour has fewer than the first)",
    fallRes.json?.data?.hours?.[23]?.active < fallRes.json?.data?.hours?.[2]?.active,
    `${fallRes.json?.data?.hours?.[23]?.active} vs ${fallRes.json?.data?.hours?.[2]?.active}`
  );
  check(
    "Decreasing traffic → scale-down never goes below the minimum of 1",
    (fallRes.json?.data?.hours ?? []).every((h) => h.active >= 1)
  );

  // =========================================================================
  section("8. Elasticity — instance types, custom params, validation");
  // =========================================================================
  const paasSim = await post("/api/simulate", { hourlyTraffic: CONSTANT_100, instanceType: "paas" });
  check(
    "PaaS instance: 100 req/s → ceil(100/105) = 1 instance",
    paasSim.json?.data?.hours?.[0]?.required === 1 && paasSim.json?.data?.instanceType?.key === "paas"
  );

  const largeSim = await post("/api/simulate", { hourlyTraffic: CONSTANT_100, instanceType: "iaasLarge" });
  check(
    "IaaS Large: 100 req/s → 1 instance (280 usable)",
    largeSim.json?.data?.hours?.[0]?.required === 1
  );

  const badType = await post("/api/simulate", { hourlyTraffic: CONSTANT_60, instanceType: "superVm" });
  check("Unknown instanceType → 400", badType.status === 400 && Boolean(badType.json?.errors?.instanceType));

  const badHourly = await post("/api/simulate", { hourlyTraffic: [1, 2], instanceType: "iaasSmall" });
  check("Curve with 2 values → 400", badHourly.status === 400 && Boolean(badHourly.json?.errors?.hourlyTraffic));

  const custom = await post("/api/simulate", {
    hourlyTraffic: CONSTANT_100,
    instanceType: "iaasSmall",
    useCustomParams: true,
    targetUtilization: 0.5,
  });
  check(
    "Custom 50% utilization → 2 instances instead of 1 (ceil(100/50))",
    custom.json?.data?.hours?.[0]?.required === 2 && custom.json?.data?.systemParams?.usingOfficialParams === false,
    JSON.stringify(custom.json?.data?.systemParams)
  );

  const official = await post("/api/simulate", { hourlyTraffic: CONSTANT_100, instanceType: "iaasSmall" });
  check(
    "Official parameters are the default (70% / 1 / 1 hour)",
    official.json?.data?.systemParams?.targetUtilization === 0.7 &&
      official.json?.data?.systemParams?.minInstances === 1 &&
      official.json?.data?.systemParams?.scaleUpDelayHours === 1 &&
      official.json?.data?.systemParams?.usingOfficialParams === true
  );

  const simGet = await get("/api/simulate");
  check("GET /api/simulate → 405", simGet.status === 405);


  // =========================================================================
  section("9. Single-pass analysis agrees with the individual endpoints");
  // =========================================================================
  const viaAnalyze = await post("/api/analyze", {
    workload: {
      workloadName: "Cross-check workload",
      applicationType: "College ERP / Student Portal",
      appDelivery: "own",
      users: 1000,
      avgRps: 100,
      peakRps: 100,
      hourlyTraffic: CONSTANT_100,
      storageGb: 100,
      dataTransferGb: 200,
      osControl: "no",
      campusRestriction: "no",
      nonRestrictedOutside: "yes",
    },
    instanceType: "iaasSmall",
  });
  const viaCost = await post("/api/cost-estimate", {
    users: 1000,
    storageGb: 100,
    dataTransferGb: 200,
    hourlyTraffic: CONSTANT_100,
  });

  check("POST /api/analyze → 200 with all three results", 
    viaAnalyze.status === 200 &&
      Boolean(viaAnalyze.json?.data?.recommendation) &&
      Boolean(viaAnalyze.json?.data?.cost) &&
      Boolean(viaAnalyze.json?.data?.elasticity),
    `status=${viaAnalyze.status}`
  );
  check(
    "Workspace cost total matches /api/cost-estimate exactly",
    near(
      optionOf(viaAnalyze.json?.data?.cost, "iaasOnDemand")?.total,
      optionOf(viaCost.json?.data, "iaasOnDemand")?.total
    ),
    `${optionOf(viaAnalyze.json?.data?.cost, "iaasOnDemand")?.total} vs ${optionOf(viaCost.json?.data, "iaasOnDemand")?.total}`
  );
  check(
    "Recommendation inside /api/analyze uses the submitted workload",
    viaAnalyze.json?.data?.recommendation?.workloadSummary?.users === 1000 &&
      String(viaAnalyze.json?.data?.recommendation?.workloadSummary?.name).includes("Cross-check")
  );
  check(
    "Elasticity inside /api/analyze uses the same 24-hour curve",
    (viaAnalyze.json?.data?.elasticity?.hours ?? []).every((h) => h.traffic === 100)
  );

  // =========================================================================
  section("10. Regression guards for the two bugs fixed during verification");
  // =========================================================================
  //  BUG 1 — on-premise paise drift. The old code rounded the per-unit monthly
  //  figure (₹9,666.67) and then multiplied, giving ₹19,333.34. Correct:
  //  2 units × ₹2,40,000 = ₹4,80,000 ÷ 36 = ₹13,333.333… + 2 × ₹3,000 = ₹19,333.333…
  //  → rounded ONCE at the end → ₹19,333.33
  // ---------------------------------------------------------------- 
  const twoUnits = await post("/api/estimate", {
    users: 1000,
    storageGb: 0,
    dataTransferGb: 0,
    hourlyTraffic: erg(500), // ceil(500 / 400) = 2 on-premise units
  });
  const prem2 = optionOf(twoUnits.json?.data, "onPremise");
  check(
    "2 on-premise units → ₹19,333.33 (round once, not per unit)",
    near(prem2?.compute, 19333.33) && prem2?.total === 19333.33,
    `compute=${prem2?.compute} total=${prem2?.total}`
  );
  check(
    "1 on-premise unit still ₹9,666.67 (no regression)",
    near(optionOf((await post("/api/estimate", { users: 10, storageGb: 0, dataTransferGb: 0, hourlyTraffic: erg(100) })).json?.data, "onPremise")?.compute, 9666.67)
  );

  // ----------------------------------------------------------------
  //  BUG 2 — a zero-hour scale-up delay never grew the fleet, so the
  //  simulation reported breaches that could not happen and savings that did
  //  not match capacity. Curve rises by 10 req/s every hour (10 → 240).
  //  required = ceil(rps / 70):  hours 0-6 → 1, 7-13 → 2, 14-20 → 3, 21-23 → 4
  //  Delay 0 h → every hour runs on its own requirement:
  //      Σ = 7×1 + 7×2 + 7×3 + 3×4 = 54 instance-hours × ₹4 = ₹216, 0 breaches
  //  Fixed fleet = max required 4 × ₹4 × 24 h = ₹384
  //  Delay 1 h → holds the previous hour's fleet:
  //      hours 1-6 → 1, 7-13 → 1, 14-20 → 2, 21-23 → 3 … = 51 instance-hours
  //      → ₹204 and 3 breach hours (the three steps up)
  // ----------------------------------------------------------------
  const ramp = Array.from({ length: 24 }, (_, h) => 10 + h * 10);
  const delay0 = await post("/api/simulate", {
    hourlyTraffic: ramp,
    instanceType: "iaasSmall",
    useCustomParams: true,
    scaleUpDelayHours: 0,
  });
  check(
    "Zero-hour delay → fleet matches each hour's requirement (no phantom breaches)",
    delay0.json?.data?.sla?.breachCount === 0,
    JSON.stringify(delay0.json?.data?.sla)
  );
  check(
    "Zero-hour delay → elastic ₹216 vs fixed ₹384 (hand-computed)",
    near(delay0.json?.data?.elastic?.total, 216) && near(delay0.json?.data?.fixed?.total, 384),
    `elastic=${delay0.json?.data?.elastic?.total} fixed=${delay0.json?.data?.fixed?.total}`
  );
  check(
    "Zero-hour delay → provisioned instances grow 1 → 4 during the ramp",
    delay0.json?.data?.hours?.[0]?.active === 1 &&
      delay0.json?.data?.hours?.[23]?.active === 4,
    `first=${delay0.json?.data?.hours?.[0]?.active} last=${delay0.json?.data?.hours?.[23]?.active}`
  );

  const delay1 = await post("/api/simulate", {
    hourlyTraffic: ramp,
    instanceType: "iaasSmall",
    useCustomParams: true,
    scaleUpDelayHours: 1,
  });
  check(
    "One-hour delay → 3 breach hours reported, not hidden",
    delay1.json?.data?.sla?.breachCount === 3,
    JSON.stringify(delay1.json?.data?.sla)
  );
  check(
    "One-hour delay → elastic ₹204 (saving is computed from simulated capacity only)",
    near(delay1.json?.data?.elastic?.total, 204) &&
      near(delay1.json?.data?.comparison?.savingsAbsolute, 180),
    `elastic=${delay1.json?.data?.elastic?.total} saved=${delay1.json?.data?.comparison?.savingsAbsolute}`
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
