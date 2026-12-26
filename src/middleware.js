import { NextResponse } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session";

const PUBLIC_API_PATHS = new Set([
  "/api/health",
  "/api/estimate",
  // Existing compatibility alias for the public estimate endpoint.
  "/api/cost-estimate",
]);

const PRIVATE_PAGE_PREFIXES = [
  "/workspace",
  "/dashboard",
  "/scenarios",
];

function matches(pathname, prefix) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}


/**
 * Existing internal-ID detail pages are public read-only compatibility routes.
 * The list and comparison routes are explicitly excluded.
 */
function isInternalScenarioPage(pathname) {
  if (matches(pathname, "/scenario")) return true;

  const match = /^\/scenarios\/([^/]+)$/.exec(pathname);
  return Boolean(
    match && !["compare", "s"].includes(match[1])
  );
}

/**
 * Only GET detail reads are public. PATCH, PUT, POST, and DELETE are not.
 */
function isInternalScenarioGet(pathname, method) {
  if (method !== "GET") return false;

  const match = /^\/api\/scenarios\/([^/]+)$/.exec(pathname);
  return Boolean(
    match && !["compare", "share"].includes(match[1])
  );
}

function isPublicRequest(pathname, method) {
  return (
    PUBLIC_API_PATHS.has(pathname) ||
    matches(pathname, "/api/auth") ||
    matches(pathname, "/api/scenarios/share") ||
    matches(pathname, "/scenarios/s") ||
    isInternalScenarioPage(pathname) ||
    isInternalScenarioGet(pathname, method)
  );
}

function unauthorizedApi() {
  const response = NextResponse.json(
    { success: false, error: "Authentication required." },
    { status: 401 }
  );

  response.headers.set("Cache-Control", "no-store, max-age=0");
  return response;
}

export async function middleware(request) {
  const { pathname } = request.nextUrl;

  // Public endpoints must work even when authentication is not configured.
  if (isPublicRequest(pathname, request.method)) {
    return NextResponse.next();
  }

  const session = await verifySessionToken(
    request.cookies.get(SESSION_COOKIE)?.value
  );

  if (pathname === "/login") {
    if (session) {
      const url = request.nextUrl.clone();
      url.pathname = "/workspace";
      url.search = "";
      return NextResponse.redirect(url);
    }

    return NextResponse.next();
  }

  const isPrivatePage = PRIVATE_PAGE_PREFIXES.some((prefix) =>
    matches(pathname, prefix)
  );

  if (isPrivatePage && !session) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  // Default-deny for non-public API routes. This includes scenario creation,
  // updates, deletion, lists, comparisons, and workspace calculation APIs.
  const isApiRequest =
    pathname === "/api" || pathname.startsWith("/api/");

  if (isApiRequest && !session) {
    return unauthorizedApi();
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/login",
    "/workspace/:path*",
    "/dashboard/:path*",
    "/scenarios/:path*",
    "/scenario/:path*",
    "/api/:path*",
  ],
};