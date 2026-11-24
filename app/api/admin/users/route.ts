import { NextResponse } from "next/server";
import { getCurrentUser, hashPassword } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";

async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user || user.role !== "super_admin") {
    return null;
  }
  return user;
}

// 1. LIST USERS
export async function GET() {
  try {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized: Admin access required." }, { status: 403 });
    }

    const users = await query(`
      SELECT id, email, name, role, is_active, created_at, last_sign_in
      FROM app_users
      ORDER BY created_at DESC
    `);

    return NextResponse.json({ users });
  } catch (err: any) {
    console.error("List users error:", err);
    return NextResponse.json({ error: err.message || "Failed to list users." }, { status: 500 });
  }
}

// 2. CREATE / PRE-APPROVE USER
export async function POST(req: Request) {
  try {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized: Admin access required." }, { status: 403 });
    }

    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const name = String(body.name || "").trim() || email.split("@")[0].replace(/[._]/g, " ");
    const isSuperAdmin = admin.role === "super_admin";
    const allowedRoles = [
      "operator",
      "viewer",
      "admin",
      "super_admin",
      "plant_head",
      "accounts",
      "stores",
      "tms_manager",
      "manager",
      "engineer",
      "ceo",
      "md",
    ];
    let role = allowedRoles.includes(body.role) ? body.role : "operator";
    if (role === "super_admin" && !isSuperAdmin) {
      role = "admin";
    }
    const password = String(body.password || "Vijay@123").trim();
    const is_active = body.is_active !== undefined ? Boolean(body.is_active) : true;

    if (!email) {
      return NextResponse.json({ error: "Email is required." }, { status: 400 });
    }

    const pHash = hashPassword(password);

    const rows = await query(`
      INSERT INTO app_users (email, name, password_hash, role, is_active, created_at)
      VALUES ($1, $2, $3, $4, $5, NOW())
      ON CONFLICT (email) DO UPDATE SET
        name = EXCLUDED.name,
        role = EXCLUDED.role,
        is_active = EXCLUDED.is_active
      RETURNING id, email, name, role, is_active, created_at
    `, [email, name, pHash, role, is_active]);

    return NextResponse.json({ ok: true, user: rows[0], message: `User ${email} created successfully.` });
  } catch (err: any) {
    console.error("Create user error:", err);
    return NextResponse.json({ error: err.message || "Failed to create user." }, { status: 500 });
  }
}

// 3. UPDATE ACCESS / ROLE
export async function PATCH(req: Request) {
  try {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized: Admin access required." }, { status: 403 });
    }

    const isSuperAdmin = admin.role === "super_admin";
    const body = await req.json();
    const id = String(body.id || "").trim();
    const email = String(body.email || "").trim().toLowerCase();

    if (!id && !email) {
      return NextResponse.json({ error: "User ID or Email is required." }, { status: 400 });
    }

    // Fetch target user to check permissions
    const targetUser = await queryOne<{ id: string; email: string; role: string }>(
      id
        ? "SELECT id, email, role FROM app_users WHERE id = $1"
        : "SELECT id, email, role FROM app_users WHERE LOWER(email) = LOWER($1)",
      [id || email]
    );

    if (!targetUser) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const isTargetSelf = targetUser.email.toLowerCase() === admin.email.toLowerCase();

    // Prevent deactivating own account
    if (isTargetSelf && body.is_active === false) {
      return NextResponse.json({ error: "You cannot deactivate your own account." }, { status: 400 });
    }

    // Role changing rules:
    // Only a Super Admin can change someone's role to/from Admin or Super Admin,
    // or modify an Admin or Super Admin account.
    if ((targetUser.role === "admin" || targetUser.role === "super_admin") && !isSuperAdmin && !isTargetSelf) {
      return NextResponse.json({
        error: "Permission Denied: Only a Super Admin can modify an Administrator account or change their role.",
      }, { status: 403 });
    }

    if (body.role !== undefined) {
      if ((body.role === "admin" || body.role === "super_admin") && !isSuperAdmin) {
        return NextResponse.json({
          error: "Permission Denied: Only a Super Admin can assign Admin or Super Admin roles.",
        }, { status: 403 });
      }
    }

    const updates: string[] = [];
    const params: any[] = [];

    if (body.is_active !== undefined) {
      params.push(Boolean(body.is_active));
      updates.push(`is_active = $${params.length}`);
    }

    if (body.role !== undefined) {
      const allowedRoles = [
        "operator",
        "viewer",
        "admin",
        "super_admin",
        "plant_head",
        "accounts",
        "stores",
        "tms_manager",
        "manager",
        "engineer",
        "ceo",
        "md",
      ];
      let nextRole = allowedRoles.includes(body.role) ? body.role : "operator";
      if (nextRole === "super_admin" && !isSuperAdmin) {
        nextRole = "admin";
      }
      params.push(nextRole);
      updates.push(`role = $${params.length}`);
    }

    if (body.password) {
      const pHash = hashPassword(String(body.password));
      params.push(pHash);
      updates.push(`password_hash = $${params.length}`);
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: "No fields to update." }, { status: 400 });
    }

    let sql = `UPDATE app_users SET ${updates.join(", ")} WHERE id = $${params.length + 1} RETURNING id, email, name, role, is_active`;
    params.push(targetUser.id);

    const rows = await query(sql, params);
    if (rows.length === 0) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    return NextResponse.json({ ok: true, user: rows[0], message: "User updated successfully." });
  } catch (err: any) {
    console.error("Update user error:", err);
    return NextResponse.json({ error: err.message || "Failed to update user." }, { status: 500 });
  }
}

// 4. DELETE USER
export async function DELETE(req: Request) {
  try {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized: Admin access required." }, { status: 403 });
    }

    const isSuperAdmin = admin.role === "super_admin";
    const { searchParams } = new URL(req.url);
    const id = String(searchParams.get("id") || "").trim();
    const email = String(searchParams.get("email") || "").trim().toLowerCase();

    if (!id && !email) {
      return NextResponse.json({ error: "User ID or Email is required." }, { status: 400 });
    }

    const targetUser = await queryOne<{ id: string; email: string; role: string }>(
      id
        ? "SELECT id, email, role FROM app_users WHERE id = $1"
        : "SELECT id, email, role FROM app_users WHERE LOWER(email) = LOWER($1)",
      [id || email]
    );

    if (!targetUser) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    if (targetUser.email.toLowerCase() === admin.email.toLowerCase()) {
      return NextResponse.json({ error: "You cannot delete your own account." }, { status: 400 });
    }

    if ((targetUser.role === "admin" || targetUser.role === "super_admin") && !isSuperAdmin) {
      return NextResponse.json({
        error: "Permission Denied: Only a Super Admin can delete an Administrator.",
      }, { status: 403 });
    }

    await query("DELETE FROM app_users WHERE id = $1", [targetUser.id]);
    return NextResponse.json({ ok: true, message: "User deleted successfully." });
  } catch (err: any) {
    console.error("Delete user error:", err);
    return NextResponse.json({ error: err.message || "Failed to delete user." }, { status: 500 });
  }
}
