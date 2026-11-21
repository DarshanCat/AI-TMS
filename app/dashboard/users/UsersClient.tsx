"use client";

import { useState } from "react";
import type { UserRow } from "./page";

export default function UsersClient({
  initialUsers,
  currentAdminEmail,
  currentUserRole = "admin",
  isReadOnly = false,
  isSuperAdmin = false,
}: {
  initialUsers: UserRow[];
  currentAdminEmail: string;
  currentUserRole?: string;
  isReadOnly?: boolean;
  isSuperAdmin?: boolean;
}) {
  const [users, setUsers] = useState<UserRow[]>(initialUsers);
  const [q, setQ] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  // Add User Form State
  const [newEmail, setNewEmail] = useState("");
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState("operator");
  const [newPassword, setNewPassword] = useState("Vijay@123");

  const filtered = users.filter((u) => {
    const s = q.trim().toLowerCase();
    if (!s) return true;
    return u.email.toLowerCase().includes(s) || u.name.toLowerCase().includes(s);
  });

  const pendingCount = users.filter((u) => !u.is_active).length;
  const activeCount = users.filter((u) => u.is_active).length;

  async function toggleActive(u: UserRow) {
    if (isReadOnly) return;
    setBusy(true);
    setMsg(null);
    try {
      const nextActive = !u.is_active;
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: u.id, email: u.email, is_active: nextActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update user");

      setUsers((prev) =>
        prev.map((item) => (item.id === u.id ? { ...item, is_active: nextActive } : item))
      );
      setMsg({
        ok: true,
        text: nextActive
          ? `Access granted to ${u.email}. They can now log in!`
          : `Access revoked for ${u.email}.`,
      });
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function changeRole(u: UserRow, nextRole: string) {
    if (isReadOnly) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: u.id, email: u.email, role: nextRole }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to change role");

      setUsers((prev) =>
        prev.map((item) => (item.id === u.id ? { ...item, role: nextRole } : item))
      );
      setMsg({ ok: true, text: `Role for ${u.email} changed to ${nextRole.toUpperCase()}.` });
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function deleteUser(u: UserRow) {
    if (isReadOnly) return;
    if (!confirm(`Are you sure you want to permanently delete user ${u.email}?`)) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/admin/users?id=${encodeURIComponent(u.id)}&email=${encodeURIComponent(u.email)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete user");

      setUsers((prev) => prev.filter((item) => item.id !== u.id));
      setMsg({ ok: true, text: `User ${u.email} deleted.` });
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleAddUser(e: React.FormEvent) {
    e.preventDefault();
    if (!newEmail.trim()) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: newEmail.trim(),
          name: newName.trim(),
          role: newRole,
          password: newPassword,
          is_active: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add user");

      setUsers((prev) => [data.user, ...prev]);
      setShowAddModal(false);
      setNewEmail("");
      setNewName("");
      setMsg({ ok: true, text: `User ${newEmail} created and granted immediate access!` });
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {/* Top metric cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14, marginBottom: 20 }}>
        <div className="panel" style={{ padding: "16px 20px" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#6c7a89", textTransform: "uppercase" }}>Total Users</div>
          <div style={{ fontSize: 26, fontWeight: 800, marginTop: 4, color: "#1e4e5c" }}>{users.length}</div>
        </div>
        <div className="panel" style={{ padding: "16px 20px" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#6c7a89", textTransform: "uppercase" }}>Active Users</div>
          <div style={{ fontSize: 26, fontWeight: 800, marginTop: 4, color: "#2e7d5b" }}>{activeCount}</div>
        </div>
        <div className="panel" style={{ padding: "16px 20px", borderLeft: pendingCount > 0 ? "4px solid #f39c12" : undefined }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#6c7a89", textTransform: "uppercase" }}>Pending Approval</div>
          <div style={{ fontSize: 26, fontWeight: 800, marginTop: 4, color: pendingCount > 0 ? "#d35400" : "#7f8c8d" }}>
            {pendingCount}
          </div>
        </div>
      </div>

      {/* Alert Banner */}
      {msg && (
        <div style={{
          padding: "10px 16px",
          marginBottom: 16,
          borderRadius: 6,
          fontSize: 13,
          background: msg.ok ? "#d4edda" : "#f8d7da",
          color: msg.ok ? "#155724" : "#721c24",
          border: `1px solid ${msg.ok ? "#c3e6cb" : "#f5c6cb"}`
        }}>
          {msg.text}
        </div>
      )}

      {/* Toolbar */}
      <div className="toolbar" style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 14 }}>
        <input
          className="input"
          placeholder="Search by name or email…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          style={{ maxWidth: 320 }}
        />
        <div style={{ flex: 1 }} />
        {!isReadOnly && (
          <button
            onClick={() => setShowAddModal(true)}
            style={{
              background: "#1e4e5c",
              color: "#fff",
              border: "none",
              borderRadius: 6,
              padding: "8px 16px",
              fontWeight: 700,
              fontSize: 13,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 6
            }}
          >
            <span>+</span> Add / Pre-Approve User
          </button>
        )}
      </div>

      {/* Users Table */}
      <div className="panel" style={{ overflow: "auto" }}>
        <table className="tbl" style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th>User</th>
              <th>Role</th>
              <th>Status</th>
              <th>Registered</th>
              <th>Last Sign In</th>
              <th style={{ textAlign: "right" }}>Access Control</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((u) => {
              const isSelf = u.email.toLowerCase() === currentAdminEmail.toLowerCase();
              const isTargetSuperAdmin = u.role === "super_admin";
              const isTargetAdmin = u.role === "admin";
              // Only Super Admin can change another Admin's or Super Admin's role, revoke access, or delete them
              const canModifyTarget = isSuperAdmin || (!isTargetAdmin && !isTargetSuperAdmin);

              return (
                <tr key={u.id} style={{ background: !u.is_active ? "rgba(255, 243, 205, 0.3)" : undefined }}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{u.name || "—"}</div>
                    <div style={{ fontSize: 12, color: "#6c7a89" }}>{u.email}</div>
                  </td>
                  <td>
                    {u.role === "super_admin" ? (
                      <span style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                        padding: "3px 10px",
                        borderRadius: 12,
                        fontSize: 11,
                        fontWeight: 800,
                        textTransform: "uppercase",
                        letterSpacing: "0.5px",
                        background: "linear-gradient(135deg, #7c3aed 0%, #4f46e5 100%)",
                        color: "#fff",
                        boxShadow: "0 2px 6px rgba(124, 58, 237, 0.3)",
                      }}>
                        SUPER ADMIN 👑
                      </span>
                    ) : (
                      <span style={{
                        display: "inline-block",
                        padding: "2px 8px",
                        borderRadius: 12,
                        fontSize: 11,
                        fontWeight: 700,
                        textTransform: "uppercase",
                        background: u.role === "admin" ? "#e8eaf6" : u.role === "viewer" ? "#e0f2fe" : "#f0f4f8",
                        color: u.role === "admin" ? "#283593" : u.role === "viewer" ? "#0369a1" : "#475569",
                        border: `1px solid ${u.role === "admin" ? "#c5cae9" : u.role === "viewer" ? "#bae6fd" : "#cbd5e1"}`
                      }}>
                        {u.role}
                      </span>
                    )}
                  </td>
                  <td>
                    {u.is_active ? (
                      <span style={{ color: "#2e7d5b", fontWeight: 700, fontSize: 12, display: "flex", alignItems: "center", gap: 5 }}>
                        <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#2e7d5b" }} />
                        Active
                      </span>
                    ) : (
                      <span style={{ color: "#d35400", fontWeight: 700, fontSize: 12, display: "flex", alignItems: "center", gap: 5 }}>
                        <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#e67e22" }} />
                        Pending Approval
                      </span>
                    )}
                  </td>
                  <td style={{ fontSize: 12, color: "#6c7a89" }}>
                    {new Date(u.created_at).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
                  </td>
                  <td style={{ fontSize: 12, color: "#6c7a89" }}>
                    {u.last_sign_in
                      ? new Date(u.last_sign_in).toLocaleDateString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })
                      : "Never"}
                  </td>
                  <td style={{ textAlign: "right" }}>
                    {isReadOnly ? (
                      <span className="muted" style={{ fontSize: 12 }}>View Only</span>
                    ) : (
                      <div style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
                        {/* Grant / Revoke Access Button */}
                        {!u.is_active ? (
                          canModifyTarget ? (
                            <button
                              disabled={busy}
                              onClick={() => toggleActive(u)}
                              style={{
                                background: "#2e7d5b",
                                color: "#fff",
                                border: "none",
                                borderRadius: 4,
                                padding: "5px 12px",
                                fontSize: 12,
                                fontWeight: 700,
                                cursor: busy ? "not-allowed" : "pointer",
                              }}
                            >
                              ✓ Grant Access
                            </button>
                          ) : null
                        ) : (
                          !isSelf && canModifyTarget && (
                            <button
                              disabled={busy}
                              onClick={() => toggleActive(u)}
                              style={{
                                background: "transparent",
                                color: "#c0392b",
                                border: "1px solid #e74c3c",
                                borderRadius: 4,
                                padding: "4px 10px",
                                fontSize: 12,
                                fontWeight: 600,
                                cursor: busy ? "not-allowed" : "pointer",
                              }}
                            >
                              Revoke Access
                            </button>
                          )
                        )}

                        {/* Role Select Dropdown */}
                        {!isSelf && canModifyTarget ? (
                          <select
                            disabled={busy}
                            value={u.role}
                            onChange={(e) => changeRole(u, e.target.value)}
                            style={{
                              padding: "4px 8px",
                              fontSize: 11,
                              borderRadius: 4,
                              border: "1px solid #b4c7cc",
                              background: "#fff",
                              cursor: busy ? "not-allowed" : "pointer",
                              fontWeight: 600,
                              color: "#1e4e5c"
                            }}
                          >
                            <option value="operator">Operator</option>
                            <option value="viewer">Viewer (Read-only)</option>
                            <option value="manager">Manager (PR & Inward)</option>
                            <option value="plant_head">Plant Head 🏭 (PR Approval)</option>
                            <option value="accounts">Accounts 💳 (PO & Payment)</option>
                            <option value="stores">Stores 📦 (GRN Inward)</option>
                            <option value="tms_manager">TMS Manager 🔬 (QA Sign-off)</option>
                            <option value="engineer">Engineer ⚡ (Laser Engraving)</option>
                            <option value="ceo">CEO / MD 👔 (PO Approval)</option>
                            <option value="admin">Admin 🛠️</option>
                            {isSuperAdmin && (
                              <option value="super_admin">Super Admin 👑 (CEO / MD)</option>
                            )}
                          </select>
                        ) : !isSelf && !canModifyTarget ? (
                          <span style={{ fontSize: 11, color: "#888", fontStyle: "italic", padding: "4px 8px" }}>
                            Protected
                          </span>
                        ) : null}

                        {/* Delete User */}
                        {!isSelf && canModifyTarget && (
                          <button
                            disabled={busy}
                            onClick={() => deleteUser(u)}
                            title="Delete user"
                            style={{
                              background: "transparent",
                              border: "1px solid #ffccd2",
                              color: "#e74c3c",
                              borderRadius: 4,
                              padding: "4px 8px",
                              fontSize: 11,
                              cursor: busy ? "not-allowed" : "pointer",
                            }}
                          >
                            🗑️
                          </button>
                        )}

                        {isSelf && (
                          <span style={{ fontSize: 11, color: isSuperAdmin ? "#7c3aed" : "#888", fontWeight: isSuperAdmin ? 700 : 400, fontStyle: isSuperAdmin ? "normal" : "italic", padding: "4px 8px" }}>
                            {isSuperAdmin ? "★ Super Admin (You)" : "(You)"}
                          </span>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} style={{ textAlign: "center", padding: 24, color: "#888" }}>
                  No users match the search criteria.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Add User Modal */}
      {showAddModal && (
        <div style={{
          position: "fixed",
          inset: 0,
          background: "rgba(0,0,0,0.5)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 1000,
        }}>
          <div style={{
            background: "#fff",
            borderRadius: 8,
            padding: 24,
            width: 420,
            maxWidth: "90vw",
            boxShadow: "0 10px 25px rgba(0,0,0,0.2)"
          }}>
            <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 4 }}>Add & Pre-Approve User</h2>
            <p style={{ fontSize: 12, color: "#6c7a89", marginBottom: 16 }}>
              Pre-approved users will immediately be granted access to sign in.
            </p>

            <form onSubmit={handleAddUser}>
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Full Name</label>
                <input
                  required
                  className="input"
                  style={{ width: "100%" }}
                  placeholder="e.g. Anand Sharma"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                />
              </div>

              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Company Email</label>
                <input
                  required
                  type="email"
                  className="input"
                  style={{ width: "100%" }}
                  placeholder="e.g. user@vijayspheroidals.com or user@vijayspheroidals.onmicrosoft.com"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                />
              </div>

              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Role</label>
                <select
                  className="select"
                  style={{ width: "100%" }}
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                >
                  <option value="operator">Operator (Issue, Receive, Inward, Scrap, Regrind entries)</option>
                  <option value="viewer">Viewer (Read-only access)</option>
                  <option value="manager">Manager (Raise PR, Verify Inward & Master)</option>
                  <option value="plant_head">Plant Head 🏭 (PR Requisition Approval Authority)</option>
                  <option value="accounts">Accounts Team 💳 (PO Creation, Order Placement, Payment Record)</option>
                  <option value="stores">Stores Team 📦 (Goods Receipt Note / Inward Consignments)</option>
                  <option value="tms_manager">TMS Manager 🔬 (Technical QA & Dimensions Inspection)</option>
                  <option value="engineer">Engineer ⚡ (Shank Laser Engraving & Master Inward)</option>
                  <option value="admin">Admin 🛠️ (Full administrative access)</option>
                  {isSuperAdmin && (
                    <option value="super_admin">Super Admin 👑 (CEO / MD / Unrestricted Console Access)</option>
                  )}
                </select>
              </div>

              <div style={{ marginBottom: 18 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Initial Password</label>
                <input
                  required
                  type="text"
                  className="input"
                  style={{ width: "100%" }}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                <span style={{ fontSize: 11, color: "#888" }}>User can change this after first sign in.</span>
              </div>

              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  style={{
                    background: "#f0f4f8",
                    color: "#333",
                    border: "1px solid #ccc",
                    borderRadius: 6,
                    padding: "8px 16px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  style={{
                    background: "#1e4e5c",
                    color: "#fff",
                    border: "none",
                    borderRadius: 6,
                    padding: "8px 18px",
                    fontWeight: 700,
                    cursor: busy ? "not-allowed" : "pointer",
                  }}
                >
                  {busy ? "Saving..." : "Create & Grant Access"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
