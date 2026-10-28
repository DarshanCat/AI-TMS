import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth";

function getRedirectTarget(request: Request): string {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") || "https";
  const referer = request.headers.get("referer");
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");

  if (forwardedHost && !forwardedHost.startsWith("0.0.0.0") && !forwardedHost.startsWith("127.0.0.1")) {
    return `${forwardedProto}://${forwardedHost}/login`;
  }

  if (referer) {
    try {
      const refUrl = new URL(referer);
      if (!refUrl.hostname.startsWith("0.0.0.0") && !refUrl.hostname.startsWith("127.0.0.1")) {
        return `${refUrl.protocol}//${refUrl.host}/login`;
      }
    } catch {}
  }

  if (origin && !origin.includes("0.0.0.0") && !origin.includes("127.0.0.1")) {
    return `${origin}/login`;
  }

  if (host && !host.startsWith("0.0.0.0") && !host.startsWith("127.0.0.1")) {
    return `${forwardedProto}://${host}/login`;
  }

  return "/login";
}

export async function POST(request: Request) {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);

  const target = getRedirectTarget(request);

  const response = new NextResponse(null, {
    status: 303,
    headers: {
      Location: target,
    },
  });

  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    expires: new Date(0),
  });

  return response;
}

export async function GET(request: Request) {
  return POST(request);
}
