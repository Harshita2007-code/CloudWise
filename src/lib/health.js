// ============================================================================
// CloudWise — health payload (single implementation)
// ----------------------------------------------------------------------------
// Both `GET /health` (the mandatory endpoint) and `GET /api/health` return this
// exact object, built here once so the two routes can never drift apart.
//
//   {
//     "success": true,
//     "service": "cloudwise-api",
//     "status": "healthy",
//     "problem": 2,
//     "commit": "<actual git commit hash>"
//   }
//
// The commit hash is NEVER hard-coded:
//   1. On Vercel, the VERCEL_GIT_COMMIT_SHA environment variable is used.
//   2. Locally, the real hash is read from the .git directory.
//   3. If neither is available, "unknown" is returned (honest fallback).
// ============================================================================

import fs from "fs";
import path from "path";

/**
 * Resolve the current git commit hash without hard-coding anything.
 * @returns {string} commit hash, or "unknown" if it cannot be determined.
 */
export function getGitCommit() {
  // 1) Deployment environments (Vercel sets VERCEL_GIT_COMMIT_SHA).
  const fromEnv =
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.GIT_COMMIT_SHA ||
    process.env.COMMIT_SHA;
  if (fromEnv) return fromEnv;

  // 2) Local development: read the hash from the .git directory.
  try {
    const gitDir = path.join(process.cwd(), ".git");
    const head = fs.readFileSync(path.join(gitDir, "HEAD"), "utf8").trim();

    if (head.startsWith("ref:")) {
      const ref = head.slice("ref:".length).trim();
      const refPath = path.join(gitDir, ref);
      if (fs.existsSync(refPath)) {
        return fs.readFileSync(refPath, "utf8").trim();
      }
      // Fallback: look inside packed-refs (used after `git gc` / clones).
      const packedRefs = fs.readFileSync(path.join(gitDir, "packed-refs"), "utf8");
      for (const line of packedRefs.split("\n")) {
        if (line.endsWith(` ${ref}`)) return line.split(" ")[0];
      }
    } else if (head) {
      // Detached HEAD — HEAD itself contains the hash.
      return head;
    }
  } catch {
    // .git not available (e.g. serverless runtime) — fall through.
  }

  // 3) Honest fallback.
  return "unknown";
}

/** Build the health payload. Shape is fixed — every field is required. */
export function buildHealthPayload() {
  return {
    success: true,
    service: "cloudwise-api",
    status: "healthy",
    problem: 2,
    commit: getGitCommit(),
  };
}
