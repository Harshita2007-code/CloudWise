// ============================================================================
// CloudWise — Neon PostgreSQL connection (serverless driver)
// ----------------------------------------------------------------------------
// This is the ONLY place that talks to the database. There is no ORM: every
// query in the app is plain, parameterised SQL written in
// `src/services/scenarioService.js`.
//
// Driver: @neondatabase/serverless
//   `neon()` talks to Neon over HTTPS (one round-trip per query, no TCP socket
//   to keep open). That is exactly what a Vercel serverless function needs:
//   a cold start does not have to open a connection, and there is no pool to
//   exhaust when many functions run at once.
//
// Two rules this file enforces:
//
//   1. NEVER pretend the database is connected. If DATABASE_URL is missing we
//      return `null` — callers then tell the user that storage is not
//      configured. No in-memory fake store, ever.
//
//   2. Reuse ONE client per process. Next.js hot-reloads modules in dev, so the
//      client is cached on globalThis (each client is stateless, but caching
//      avoids re-parsing the connection string on every request).
//
// Usage:
//     import { isDatabaseConfigured, getSql, query } from "@/lib/db";
//     const { rows } = await query("SELECT * FROM scenarios WHERE id = $1", [id]);
//
// `$1`, `$2`, … are placeholders. Values ALWAYS go in the second argument —
// never build SQL by joining strings, which is how SQL injection happens.
// ============================================================================

import { neon } from "@neondatabase/serverless";

const globalForDb = globalThis;

/** True when a Neon connection string is present in the environment. */
export function isDatabaseConfigured() {
  const url = process.env.DATABASE_URL;
  return Boolean(url && url.trim().length > 0);
}

/**
 * Return the shared Neon SQL client, or null when no database is configured.
 *
 * `fullResults: true` makes each call return `{ rows, rowCount, command }`
 * instead of bare rows, so an UPDATE/DELETE can report how many rows it hit.
 */
export function getSql() {
  if (!isDatabaseConfigured()) return null;
  if (!globalForDb.__cloudwiseSql) {
    globalForDb.__cloudwiseSql = neon(process.env.DATABASE_URL, { fullResults: true });
  }
  return globalForDb.__cloudwiseSql;
}

/** Error thrown when SQL is attempted without a configured DATABASE_URL. */
export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super(
      "Scenario storage is not configured. Add DATABASE_URL to your environment to save and load scenarios."
    );
    this.name = "DatabaseNotConfiguredError";
    this.code = "DB_NOT_CONFIGURED";
  }
}

/**
 * Run one parameterised query.
 *
 * @param {string} text — SQL containing $1, $2, … placeholders
 * @param {any[]} params — values for those placeholders (never string-concatenated)
 * @returns {Promise<{rows: object[], rowCount: number}>}
 */
export async function query(text, params = []) {
  const sql = getSql();
  if (!sql) throw new DatabaseNotConfiguredError();

  const result = await sql.query(text, params);
  return {
    rows: Array.isArray(result?.rows) ? result.rows : [],
    rowCount: typeof result?.rowCount === "number" ? result.rowCount : 0,
  };
}

/**
 * Live connection test — actually executes SQL against Neon.
 *
 * Returns { connected: true, serverVersion } only when the round-trip really
 * succeeded; anything else throws. Used by `npm run db:check`. Never call this
 * to "pretend" a connection exists elsewhere.
 */
export async function testConnection() {
  const { rows } = await query("SELECT 1 AS ok, current_setting('server_version') AS version");
  if (!rows[0] || Number(rows[0].ok) !== 1) {
    throw new Error("The database answered, but the test query returned an unexpected result.");
  }
  return { connected: true, serverVersion: rows[0].version ?? "unknown" };
}

export default getSql;
