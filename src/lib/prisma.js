// ============================================================================
// CloudWise — Prisma client (lazy singleton)
// ----------------------------------------------------------------------------
// Two rules this file enforces:
//
//  1. NEVER pretend the database is connected. If DATABASE_URL is missing the
//     client is simply not created, and callers get `null` — the UI then tells
//     the user that scenario storage is not configured.
//
//  2. Reuse ONE client. Next.js hot-reloads code in development and would
//     otherwise create many PrismaClient instances and exhaust connections, so
//     the instance is cached on globalThis.
//
// Usage:
//     import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";
//     const db = getPrisma();
//     if (!db) return { configured: false, scenarios: [] };
//     const rows = await db.scenario.findMany();
// ============================================================================

import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis;

/** True when a database connection string is present. */
export function isDatabaseConfigured() {
  const url = process.env.DATABASE_URL;
  return Boolean(url && url.trim().length > 0);
}

/** Return the shared Prisma client, or null when no database is configured. */
export function getPrisma() {
  if (!isDatabaseConfigured()) return null;
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = new PrismaClient();
  }
  return globalForPrisma.prisma;
}

/** Convenience export for scripts that already know a database exists. */
export default getPrisma;
