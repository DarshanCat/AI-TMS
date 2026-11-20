import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE_NAME = "ai_tms_session";

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const sessionToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;

  // Unauthenticated user attempting to access protected dashboard routes
  if (!sessionToken && path.startsWith("/dashboard")) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    return NextResponse.redirect(loginUrl);
  }

  // Already authenticated user visiting /login or /register
  if (sessionToken && (path === "/login" || path === "/register")) {
    const dashboardUrl = request.nextUrl.clone();
    dashboardUrl.pathname = "/dashboard";
    return NextResponse.redirect(dashboardUrl);
  }

  return NextResponse.next();
}

export const config = { matcher: ["/dashboard/:path*", "/login", "/register"] };
