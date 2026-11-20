import crypto from "node:crypto";
import { cookies } from "next/headers";
import { query, queryOne } from "./db";

const SECRET = process.env.SESSION_SECRET || "ai-tms-vspl-cloudsql-secure-secret-2026";
export const SESSION_COOKIE_NAME = "ai_tms_session";

export interface SessionUser {
  id?: string;
  email: string;
  name?: string;
  role?: string;
}

export function isAllowedCompanyEmail(email: string): boolean {
  if (!email || !email.includes("@")) return false;
  const normalized = email.trim().toLowerCase();
  return (
    normalized.endsWith("@vijayspheroidals.com") ||
    normalized.endsWith("@vijayspheroidals.onmicrosoft.com") ||
    normalized.endsWith(".vijayspheroidals.com")
  );
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  try {
    const [salt, hash] = stored.split(":");
    if (!salt || !hash) return false;
    const computed = crypto.scryptSync(password, salt, 64).toString("hex");
    return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(computed, "hex"));
  } catch {
    return false;
  }
}

export function signSession(user: SessionUser): string {
  const payload = Buffer.from(JSON.stringify({ ...user, iat: Date.now() })).toString("base64url");
  const sig = crypto.createHmac("sha256", SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySession(token: string): SessionUser | null {
  if (!token || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  const expected = crypto.createHmac("sha256", SECRET).update(payload).digest("base64url");
  if (sig !== expected) return null;
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;
    const session = verifySession(token);
    if (!session || !session.email) return null;

    try {
      const liveUser = await queryOne<{ id: string; role: string; is_active: boolean; name: string }>(
        "SELECT id, role, is_active, name FROM app_users WHERE LOWER(email) = LOWER($1)",
        [session.email]
      );
      if (liveUser) {
        if (!liveUser.is_active) return null;
        return {
          ...session,
          id: liveUser.id || session.id,
          name: liveUser.name || session.name,
          role: liveUser.role || session.role,
        };
      }
    } catch {
      // Fallback to token if DB query fails temporarily
    }

    return session;
  } catch {
    return null;
  }
}
