import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import {
  createSessionToken,
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
} from "@/lib/session";

export const runtime = "nodejs";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function json(body, status = 200) {
  const response = NextResponse.json(body, { status });
  response.headers.set("Cache-Control", "no-store, max-age=0");
  return response;
}

// Hashing first gives both values a fixed length for timingSafeEqual.
function safeEqual(value, expected) {
  const left = createHash("sha256").update(value).digest();
  const right = createHash("sha256").update(expected).digest();
  return timingSafeEqual(left, right);
}

export async function POST(request) {
  let body;

  try {
    body = await request.json();
  } catch {
    return json(
      { success: false, error: "Request body must be valid JSON." },
      400
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return json(
      { success: false, error: "Request body must be a JSON object." },
      400
    );
  }

  const email =
    typeof body.email === "string"
      ? body.email.trim().toLowerCase()
      : "";
  const password = typeof body.password === "string" ? body.password : "";
  const errors = {};

  if (!email) {
    errors.email = "Email is required.";
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = "Enter a valid email address.";
  }

  if (!password) {
    errors.password = "Password is required.";
  }

  if (Object.keys(errors).length > 0) {
    return json(
      {
        success: false,
        error: "Please correct the highlighted fields.",
        errors,
      },
      400
    );
  }

  const expectedEmail =
    process.env.DEMO_USER_EMAIL?.trim().toLowerCase() ?? "";
  const expectedPassword = process.env.DEMO_USER_PASSWORD ?? "";
  const sessionSecret = process.env.SESSION_SECRET ?? "";

  if (
    !EMAIL_PATTERN.test(expectedEmail) ||
    !expectedPassword ||
    sessionSecret.length < 32
  ) {
    console.error(
      "[auth] Demo login environment variables are missing or invalid."
    );

    return json(
      {
        success: false,
        error:
          "Demo login is not configured. Please contact the evaluator.",
      },
      503
    );
  }

  const emailMatches = safeEqual(email, expectedEmail);
  const passwordMatches = safeEqual(password, expectedPassword);

  if (!emailMatches || !passwordMatches) {
    return json(
      { success: false, error: "Invalid email or password." },
      401
    );
  }

  try {
    const token = await createSessionToken();
    const response = json({
      success: true,
      data: { authenticated: true },
    });

    response.cookies.set({
      name: SESSION_COOKIE,
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
      expires: new Date(
        Date.now() + SESSION_MAX_AGE_SECONDS * 1000
      ),
    });

    return response;
  } catch (error) {
    console.error(
      "[auth] Could not create session:",
      error instanceof Error ? error.message : "unknown error"
    );

    return json(
      {
        success: false,
        error: "Could not create a session. Please try again.",
      },
      500
    );
  }
}