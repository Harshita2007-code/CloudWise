// ============================================================================
// CloudWise — Central Cloud Configuration  ⭐ SINGLE SOURCE OF TRUTH ⭐
// ============================================================================
// This file holds EVERY official parameter from the ABES Cloud Hackathon
// 2026 — Problem 2 statement.
//
// ⚠️  RULE: Never hard-code these numbers anywhere else in the project.
//     Always import them from here:
//
//         import { SYSTEM_PARAMS, RATE_CARD } from "@/config/cloudConfig";
//
//     All future features (recommendation engine, cost calculator,
//     elasticity simulation) MUST read their values from this file.
// ============================================================================

// ----------------------------------------------------------------------------
// System parameters (elasticity / billing rules)
// ----------------------------------------------------------------------------
export const SYSTEM_PARAMS = {
  /** Target CPU/utilization for auto-scaling decisions (70%). */
  targetUtilization: 0.7,

  /** Minimum number of instances that must always run. */
  minInstances: 1,

  /** Hours to wait before scaling up after a sustained overload (1 hour). */
  scaleUpDelayHours: 1,

  /** Length of one billing month, in days. */
  billingMonthDays: 30,

  /** Billable hours in one billing month (30 days × 24 hours). */
  billingHours: 720,
};

// ----------------------------------------------------------------------------
// Official rate card (all prices in Indian Rupees, ₹)
// ----------------------------------------------------------------------------
export const RATE_CARD = {
  // ---- IaaS (Infrastructure as a Service) ---------------------------------
  iaasSmall: {
    name: "IaaS Small",
    hourlyRate: 4, // ₹ per hour
    capacityReqPerSec: 100, // requests per second it can handle
  },
  iaasMedium: {
    name: "IaaS Medium",
    hourlyRate: 8,
    capacityReqPerSec: 200,
  },
  iaasLarge: {
    name: "IaaS Large",
    hourlyRate: 16,
    capacityReqPerSec: 400,
  },
  reservedIaas: {
    name: "Reserved IaaS",
    discountPercent: 40, // 40% discount on the IaaS hourly rate
    billingHours: 720, // reserved instances are billed for the full month
  },

  // ---- PaaS (Platform as a Service) ---------------------------------------
  paas: {
    name: "PaaS",
    hourlyRate: 6, // ₹ per hour
    capacityReqPerSec: 150,
  },

  // ---- SaaS (Software as a Service) ---------------------------------------
  saas: {
    name: "SaaS",
    monthlyRatePerUser: 150, // ₹ per user per month
    capacityReqPerSec: Infinity, // unlimited capacity
  },

  // ---- On-Premise ----------------------------------------------------------
  onPremise: {
    name: "On-Premise",
    initialCost: 240000, // ₹ one-time hardware/setup cost
    amortizationMonths: 36, // spread the initial cost over 36 months
    monthlyUpkeep: 3000, // ₹ per month maintenance
    capacityReqPerSec: 400,
  },

  // ---- Storage & data transfer --------------------------------------------
  storage: {
    name: "Storage",
    ratePerGbMonth: 2, // ₹ per GB per month
  },
  dataTransfer: {
    name: "Data Transfer",
    ratePerGb: 5, // ₹ per GB transferred
  },
};

// ----------------------------------------------------------------------------
// Convenience default export — everything in one object
// ----------------------------------------------------------------------------
export const CLOUD_CONFIG = {
  system: SYSTEM_PARAMS,
  rates: RATE_CARD,
};

export default CLOUD_CONFIG;
