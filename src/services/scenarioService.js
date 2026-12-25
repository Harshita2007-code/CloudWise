// ============================================================================
// CloudWise — Saved scenario service (native SQL data layer)
// ----------------------------------------------------------------------------
// A scenario is a SNAPSHOT of one analysis: the workload that was submitted and
// the results the deterministic engine produced for it.
//
// There is no ORM here — every statement below is plain PostgreSQL with $1, $2
// placeholders. Values are ALWAYS passed as query parameters, never pasted into
// the SQL text, so user input can never change the shape of a statement.
//
// Behaviours that matter:
//   • If DATABASE_URL is not configured, every call reports "storage not
//     configured" — nothing is faked or kept in memory behind the user's back.
//   • Results are RECOMPUTED on the server from the submitted workload when a
//     scenario is created or updated. The client never dictates the numbers.
//   • Reads return the stored snapshot; a saved scenario keeps the numbers it
//     was saved with.
// ============================================================================

import { query, isDatabaseConfigured } from "@/lib/db";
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
const MAX_DESCRIPTION_LENGTH = 500;
const MAX_LISTED = 100;

// Columns that are cheap enough to return for a list / compare summary.
const SUMMARY_COLUMNS = `
  id, share_id, name, description,
  workload_name, service_model, deployment_model,
  monthly_cost, peak_traffic, currency,
  created_at, updated_at
`;

// Everything — used when opening a single scenario.
const FULL_COLUMNS = `${SUMMARY_COLUMNS}, workload, inputs, results`;

/**
 * Translate a raw database/driver error into an understandable, safe message.
 *
 * Nothing internal leaks to the client: no connection strings, no stack traces,
 * no driver internals. The full detail is logged on the server for debugging.
 * PostgreSQL errors carry a five-character SQLSTATE in `error.code`, e.g.
 *   42P01 = table missing, 23505 = unique violation, 23514 = check violation.
 *
 * @param {unknown} error — the original error
 * @param {string} action — what we were trying to do ("load", "save", …)
 * @returns {ScenarioError}
 */
export function translateDatabaseError(error, action = "complete the request") {
  const code = typeof error?.code === "string" ? error.code : "";
  const raw = typeof error?.message === "string" ? error.message : "";

  // Always keep the technical detail on the server, never in the response.
  console.error(`[scenarios] database error while trying to ${action}:`, {
    code,
    message: raw.split("\n").filter(Boolean).slice(0, 3).join(" | "),
  });

  // --- Cannot talk to the database at all -------------------------------
  const unreachable =
    /Error connecting to database|fetch failed|ENOTFOUND|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|socket hang up|network|timed out|timeout/i.test(
      raw
    ) ||
    code === "08000" ||
    code === "08003" ||
    code === "08006" ||
    code === "08001" ||
    code === "08004";

  if (unreachable) {
    return new ScenarioError(
      "The scenario database is currently unreachable, so scenarios cannot be loaded or saved right now. Check that DATABASE_URL points to a running database and try again.",
      503
    );
  }

  // --- Connected, but the credentials/database are wrong ------------------
  if (code === "28P01" || code === "28000" || code === "3D000" || code === "42501") {
    return new ScenarioError(
      "The scenario database rejected the connection. Check that DATABASE_URL in your environment is correct and that the database still exists.",
      503
    );
  }

  // --- Connected, but the table was never created -------------------------
  if (code === "42P01" || /relation .* does not exist/i.test(raw)) {
    return new ScenarioError(
      "The scenario table does not exist yet. Run `npm run db:migrate` once to create it.",
      503
    );
  }

  // --- The row is not there ----------------------------------------------
  if (code === "22P02") {
    // Invalid input syntax for uuid: a malformed id can never match a row.
    return new ScenarioError("Scenario not found.", 404);
  }

  // --- The data breaks a rule --------------------------------------------
  if (
    code === "23505" || // unique violation
    code === "23514" || // check constraint
    code === "23502" || // not-null violation
    code === "22001" || // value too long for column
    code === "22003" || // numeric out of range
    code === "23503" // foreign key violation
  ) {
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

/** numeric columns arrive as strings (exact decimal) — expose them as numbers. */
function toNumberOrNull(value) {
  if (value === null || value === undefined) return null;
  const num = typeof value === "number" ? value : Number(value);
  return Number.isFinite(num) ? num : null;
}

/** jsonb columns arrive already parsed; be defensive in case a driver returns text. */
function asObject(value, fallback = null) {
  if (value === null || value === undefined) return fallback;
  if (typeof value === "object") return value;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return typeof parsed === "object" && parsed !== null ? parsed : fallback;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

/** Map a row to the summary shape used by lists and compare views. */
export function toSummary(row) {
  if (!row) return null;
  return {
    id: row.id,
    shareId: row.share_id,
    name: row.name,
    description: row.description ?? null,
    workloadName: row.workload_name ?? null,
    serviceModel: row.service_model ?? null,
    deploymentModel: row.deployment_model ?? null,
    monthlyCost: toNumberOrNull(row.monthly_cost),
    peakTraffic: toNumberOrNull(row.peak_traffic),
    currency: (row.currency ?? "INR").trim() || "INR",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Map a row to the full scenario shape (summary + snapshots). */
export function toScenario(row) {
  if (!row) return null;
  return {
    ...toSummary(row),
    workload: asObject(row.workload, {}),
    inputs: asObject(row.inputs, {}),
    results: asObject(row.results, {}),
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
}

/** UUID v4 shape check — lets us answer 404 without a pointless round-trip. */
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(value) {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

/** Share tokens generated by the migrations: 32 hex chars. */
const SHARE_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;
export function isShareId(value) {
  return typeof value === "string" && SHARE_ID_PATTERN.test(value);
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
        "Scenario storage is not configured. Set DATABASE_URL and run `npm run db:migrate` to enable saved scenarios.",
    };
  }

  try {
    const { rows } = await query(
      `SELECT ${SUMMARY_COLUMNS}
         FROM scenarios
        ORDER BY created_at DESC
        LIMIT $1`,
      [MAX_LISTED]
    );
    return { configured: true, scenarios: rows.map(toSummary) };
  } catch (error) {
    throw translateDatabaseError(error, "load saved scenarios");
  }
}

/** Fetch one scenario by its internal id (full snapshot). */
export async function getScenario(id) {
  requireDatabase();
  if (!isUuid(id)) throw new ScenarioError("Scenario not found.", 404);

  let row = null;
  try {
    const { rows } = await query(
      `SELECT ${FULL_COLUMNS} FROM scenarios WHERE id = $1`,
      [id]
    );
    row = rows[0] ?? null;
  } catch (error) {
    throw translateDatabaseError(error, "load the scenario");
  }

  if (!row) throw new ScenarioError("Scenario not found.", 404);
  return toScenario(row);
}

/** Fetch one scenario by its public, shareable identifier. */
export async function getScenarioByShareId(shareId) {
  requireDatabase();
  if (!isShareId(shareId)) throw new ScenarioError("Scenario not found.", 404);

  let row = null;
  try {
    const { rows } = await query(
      `SELECT ${FULL_COLUMNS} FROM scenarios WHERE share_id = $1`,
      [shareId]
    );
    row = rows[0] ?? null;
  } catch (error) {
    throw translateDatabaseError(error, "load the shared scenario");
  }

  if (!row) throw new ScenarioError("Scenario not found.", 404);
  return toScenario(row);
}

/** Validate and normalise the incoming name / description. */
function readLabel(payload) {
  if (typeof payload?.name !== "string") {
    throw new ScenarioError("A scenario name is required.", 400, { name: "Enter a scenario name." });
  }
  const name = payload.name.trim();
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

  let description = null;
  if (typeof payload?.description === "string" && payload.description.trim().length > 0) {
    description = payload.description.trim().slice(0, MAX_DESCRIPTION_LENGTH);
  }

  return { name, description };
}

/** Validate the workload and compute the snapshot the database will store. */
function buildSnapshot(payload) {
  const analysisInput = payload?.workload ? { ...payload, workload: payload.workload } : payload;
  const validation = validateAnalysisInput(analysisInput);
  if (!validation.valid) {
    throw new ScenarioError(
      "The workload cannot be saved because it is invalid.",
      400,
      validation.errors
    );
  }

  const analysis = runFullAnalysis(analysisInput);

  // The stored inputs are the complete recipe for this analysis: the normalised
  // workload, the chosen instance type, and the simulator settings that were
  // actually used (elasticityService resolves them from the request or from the
  // documented defaults). "Restore in workspace" replays exactly this.
  const systemParams = analysis.elasticity?.systemParams ?? {};
  const inputs = {
    ...analysis.inputs,
    targetUtilization: systemParams.targetUtilization ?? null,
    minInstances: systemParams.minInstances ?? null,
    scaleUpDelayHours: systemParams.scaleUpDelayHours ?? null,
  };

  return {
    workload: analysis.inputs.workload,
    inputs,
    results: {
      recommendation: analysis.recommendation,
      cost: analysis.cost,
      elasticity: analysis.elasticity,
      meta: analysis.meta,
    },
    workloadName: analysis.inputs.workload.workloadName || null,
    serviceModel: analysis.recommendation.serviceModel.name,
    deploymentModel: analysis.recommendation.deploymentModel.name,
    monthlyCost: analysis.cost.cheapest.total,
    peakTraffic: analysis.cost.workload.peakTraffic,
  };
}

/**
 * Create a scenario: validate the workload, recompute the analysis on the
 * server, then insert the snapshot. The share id is generated by the database
 * default, so it is guaranteed unique by the index.
 */
export async function createScenario(payload) {
  const input = payload ?? {};
  const { name, description } = readLabel(input);
  const snapshot = buildSnapshot(input);
  requireDatabase();

  try {
    const { rows } = await query(
      `INSERT INTO scenarios
         (name, description, workload, inputs, results,
          workload_name, service_model, deployment_model, monthly_cost, peak_traffic)
       VALUES ($1, $2, $3::jsonb, $4::jsonb, $5::jsonb, $6, $7, $8, $9, $10)
       RETURNING ${FULL_COLUMNS}`,
      [
        name,
        description,
        JSON.stringify(snapshot.workload),
        JSON.stringify(snapshot.inputs),
        JSON.stringify(snapshot.results),
        snapshot.workloadName,
        snapshot.serviceModel,
        snapshot.deploymentModel,
        snapshot.monthlyCost,
        snapshot.peakTraffic,
      ]
    );
    if (!rows[0]) {
      throw new ScenarioError("The database did not return the inserted scenario.", 500);
    }
    return toScenario(rows[0]);
  } catch (error) {
    if (error instanceof ScenarioError) throw error;
    throw translateDatabaseError(error, "save the scenario");
  }
}

/**
 * Update a scenario.
 *
 * Only the fields present in the payload change:
 *   • name / description — metadata
 *   • workload           — the workload is re-validated, the analysis is
 *                          RECOMPUTED on the server and the snapshot replaced,
 *                          exactly like saving a new scenario
 * `updated_at` is always bumped. Returns the updated scenario, or 404.
 */
export async function updateScenario(id, payload) {
  requireDatabase();
  if (!isUuid(id)) throw new ScenarioError("Scenario not found.", 404);

  const input = payload ?? {};
  const sets = [];
  const params = [];

  /** Append `column = $n[::cast]` — the value is bound, never inlined. */
  const set = (column, value, cast = "") => {
    params.push(value);
    sets.push(`${column} = $${params.length}${cast}`);
  };

  const hasName = input.name !== undefined;
  const hasDescription = input.description !== undefined;
  const hasWorkload = input.workload !== undefined && input.workload !== null;

  if (!hasName && !hasDescription && !hasWorkload) {
    throw new ScenarioError(
      "Nothing to update. Provide a name, a description or a workload.",
      400
    );
  }

  if (hasName) {
    const { name } = readLabel({ name: input.name });
    set("name", name);
  }

  if (hasDescription) {
    const raw = typeof input.description === "string" ? input.description.trim() : "";
    set("description", raw.length > 0 ? raw.slice(0, MAX_DESCRIPTION_LENGTH) : null);
  }

  if (hasWorkload) {
    const snapshot = buildSnapshot(input);
    set("workload", JSON.stringify(snapshot.workload), "::jsonb");
    set("inputs", JSON.stringify(snapshot.inputs), "::jsonb");
    set("results", JSON.stringify(snapshot.results), "::jsonb");
    set("workload_name", snapshot.workloadName);
    set("service_model", snapshot.serviceModel);
    set("deployment_model", snapshot.deploymentModel);
    set("monthly_cost", snapshot.monthlyCost);
    set("peak_traffic", snapshot.peakTraffic);
  }

  sets.push("updated_at = now()");
  params.push(id);

  try {
    const { rows } = await query(
      `UPDATE scenarios
          SET ${sets.join(", ")}
        WHERE id = $${params.length}
        RETURNING ${FULL_COLUMNS}`,
      params
    );
    if (rows.length === 0) throw new ScenarioError("Scenario not found.", 404);
    return toScenario(rows[0]);
  } catch (error) {
    if (error instanceof ScenarioError) throw error;
    throw translateDatabaseError(error, "update the scenario");
  }
}

/** Delete a scenario by id. */
export async function deleteScenario(id) {
  requireDatabase();
  if (!isUuid(id)) throw new ScenarioError("Scenario not found.", 404);

  try {
    const { rows } = await query(
      "DELETE FROM scenarios WHERE id = $1 RETURNING id, share_id",
      [id]
    );
    if (rows.length === 0) throw new ScenarioError("Scenario not found.", 404);
    return { id: rows[0].id, shareId: rows[0].share_id };
  } catch (error) {
    if (error instanceof ScenarioError) throw error;
    throw translateDatabaseError(error, "delete the scenario");
  }
}

/**
 * Load several scenarios for the comparison view.
 * One parameterised query: `id = ANY($1::uuid[])`, so the array is bound as a
 * single value instead of being joined into the SQL text.
 *
 * @param {string[]} ids
 */
export async function getScenariosForComparison(ids) {
  requireDatabase();
  const list = Array.isArray(ids) ? ids.filter((id) => typeof id === "string" && id.length > 0) : [];
  if (list.length < 2) {
    throw new ScenarioError("Select at least two scenarios to compare.", 400);
  }
  if (list.length > 4) {
    throw new ScenarioError("You can compare at most four scenarios at a time.", 400);
  }
  if (!list.every(isUuid)) {
    throw new ScenarioError("One or more scenarios could not be found.", 404);
  }

  try {
    const { rows } = await query(
      `SELECT ${FULL_COLUMNS} FROM scenarios WHERE id = ANY($1::uuid[])`,
      [list]
    );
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

/** Verify the schema exists — used by the health/self-check tooling only. */
export async function countScenarios() {
  requireDatabase();
  const { rows } = await query("SELECT count(*)::int AS total FROM scenarios");
  return rows[0]?.total ?? 0;
}
