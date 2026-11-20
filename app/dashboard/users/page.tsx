import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { query } from "@/lib/db";
import UsersClient from "./UsersClient";

export const dynamic = "force-dynamic";

export interface UserRow {
  id: string;
  email: string;
  name: string;
  role: string;
  is_active: boolean;
  created_at: string;
  last_sign_in: string | null;
}

export default async function UsersPage() {
  const currentUser = await getCurrentUser();
  if (!currentUser) redirect("/login");
  const isSuperAdmin = currentUser.role === "super_admin";
  const isAdmin = currentUser.role === "admin" || isSuperAdmin;
  if (!isAdmin && currentUser.role !== "viewer") {
    redirect("/dashboard/inbox"); // Operators cannot access user administration
  }
  const isReadOnly = currentUser.role === "viewer";

  const rawUsers = await query(`
    SELECT id, email, name, role, is_active, created_at, last_sign_in
    FROM app_users
    ORDER BY created_at DESC
  `);

  const users: UserRow[] = rawUsers.map((u) => ({
    id: u.id,
    email: u.email,
    name: u.name || "",
    role: u.role || "operator",
    is_active: Boolean(u.is_active),
    created_at: u.created_at ? new Date(u.created_at).toISOString() : new Date().toISOString(),
    last_sign_in: u.last_sign_in ? new Date(u.last_sign_in).toISOString() : null,
  }));

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <h1 className="page-title">User Access Management</h1>
        <p className="page-sub">
          Control which shop floor operators and staff can log in to AI-TMS, approve access requests, and assign roles.
        </p>
      </div>
      <UsersClient
        initialUsers={users}
        currentAdminEmail={currentUser.email}
        currentUserRole={currentUser.role}
        isReadOnly={isReadOnly}
        isSuperAdmin={isSuperAdmin}
      />
    </div>
  );
}
