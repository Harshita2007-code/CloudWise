// ============================================================================
// CloudWise — Workload validation + Recommendation engine
// ----------------------------------------------------------------------------
// ⭐ This file is the SINGLE SOURCE OF TRUTH for recommendation logic. ⭐
//
// • It is pure JavaScript (no React, no server-only APIs), so it can be used
//   both by the browser (form validation) and by the API route
//   (POST /api/recommend).
// • ALL rules are DETERMINISTIC: the same input always produces the same
//   output. Nothing is random and nothing is faked.
// • HONESTY NOTE: CloudWise is not tied to any provider's proprietary sizing
//   algorithm. These are application-level decision rules, documented
//   transparently on the /how-it-works page. They are advisory guidance, not
//   quotations from a cloud provider.
// ============================================================================

import { HOUR_LABELS, TRAFFIC_TEMPLATES } from "@/config/trafficTemplates";
import { RATE_CARD } from "@/config/cloudConfig";

/** Version tag shown with every result so rules can evolve traceably. */
export const RULES_VERSION = "2.0";

/** Honest disclaimer attached to every recommendation payload. */
export const DISCLAIMER =
  "These recommendations come from transparent, application-level decision " +
  "rules documented on the How It Works page. They are advisory guidance, " +
  "not quotations from a cloud provider.";

/**
 * APPLICATION-LEVEL RULE CONSTANT (not a pricing input).
 * When campus-restricted traffic is more than 2× burstier than its average,
 * we treat the workload as bursty and favour Hybrid Cloud (public cloud
 * absorbs the peaks while restricted data stays on campus).
 */
export const BURST_RATIO_THRESHOLD = 2;

/** Differences below this value are treated as normal traffic rounding. */
export const TRAFFIC_CONSISTENCY_TOLERANCE = 0.01;

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

/** Convert a form/API value to a number; "" / null / garbage -> NaN. */
function toNum(value) {
  if (value === "" || value === null || value === undefined) return NaN;
  return typeof value === "number" ? value : Number(value);
}

/** Round to 2 decimal places for display. */
function round2(n) {
  return Math.round(n * 100) / 100;
}

/** Hour index -> "05:00" style label. */
export function hourLabel(index) {
  return HOUR_LABELS[index] ?? `Hour ${index}`;
}

// ---------------------------------------------------------------------------
// Traffic statistics (used by Section D of the results page)
// ---------------------------------------------------------------------------

/**
 * Compute simple statistics from a 24-hour curve.
 * @param {Array<number|string>} hourlyTraffic
 * @returns {{average:number, peak:number, lowest:number, peakHour:string, peakHourIndex:number}}
 */
export function computeTrafficStats(hourlyTraffic) {
  const nums = (Array.isArray(hourlyTraffic) ? hourlyTraffic : [])
    .map(toNum)
    .filter((n) => Number.isFinite(n));

  if (nums.length === 0) {
    return { average: 0, peak: 0, lowest: 0, peakHour: "—", peakHourIndex: -1 };
  }

  const sum = nums.reduce((a, b) => a + b, 0);
  const average = round2(sum / nums.length);
  const peak = Math.max(...nums);
  const lowest = Math.min(...nums);

  // First hour at which the peak occurs.
  let peakHourIndex = 0;
  let best = -Infinity;
  (Array.isArray(hourlyTraffic) ? hourlyTraffic : []).forEach((raw, i) => {
    const n = toNum(raw);
    if (Number.isFinite(n) && n > best) {
      best = n;
      peakHourIndex = i;
    }
  });

  return {
    average,
    peak,
    lowest,
    peakHour: hourLabel(peakHourIndex),
    peakHourIndex,
  };
}

// ---------------------------------------------------------------------------
// Traffic-curve consistency checks (used live by the form AND by validation)
// ---------------------------------------------------------------------------

/**
 * Compare the declared average request rate with the submitted hourly curve.
 * @returns {string|null} a human-readable warning, or null when consistent.
 */
export function checkAverageConsistency(avgRps, hourlyTraffic) {
  const declaredAverage = toNum(avgRps);
  if (!Number.isFinite(declaredAverage) || declaredAverage < 0) return null;

  const values = Array.isArray(hourlyTraffic) ? hourlyTraffic.map(toNum) : [];
  if (values.length !== 24 || values.some((value) => !Number.isFinite(value) || value < 0)) {
    return null;
  }

  const curveAverage = values.reduce((total, value) => total + value, 0) / values.length;
  if (Math.abs(curveAverage - declaredAverage) <= TRAFFIC_CONSISTENCY_TOLERANCE) return null;

  return (
    `Traffic inconsistency: declared average is ${declaredAverage.toFixed(2)} req/s, but ` +
    `the submitted 24-hour curve averages ${curveAverage.toFixed(2)} req/s. ` +
    "Please check both values; neither is changed automatically."
  );
}

/**
 * Compare the declared peak request rate with the maximum in the hourly curve.
 * @returns {string|null} a human-readable warning, or null when consistent.
 */
export function checkPeakConsistency(peakRps, hourlyTraffic) {
  const declaredPeak = toNum(peakRps);
  if (!Number.isFinite(declaredPeak) || declaredPeak < 0) return null;

  const values = Array.isArray(hourlyTraffic) ? hourlyTraffic.map(toNum) : [];
  if (values.length !== 24 || values.some((value) => !Number.isFinite(value) || value < 0)) {
    return null;
  }

  const curvePeak = Math.max(...values);
  if (Math.abs(curvePeak - declaredPeak) <= TRAFFIC_CONSISTENCY_TOLERANCE) return null;

  return (
    `Traffic inconsistency: declared peak is ${declaredPeak.toFixed(2)} req/s, but ` +
    `the submitted 24-hour curve peaks at ${curvePeak.toFixed(2)} req/s. ` +
    "Please check both values; neither is changed automatically."
  );
}

// ---------------------------------------------------------------------------
// FORM VALIDATION
// ---------------------------------------------------------------------------

/**
 * Validate a workload submission.
 * @param {object} input — raw form / API payload
 * @returns {{valid:boolean, errors:Object<string,string>, hourlyCells:Object<number,string>, warnings:string[]}}
 */
export function validateWorkload(input) {
  const v = input ?? {};
  const errors = {};
  const hourlyCells = {};
  const warnings = [];

  const str = (x) => (x === null || x === undefined ? "" : String(x).trim());

  // --- Section A ----------------------------------------------------------
  if (!str(v.workloadName)) {
    errors.workloadName = "Workload name cannot be empty.";
  }

  if (!str(v.applicationType)) {
    errors.applicationType = "Please select an application type.";
  }

  const delivery = str(v.appDelivery);
  if (!["own", "ready", "unsure"].includes(delivery)) {
    errors.appDelivery = "Please select how the application will be provided.";
  }

  const usersRaw = str(v.users);
  const users = toNum(usersRaw);
  if (
    usersRaw === "" ||
    !Number.isFinite(users) ||
    !Number.isInteger(users) ||
    users < 1
  ) {
    errors.users = "Number of users must be a positive whole number.";
  }

  const avgRaw = str(v.avgRps);
  const avg = toNum(avgRaw);
  if (avgRaw === "" || !Number.isFinite(avg) || avg < 0) {
    errors.avgRps = "Average requests per second cannot be negative.";
  }

  const peakRaw = str(v.peakRps);
  const peak = toNum(peakRaw);
  if (peakRaw === "" || !Number.isFinite(peak) || peak < 0) {
    errors.peakRps = "Peak requests per second cannot be negative.";
  }

  if (
    Number.isFinite(avg) &&
    Number.isFinite(peak) &&
    avgRaw !== "" &&
    peakRaw !== "" &&
    avg > peak
  ) {
    errors.avgRps =
      "Average requests per second cannot exceed peak requests per second.";
  }

  // --- Section B (traffic curve) -----------------------------------------
  const curve = Array.isArray(v.hourlyTraffic) ? v.hourlyTraffic : null;
  if (!curve || curve.length !== 24) {
    errors.hourlyTraffic =
      "The traffic curve must contain exactly 24 hourly values (00:00 to 23:00).";
  } else {
    curve.forEach((raw, i) => {
      const n = toNum(raw);
      if (!Number.isFinite(n) || n < 0) {
        hourlyCells[i] = `${hourLabel(i)} must be a non-negative number.`;
      }
    });
    if (Object.keys(hourlyCells).length > 0) {
      errors.hourlyTraffic =
        "Every hour needs a non-negative number of requests per second.";
    }
  }

  // Consistency warnings are non-blocking and only compare complete, valid curves.
  if (curve && curve.length === 24 && Object.keys(hourlyCells).length === 0) {
    const averageConsistency = checkAverageConsistency(avgRaw, curve);
    if (averageConsistency) warnings.push(averageConsistency);
    const peakConsistency = checkPeakConsistency(peakRaw, curve);
    if (peakConsistency) warnings.push(peakConsistency);
  }

  // --- Section C ----------------------------------------------------------
  const storageRaw = str(v.storageGb);
  const storage = toNum(storageRaw);
  if (storageRaw === "" || !Number.isFinite(storage) || storage < 0) {
    errors.storageGb = "Storage required cannot be negative.";
  }

  const transferRaw = str(v.dataTransferGb);
  const transfer = toNum(transferRaw);
  if (transferRaw === "" || !Number.isFinite(transfer) || transfer < 0) {
    errors.dataTransferGb = "Monthly data transfer cannot be negative.";
  }

  // --- Section D ----------------------------------------------------------
  if (!["yes", "no"].includes(str(v.osControl))) {
    errors.osControl = "Please select Yes or No for OS-level control.";
  }
  if (!["yes", "no"].includes(str(v.campusRestriction))) {
    errors.campusRestriction = "Please select Yes or No for the campus restriction.";
  }
  if (!["yes", "no", "unsure"].includes(str(v.nonRestrictedOutside))) {
    errors.nonRestrictedOutside =
      "Please select Yes, No or Not sure for non-restricted components.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    hourlyCells,
    warnings,
  };
}

// ---------------------------------------------------------------------------
// KNOWLEDGE BASE — definitions, advantages, limitations (static facts)
// ---------------------------------------------------------------------------

export const SERVICE_KNOWLEDGE = {
  IaaS: {
    fullName: "Infrastructure as a Service",
    definition:
      "You rent virtual machines, networking and storage from a provider. " +
      "You control the operating system, middleware and applications on top; " +
      "the provider only manages the physical hardware and network.",
    whenAppropriate:
      "When your team needs OS-level control, custom operating-system " +
      "setups, or runs software that requires a particular environment.",
    advantages: [
      "Full control over OS, installed software and configuration.",
      "Maximum flexibility — build any stack you need.",
      "No upfront hardware cost; machines can be added or removed on demand.",
    ],
    limitations: [
      "Your team must patch, secure and maintain the operating systems.",
      "More operational work than PaaS or SaaS.",
      "You can over-provision and pay for idle capacity if not managed.",
    ],
  },
  PaaS: {
    fullName: "Platform as a Service",
    definition:
      "You deploy your application code onto a managed platform. The " +
      "provider runs the operating system, runtime, scaling and databases; " +
      "you focus purely on your application.",
    whenAppropriate:
      "When your team wants to deploy and manage applications without " +
      "managing the underlying infrastructure.",
    advantages: [
      "Faster development and deployment — no server setup.",
      "Provider handles patching, runtime and often auto-scaling.",
      "Lower operational burden on your team.",
    ],
    limitations: [
      "Less control over the operating system and runtime versions.",
      "Harder to move away from the provider (vendor lock-in).",
      "Not suitable when you must tweak infrastructure itself.",
    ],
  },
  SaaS: {
    fullName: "Software as a Service",
    definition:
      "You use finished software over the internet (usually a browser or " +
      "app). The vendor runs everything — infrastructure, platform and the " +
      "application itself. You simply consume it.",
    whenAppropriate:
      "When an existing, ready-made product meets your needs and users " +
      "primarily consume the application rather than build or run it.",
    advantages: [
      "Zero setup — start using the product immediately.",
      "Vendor handles all maintenance, updates and security.",
      "Predictable per-user pricing.",
    ],
    limitations: [
      "Little to no control over features or infrastructure.",
      "Customisation is limited to what the vendor offers.",
      "Data portability can be difficult if you want to switch later.",
    ],
  },
};

export const DEPLOYMENT_KNOWLEDGE = {
  "Public Cloud": {
    fullName: "Public Cloud",
    definition:
      "Infrastructure owned and operated by a third-party provider and " +
      "shared with other customers over the internet (e.g. AWS, Azure, " +
      "GCP, Neon).",
    whenAppropriate:
      "When no campus data restriction exists and scalability plus shared " +
      "infrastructure are the priorities.",
    advantages: [
      "Virtually unlimited scalability on demand.",
      "Pay-as-you-go — no hardware capital cost.",
      "Provider handles hardware refresh and physical security.",
    ],
    limitations: [
      "Data resides in the provider's data centres, not on campus.",
      "Shared infrastructure means you depend on provider policies.",
      "Less control over exact hardware and data location.",
    ],
  },
  "Private Cloud": {
    fullName: "Private Cloud",
    definition:
      "Cloud infrastructure used exclusively by one organisation — hosted " +
      "on campus or in a dedicated private environment — so only your " +
      "organisation runs on it.",
    whenAppropriate:
      "When data must remain on campus and the infrastructure must stay " +
      "dedicated to your organisation.",
    advantages: [
      "Complete control over where data lives.",
      "Dedicated resources — no noisy neighbours.",
      "Can be tuned to your exact security and compliance policies.",
    ],
    limitations: [
      "Higher cost — you buy and maintain the hardware.",
      "Your team operates the platform (or pays someone to).",
      "Capacity is limited to what you have provisioned.",
    ],
  },
  "Hybrid Cloud": {
    fullName: "Hybrid Cloud",
    definition:
      "A combination of private (campus) and public cloud connected " +
      "securely: restricted data stays on campus while other components " +
      "use public cloud resources.",
    whenAppropriate:
      "When restricted data must remain on campus but other workload " +
      "components can benefit from public cloud scalability.",
    advantages: [
      "Compliance for restricted data AND elasticity for the rest.",
      "Bursty peaks can be handled in the public cloud.",
      "Keeps sensitive data under your direct control.",
    ],
    limitations: [
      "More complex to design, secure and monitor than one single cloud.",
      "Data and traffic moving between the two environments must be secured.",
      "Requires integration skills across both environments.",
    ],
  },
  "Community Cloud": {
    fullName: "Community Cloud",
    definition:
      "Infrastructure shared by several organisations that have common " +
      "missions, governance or compliance needs (for example several " +
      "colleges sharing one accredited platform).",
    whenAppropriate:
      "When multiple organisations need to share infrastructure for common " +
      "requirements, governance or security needs.",
    advantages: [
      "Shared cost across participating organisations.",
      "Built around the community's specific compliance needs.",
    ],
    limitations: [
      "Fewer participants means less cost sharing than public cloud.",
      "Less control than a fully private cloud.",
      "Requires agreement between all participating organisations.",
    ],
  },
};

/** Alternative-model suggestions, keyed by recommended model. */
export const SERVICE_ALTERNATIVES = {
  IaaS: {
    name: "PaaS",
    reason:
      "If OS-level control turns out to be unnecessary, PaaS would remove most of the operating-system management work from your team.",
  },
  PaaS: {
    name: "IaaS",
    reason:
      "If you later need OS-level control (custom software, special configurations), IaaS gives your team full infrastructure control.",
  },
  SaaS: {
    name: "PaaS",
    reason:
      "If you need to customise deeply or deploy your own application logic, PaaS lets your team run its own code on a managed platform.",
  },
};

export const DEPLOYMENT_ALTERNATIVES = {
  "Public Cloud": {
    name: "Hybrid Cloud",
    reason:
      "If any part of the workload is later found to be restricted, Hybrid Cloud keeps that part on campus while the rest stays in the public cloud.",
  },
  "Private Cloud": {
    name: "Hybrid Cloud",
    reason:
      "If only some components are restricted, Hybrid Cloud lets the unrestricted parts use public-cloud scalability.",
  },
  "Hybrid Cloud": {
    name: "Private Cloud",
    reason:
      "If no component may leave campus at all, a fully private deployment is the only compliant option.",
  },
  "Community Cloud": {
    name: "Public Cloud",
    reason:
      "If no other organisation shares your governance needs, a standard public cloud is simpler.",
  },
};

// ---------------------------------------------------------------------------
// DECISION RULES — Service model
// ---------------------------------------------------------------------------

/**
 * Rule S1–S4 (deterministic, in priority order).
 * Priority: explicit OS-control requirement beats everything else.
 */
function decideServiceModel(n) {
  if (n.osControl === "yes") {
    return {
      model: "IaaS",
      ruleApplied: "S1 — OS-level control required",
      why: [
        "You indicated that OS-level control is required (answer: Yes). IaaS is the only service model that gives your team direct control over virtual machines and operating systems.",
        `Your application type (${n.applicationType || "your application"}) runs on infrastructure your team manages end-to-end — exactly what IaaS provides.`,
      ],
      assumptions: [],
    };
  }

  if (n.appDelivery === "ready") {
    return {
      model: "SaaS",
      ruleApplied: "S2 — Ready-made application",
      why: [
        "You selected a ready-to-use (off-the-shelf) application. SaaS delivers finished software that users consume — no infrastructure, platform or application management needed.",
        "You also indicated that OS-level control is NOT required (answer: No), so there is no reason to rent infrastructure.",
      ],
      assumptions: [],
    };
  }

  if (n.appDelivery === "own") {
    return {
      model: "PaaS",
      ruleApplied: "S3 — Own application deployment",
      why: [
        "You will deploy your own application code without managing the underlying infrastructure — the exact definition of PaaS.",
        "OS-level control is NOT required (answer: No), so the extra control (and extra work) of IaaS is unnecessary.",
      ],
      assumptions: [],
    };
  }

  // S4 — "Not sure": make an explicit, documented assumption.
  return {
    model: "PaaS",
    ruleApplied: "S4 — Delivery approach not sure (PaaS assumed)",
    why: [
      "You were not sure how the application would be provided. CloudWise assumed you will deploy your own application code on a managed platform, which is the most common college-project scenario.",
      "OS-level control is NOT required (answer: No), so IaaS is unnecessary.",
    ],
    assumptions: [
      "Assumption: application delivery was 'Not sure', so PaaS was chosen as the balanced default. If a ready-made product already does this job, SaaS would be even simpler.",
    ],
  };
}

// ---------------------------------------------------------------------------
// DECISION RULES — Deployment model
// ---------------------------------------------------------------------------

/**
 * Rule D1–D4 (deterministic, in priority order).
 * Community Cloud (D5) is NEVER auto-recommended because the workload form
 * does not ask whether multiple organisations share the infrastructure.
 */
function decideDeploymentModel(n, stats) {
  // D1 — no campus restriction at all.
  if (n.campusRestriction === "no") {
    const extra =
      stats.peak > 0
        ? ` Your peak load of ${stats.peak} req/s can then be absorbed elastically by public cloud resources instead of fixed campus hardware.`
        : "";
    return {
      model: "Public Cloud",
      ruleApplied: "D1 — No campus data restriction",
      why: [
        "You indicated that data does NOT need to remain on campus (answer: No), so a public cloud can be used without breaking any restriction.",
        "Public cloud puts scalability and shared infrastructure first — matching a workload that must simply grow and shrink on demand." + extra,
      ],
      assumptions: [],
    };
  }

  // Campus restriction = Yes from here on.
  if (n.nonRestrictedOutside === "yes") {
    return {
      model: "Hybrid Cloud",
      ruleApplied: "D2 — Restricted data on campus, other parts may run outside",
      why: [
        "Data must remain on campus (answer: Yes), so the restricted components stay in your private/campus cloud.",
        "You confirmed that non-restricted parts may run outside the campus, so those components can use public cloud scalability — the definition of Hybrid Cloud.",
      ],
      assumptions: [],
    };
  }

  if (n.nonRestrictedOutside === "no") {
    return {
      model: "Private Cloud",
      ruleApplied: "D3 — Everything must stay on campus",
      why: [
        "Data must remain on campus (answer: Yes) AND you indicated that nothing may run outside the campus (answer: No).",
        "A private cloud keeps all infrastructure dedicated to your organisation and satisfies both answers at once.",
      ],
      assumptions: [],
    };
  }

  // D4 — restriction = Yes but the outside-campus question was "Not sure".
  // Deterministic heuristic based on the traffic curve (documented rule).
  const ratio = stats.average > 0 ? round2(stats.peak / stats.average) : Infinity;
  const bursty = ratio >= BURST_RATIO_THRESHOLD || stats.peak > RATE_CARD.onPremise.capacityReqPerSec;

  if (bursty) {
    return {
      model: "Hybrid Cloud",
      ruleApplied: "D4 — Campus restriction + bursty traffic (heuristic)",
      why: [
        "Data must remain on campus (answer: Yes), so restricted components stay private.",
        `You were unsure whether non-restricted parts may run outside. Your traffic curve peaks at ${stats.peak} req/s — ${Number.isFinite(ratio) ? `${ratio}×` : "far above"} the average of ${stats.average} req/s — showing bursty demand. Hybrid Cloud keeps restricted data on campus while the public cloud absorbs the peaks.`,
      ],
      assumptions: [
        `Assumption: because the outside-campus question was 'Not sure', CloudWise inspected the traffic curve. A peak-to-average ratio of ${Number.isFinite(ratio) ? ratio : "∞"} (threshold: ${BURST_RATIO_THRESHOLD}×) counts as bursty, so Hybrid Cloud was chosen.`,
      ],
    };
  }

  return {
    model: "Private Cloud",
    ruleApplied: "D4 — Campus restriction + steady traffic (heuristic)",
    why: [
      "Data must remain on campus (answer: Yes).",
      `You were unsure whether non-restricted parts may run outside. Your traffic curve is steady (peak ${stats.peak} req/s vs average ${stats.average} req/s — below the ${BURST_RATIO_THRESHOLD}× burst threshold), so a fully private cloud handles the load without public cloud burst capacity.`,
    ],
    assumptions: [
      `Assumption: because the outside-campus question was 'Not sure', CloudWise inspected the traffic curve. The peak-to-average ratio is ${Number.isFinite(ratio) ? ratio : "∞"} (threshold: ${BURST_RATIO_THRESHOLD}×), which counts as steady, so Private Cloud was chosen.`,
    ],
  };
}

// ---------------------------------------------------------------------------
// MAIN ENGINE
// ---------------------------------------------------------------------------

/**
 * Run the full recommendation engine on a (pre-validated) workload.
 * @param {object} input — workload payload
 * @returns {object} complete recommendation payload for the results page
 */
export function recommendWorkload(input) {
  const n = {
    workloadName: String(input?.workloadName ?? "").trim(),
    applicationType: String(input?.applicationType ?? ""),
    appDelivery: String(input?.appDelivery ?? ""),
    users: toNum(input?.users),
    avgRps: toNum(input?.avgRps),
    peakRps: toNum(input?.peakRps),
    hourlyTraffic: Array.isArray(input?.hourlyTraffic) ? input.hourlyTraffic : [],
    storageGb: toNum(input?.storageGb),
    dataTransferGb: toNum(input?.dataTransferGb),
    osControl: String(input?.osControl ?? ""),
    campusRestriction: String(input?.campusRestriction ?? ""),
    nonRestrictedOutside: String(input?.nonRestrictedOutside ?? ""),
  };

  const validation = validateWorkload(input);
  const stats = computeTrafficStats(n.hourlyTraffic);

  const service = decideServiceModel(n);
  const deployment = decideDeploymentModel(n, stats);

  const appDeliveryLabel = {
    own: "Deploy our own application",
    ready: "Ready-to-use (off-the-shelf) application",
    unsure: "Not sure",
  }[n.appDelivery] ?? "—";

  const templateMatch = Object.values(TRAFFIC_TEMPLATES).find((t) =>
    Array.isArray(t.values) &&
    t.values.length === n.hourlyTraffic.length &&
    t.values.every((val, i) => toNum(n.hourlyTraffic[i]) === val)
  );

  return {
    // ---- Section A: service model ----
    serviceModel: {
      ...SERVICE_KNOWLEDGE[service.model],
      name: service.model,
      ruleApplied: service.ruleApplied,
      why: service.why,
      alternative: SERVICE_ALTERNATIVES[service.model],
    },

    // ---- Section B: deployment model ----
    deploymentModel: {
      ...DEPLOYMENT_KNOWLEDGE[deployment.model],
      name: deployment.model,
      ruleApplied: deployment.ruleApplied,
      why: deployment.why,
      alternative: DEPLOYMENT_ALTERNATIVES[deployment.model],
    },

    // ---- Section C: workload summary ----
    workloadSummary: {
      name: n.workloadName,
      applicationType: n.applicationType,
      appDelivery: appDeliveryLabel,
      users: n.users,
      avgRps: n.avgRps,
      peakRps: n.peakRps,
      storageGb: n.storageGb,
      dataTransferGb: n.dataTransferGb,
      osControl: n.osControl === "yes" ? "Yes" : "No",
      campusRestriction: n.campusRestriction === "yes" ? "Yes" : "No",
      nonRestrictedOutside:
        n.nonRestrictedOutside === "yes"
          ? "Yes"
          : n.nonRestrictedOutside === "no"
            ? "No"
            : "Not sure",
      trafficTemplate: templateMatch ? templateMatch.name : "Manual / edited",
    },

    // ---- Section D: traffic analysis ----
    trafficAnalysis: {
      hourlyTraffic: n.hourlyTraffic.map((v) => {
        const num = toNum(v);
        return Number.isFinite(num) ? num : null;
      }),
      average: stats.average,
      peak: stats.peak,
      lowest: stats.lowest,
      peakHour: stats.peakHour,
    },

    // ---- Honesty metadata ----
    warnings: validation.warnings,
    assumptions: [...service.assumptions, ...deployment.assumptions],
    communityNote:
      "Community Cloud is never auto-recommended because the workload form does not ask whether multiple organisations share the infrastructure. It becomes appropriate when several organisations (e.g. multiple colleges) need to share one platform under common governance, compliance or security requirements.",
    rulesVersion: RULES_VERSION,
    disclaimer: DISCLAIMER,
  };
}
