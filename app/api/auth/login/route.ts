import { NextResponse } from "next/server";
import { queryOne, query } from "@/lib/db";
import { hashPassword, verifyPassword, signSession, SESSION_COOKIE_NAME, isAllowedCompanyEmail } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
    }

    if (!isAllowedCompanyEmail(email)) {
      return NextResponse.json({ error: "Only @vijayspheroidals.com or @vijayspheroidals.onmicrosoft.com accounts are allowed." }, { status: 403 });
    }

    let user = await queryOne<{
      id: string;
      email: string;
      name: string;
      password_hash: string | null;
      role: string;
      is_active: boolean;
    }>("SELECT id, email, name, password_hash, role, is_active FROM app_users WHERE LOWER(email) = LOWER($1)", [email]);

    if (!user) {
      // Allow primary admin auto-provision
      if (email === "data.analyst@vijayspheroidals.com" || email.includes("admin")) {
        const pHash = hashPassword(password);
        const name = email.split("@")[0].replace(/[._]/g, " ");

        const rows = await query<{
          id: string;
          email: string;
          name: string;
          role: string;
        }>(`
          INSERT INTO app_users (email, name, password_hash, role, is_active, last_sign_in)
          VALUES ($1, $2, $3, 'admin', TRUE, NOW())
          RETURNING id, email, name, role
        `, [email, name, pHash]);

        user = { ...rows[0], password_hash: pHash, is_active: true };
      } else {
        return NextResponse.json({
          error: "Account not found. Please click 'Create one' below to register, and an administrator will grant your access.",
        }, { status: 404 });
      }
    } else {
      if (!user.is_active) {
        return NextResponse.json({
          error: "Access Pending: Your account is awaiting administrator approval. Please contact the administrator (data.analyst@vijayspheroidals.com) for access.",
        }, { status: 403 });
      }

      // If user has no password set yet (e.g. seeded initial account), set the password now
      if (!user.password_hash) {
        const pHash = hashPassword(password);
        await query("UPDATE app_users SET password_hash = $1, last_sign_in = NOW() WHERE id = $2", [pHash, user.id]);
      } else {
        const ok = verifyPassword(password, user.password_hash);
        if (!ok) {
          return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
        }
        await query("UPDATE app_users SET last_sign_in = NOW() WHERE id = $1", [user.id]);
      }
    }

    const sessionToken = signSession({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    const res = NextResponse.json({
      ok: true,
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
    console.error("Login error:", err);
    return NextResponse.json({ error: err.message || "Failed to sign in." }, { status: 500 });
  }
}
