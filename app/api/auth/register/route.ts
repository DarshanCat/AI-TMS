import { NextResponse } from "next/server";
import { queryOne, query } from "@/lib/db";
import { hashPassword, signSession, SESSION_COOKIE_NAME, isAllowedCompanyEmail } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const name = String(body.name || "").trim() || email.split("@")[0].replace(/[._]/g, " ");

    if (!isAllowedCompanyEmail(email)) {
      return NextResponse.json({ error: "Only @vijayspheroidals.com or @vijayspheroidals.onmicrosoft.com accounts can register." }, { status: 403 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: "Password must be at least 6 characters." }, { status: 400 });
    }

    const pHash = hashPassword(password);
    const isFirstAdmin = email === "data.analyst@vijayspheroidals.com" || email.includes("admin");
    const role = isFirstAdmin ? "admin" : "operator";
    const isActive = isFirstAdmin ? true : false; // Non-admin accounts require admin approval

    const rows = await query<{
      id: string;
      email: string;
      name: string;
      role: string;
      is_active: boolean;
    }>(`
      INSERT INTO app_users (email, name, password_hash, role, is_active, created_at)
      VALUES ($1, $2, $3, $4, $5, NOW())
      ON CONFLICT (email) DO UPDATE SET
        password_hash = EXCLUDED.password_hash,
        name = COALESCE(NULLIF(EXCLUDED.name, ''), app_users.name)
      RETURNING id, email, name, role, is_active
    `, [email, name, pHash, role, isActive]);

    const user = rows[0];

    // If account requires approval, do not set cookie yet and return informative message
    if (!user.is_active) {
      return NextResponse.json({
        ok: true,
        pendingApproval: true,
        message: "Account created! Your account is pending administrator approval before you can sign in.",
      });
    }

    // Active admin account gets immediate session
    const sessionToken = signSession({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    const res = NextResponse.json({
      ok: true,
      pendingApproval: false,
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    });

    res.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30, // 30 days
    });

    return res;
  } catch (err: any) {
    console.error("Register error:", err);
    return NextResponse.json({ error: err.message || "Failed to create account." }, { status: 500 });
  }
}
