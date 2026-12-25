// ============================================================================
// CloudWise — Saved scenario service (database layer)
// ----------------------------------------------------------------------------
// A scenario is a SNAPSHOT of one analysis: the workload that was submitted and
// the results the deterministic engine produced for it.
//
// Important behaviours:
//   • If DATABASE_URL is not configured, every call reports "storage not
//     configured" — nothing is ever faked or kept in memory behind the user's
//     back.
//   • Results are RECOMPUTED on the server from the submitted workload when a
//     scenario is saved. The client never dictates the numbers.
//   • Reads return the stored snapshot; a saved scenario keeps the numbers it
//     was saved with.
// ============================================================================

import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";
import { validateAnalysisInput, runFullAnalysis } from "@/services/analysisService";

/** Error with an HTTP status attached, so route handlers stay thin. */
export class ScenarioError extends Error {
  constructor(message, status = 500, details = null) {
    super(message);
    this.name = "ScenarioError";
    this.status = status;
    this.details = details;
  }
}

const MAX_NAME_LENGTH = 120;

/**
 * Translate a raw database error into an understandable, safe message.
 *
 * Nothing internal leaks to the client: no connection strings, no stack traces,
 * no "Invalid `prisma.scenario.findMany()` invocation" noise. The full error is
 * logged on the server for debugging.
 *
 * @param {unknown} error — the original error
 * @param {string} action — what we were trying to do ("load", "save", …)
 * @returns {ScenarioError}
 */
export function translateDatabaseError(error, action = "complete the request") {
  const code = error?.code ?? "";
  const raw = typeof error?.message === "string" ? error.message : "";

  // Always keep the technical detail on the server, never in the response.
  console.error(`[scenarios] database error while trying to ${action}:`, {
    code,
    message: raw.split("\n").filter(Boolean).slice(0, 3).join(" | "),
  });

  const unreachable =
    code === "P1001" ||
    code === "P1000" ||
    code === "P1002" ||
    code === "P1017" ||
    /can't reach database server|connection refused|ECONNREFUSED|timed out|authentication failed/i.test(raw);

  if (unreachable) {
    return new ScenarioError(
      "The scenario database is currently unreachable, so scenarios cannot be loaded or saved right now. Check that DATABASE_URL points to a running database and try again.",
      503
    );
  }

  if (code === "P2021" || /does not exist in the current database|relation .* does not exist/i.test(raw)) {
    return new ScenarioError(
      "The scenario table does not exist yet. Run `npm run db:push` (or `npm run db:migrate`) once to create it.",
      503
    );
  }

  if (code === "P2025") {
    return new ScenarioError("Scenario not found.", 404);
  }

  if (code === "P2002" || code === "P2003" || code === "P2000") {
    return new ScenarioError(
      "The scenario could not be stored because the data did not fit the database rules.",
      400
    );
  }

  return new ScenarioError(
    `The scenario service could not ${action}. Please try again in a moment.`,
    500
  );
}

/** Map a database row to the summary shape used by lists and compare views. */
export function toSummary(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? null,
    workloadName: row.workloadName ?? null,
    serviceModel: row.serviceModel ?? null,
    deploymentModel: row.deploymentModel ?? null,
    monthlyCost: row.monthlyCost ?? null,
    peakTraffic: row.peakTraffic ?? null,
    currency: row.currency ?? "INR",
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** Parse a JSON text column without ever throwing. */
function parseJson(text, fallback = null) {
  if (typeof text !== "string" || text.length === 0) return fallback;
  try {
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}

/** Map a database row to the full scenario shape. */
export function toScenario(row) {
  if (!row) return null;
  const inputs = parseJson(row.inputsJson, {}) ?? {};
  const results = parseJson(row.resultsJson, {}) ?? {};
  return {
    ...toSummary(row),
    inputs,
    results,
  };
}

/** Throw the right error when storage is unavailable. */
function requireDatabase() {
  if (!isDatabaseConfigured()) {
    throw new ScenarioError(
      "Scenario storage is not configured. Add DATABASE_URL to your environment to save and load scenarios.",
      503
    );
  }
  const db = getPrisma();
  if (!db) {
    throw new ScenarioError(
      "Scenario storage is not configured. Add DATABASE_URL to your environment to save and load scenarios.",
      503
    );
  }
  return db;
}

/**
 * List saved scenarios, newest first.
 * @returns {Promise<{configured:boolean, scenarios:object[], message?:string}>}
 */
export async function listScenarios() {
  if (!isDatabaseConfigured()) {
    return {
      configured: false,
      scenarios: [],
      message:
        "Scenario storage is not configured. Set DATABASE_URL and run `npm run db:push` to enable saved scenarios.",
    };
  }

  const db = getPrisma();
  try {
    const rows = await db.scenario.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
    return { configured: true, scenarios: rows.map(toSummary) };
  } catch (error) {
    throw translateDatabaseError(error, "load saved scenarios");
  }
}

/** Fetch one scenario (full snapshot). */
export async function getScenario(id) {
  const db = requireDatabase();
  if (!id || typeof id !== "string") {
    throw new ScenarioError("A scenario id is required.", 400);
  }

  let row = null;
  try {
    row = await db.scenario.findUnique({ where: { id } });
  } catch (error) {
    throw translateDatabaseError(error, "load the scenario");
  }

  if (!row) throw new ScenarioError("Scenario not found.", 404);
  return toScenario(row);
}

/**
 * Create a scenario: validate the workload, recompute the analysis on the
 * server, then store the snapshot.
 */
export async function createScenario(payload) {
  const input = payload ?? {};

  const name = String(input.name ?? "").trim();
  if (name.length === 0) {
    throw new ScenarioError("A scenario name is required.", 400, { name: "Name cannot be empty." });
  }
  if (name.length > MAX_NAME_LENGTH) {
    throw new ScenarioError(
      `A scenario name cannot be longer than ${MAX_NAME_LENGTH} characters.`,
      400,
      { name: `Maximum ${MAX_NAME_LENGTH} characters.` }
    );
  }

  const analysisInput = input.workload ? { ...input, workload: input.workload } : input;
  const validation = validateAnalysisInput(analysisInput);
  if (!validation.valid) {
    throw new ScenarioError(
      "The workload cannot be saved because it is invalid.",
      400,
      validation.errors
    );
  }

  const analysis = runFullAnalysis(analysisInput);
  const db = requireDatabase();

  try {
    const row = await db.scenario.create({
      data: {
        name,
        description: typeof input.description === "string" ? input.description.slice(0, 500) : null,
        inputsJson: JSON.stringify(analysis.inputs),
        resultsJson: JSON.stringify({
          recommendation: analysis.recommendation,
          cost: analysis.cost,
          elasticity: analysis.elasticity,
          meta: analysis.meta,
        }),
        workloadName: analysis.inputs.workload.workloadName || null,
        serviceModel: analysis.recommendation.serviceModel.name,
        deploymentModel: analysis.recommendation.deploymentModel.name,
        monthlyCost: analysis.cost.cheapest.total,
        peakTraffic: analysis.cost.workload.peakTraffic,
      },
    });

    return toScenario(row);
  } catch (error) {
    throw translateDatabaseError(error, "save the scenario");
  }
}

/** Delete a scenario by id. */
export async function deleteScenario(id) {
  const db = requireDatabase();
  if (!id || typeof id !== "string") {
    throw new ScenarioError("A scenario id is required.", 400);
  }

  try {
    const existing = await db.scenario.findUnique({ where: { id } });
    if (!existing) throw new ScenarioError("Scenario not found.", 404);
    await db.scenario.delete({ where: { id } });
    return { id };
  } catch (error) {
    if (error instanceof ScenarioError) throw error;
    throw translateDatabaseError(error, "delete the scenario");
  }
}

/**
 * Load several scenarios for the comparison view.
 * @param {string[]} ids
 */
export async function getScenariosForComparison(ids) {
  const db = requireDatabase();
  const list = Array.isArray(ids) ? ids.filter((id) => typeof id === "string" && id.length > 0) : [];
  if (list.length < 2) {
    throw new ScenarioError("Select at least two scenarios to compare.", 400);
  }
  if (list.length > 4) {
    throw new ScenarioError("You can compare at most four scenarios at a time.", 400);
  }

  try {
    const rows = await db.scenario.findMany({ where: { id: { in: list } } });
    if (rows.length !== list.length) {
      throw new ScenarioError("One or more scenarios could not be found.", 404);
    }
    // Preserve the order the caller asked for.
    const byId = new Map(rows.map((row) => [row.id, row]));
    return list.map((id) => toScenario(byId.get(id)));
  } catch (error) {
    if (error instanceof ScenarioError) throw error;
    throw translateDatabaseError(error, "load the scenarios for comparison");
  }
}
