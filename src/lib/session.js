import { SignJWT } from "jose/jwt/sign";
import { jwtVerify } from "jose/jwt/verify";

export const SESSION_COOKIE = "cloudwise_session";
export const SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;

const ISSUER = "cloudwise";
const AUDIENCE = "cloudwise-web";
const SUBJECT = "cloudwise-demo-evaluator";

function getSecret() {
  const value = process.env.SESSION_SECRET;

  if (!value || value.length < 32) {
    throw new Error("SESSION_SECRET must contain at least 32 characters.");
  }

  return new TextEncoder().encode(value);
}

export async function createSessionToken() {
  const now = Math.floor(Date.now() / 1000);

  return new SignJWT({ role: "evaluator" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(SUBJECT)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt(now)
    .setExpirationTime(now + SESSION_MAX_AGE_SECONDS)
    .sign(getSecret());
}

export async function verifySessionToken(token) {
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getSecret(), {
      algorithms: ["HS256"],
      issuer: ISSUER,
      audience: AUDIENCE,
    });

    if (payload.sub !== SUBJECT || payload.role !== "evaluator") {
      return null;
    }

    return { authenticated: true, role: "evaluator" };
  } catch {
    // Missing, malformed, expired, incorrectly signed, or unverifiable tokens
    // all fail closed as unauthenticated.
    return null;
  }
}