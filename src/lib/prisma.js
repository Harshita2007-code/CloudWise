// ============================================================================
// CloudWise — Prisma client singleton
// ============================================================================
// In development, Next.js hot-reloads code and can create MANY PrismaClient
// instances, which exhausts database connections. This singleton pattern
// reuses ONE client across reloads by caching it on `globalThis`.
//
// Usage anywhere in the app:
//     import { prisma } from "@/lib/prisma";
//     const scenarios = await prisma.scenario.findMany();
// ============================================================================

import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis;

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export default prisma;
