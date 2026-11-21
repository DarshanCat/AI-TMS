"use client";

import React, { useState, useEffect } from "react";
import type { SessionUser } from "@/lib/auth";

interface NotificationDelivery {
  id: number;
  event_id: number;
  recipient_email: string;
  recipient_role: string | null;
  cc_emails: string[];
  subject: string;
  status: "PENDING" | "SENT" | "FAILED" | "RETRYING" | "SKIPPED";
  attempt_count: number;
  max_attempts: number;
  next_attempt_at: string | null;
  last_attempt_at: string | null;
  sent_at: string | null;
  provider_message_id: string | null;
  last_error: string | null;
  created_at: string;
  event_type: string;
  entity_type: string;
  entity_id: string;
  payload: Record<string, any>;
}

interface NotificationSetting {
  event_type: string;
  enabled: boolean;
  primary_roles: string[];
  specific_recipients: string[];
  cc_recipients: string[];
  description: string;
  updated_by?: string;
  updated_at?: string;
}

interface ConfigStatus {
  providerName: string;
  notificationsEnabled: boolean;
  senderEmail: string;
  fromName: string;
  hasClientId: boolean;
  hasRefreshToken: boolean;
}

export default function NotificationCenter({
  currentUser,
  isAdmin,
}: {
  currentUser: SessionUser;
  isAdmin: boolean;
}) {
  const [subTab, setSubTab] = useState<"HISTORY" | "SETTINGS">("HISTORY");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const [deliveries, setDeliveries] = useState<NotificationDelivery[]>([]);
  const [settings, setSettings] = useState<NotificationSetting[]>([]);
  const [configStatus, setConfigStatus] = useState<ConfigStatus | null>(null);

  // Filters
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [filterEvent, setFilterEvent] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Test Email Modal
  const [showTestModal, setShowTestModal] = useState(false);
  const [testTargetEmail, setTestTargetEmail] = useState(currentUser.email || "");
  const [testSending, setTestSending] = useState(false);

  // Settings edit modal
  const [editingSetting, setEditingSetting] = useState<NotificationSetting | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    fetchData();
  }, [filterStatus, filterEvent, searchQuery]);

  async function fetchData() {
    setLoading(true);
    try {
      const q = new URLSearchParams();
      if (filterStatus !== "ALL") q.set("status", filterStatus);
      if (filterEvent !== "ALL") q.set("event_type", filterEvent);
      if (searchQuery.trim()) q.set("search", searchQuery.trim());

      const res = await fetch(`/api/p2p/notifications?${q.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setDeliveries(data.deliveries || []);
        setSettings(data.settings || []);
        setConfigStatus(data.configStatus || null);
      } else {
        setMsg({ text: data.error || "Failed to load notifications", ok: false });
      }
    } catch (err: any) {
      setMsg({ text: err.message, ok: false });
    } finally {
      setLoading(false);
    }
  }

  async function handleSendTestEmail() {
    if (!testTargetEmail.trim()) return;
    setTestSending(true);
    setMsg(null);
    try {
      const res = await fetch("/api/p2p/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test_email", target_email: testTargetEmail.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        setMsg({ text: data.message || "Test email sent successfully!", ok: true });
        setShowTestModal(false);
        fetchData();
      } else {
        setMsg({ text: data.error || "Failed to send test email.", ok: false });
      }
    } catch (err: any) {
      setMsg({ text: err.message, ok: false });
    } finally {
      setTestSending(false);
    }
  }

  async function handleRetryDelivery(id: number) {
    setMsg(null);
    try {
      const res = await fetch("/api/p2p/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "retry_delivery", delivery_id: id }),
      });
      const data = await res.json();
      if (res.ok) {
        setMsg({ text: data.message || "Delivery re-queued successfully.", ok: true });
        fetchData();
      } else {
        setMsg({ text: data.error || "Failed to retry delivery.", ok: false });
      }
    } catch (err: any) {
      setMsg({ text: err.message, ok: false });
    }
  }

  async function handleSaveSetting(setting: NotificationSetting) {
    setSavingSettings(true);
    setMsg(null);
    try {
      const res = await fetch("/api/p2p/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(setting),
      });
      const data = await res.json();
      if (res.ok) {
        setMsg({ text: `Settings for ${setting.event_type} updated successfully!`, ok: true });
        setEditingSetting(null);
        fetchData();
      } else {
        setMsg({ text: data.error || "Failed to update setting.", ok: false });
      }
    } catch (err: any) {
      setMsg({ text: err.message, ok: false });
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleProcessOutbox() {
    setLoading(true);
    try {
      const res = await fetch("/api/p2p/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "process_outbox" }),
      });
      const data = await res.json();
      if (res.ok) {
        setMsg({
          text: `Outbox sweep complete: ${data.result?.processed || 0} processed (${data.result?.success || 0} succeeded).`,
          ok: true,
        });
        fetchData();
      } else {
        setMsg({ text: data.error || "Failed to process outbox.", ok: false });
      }
    } catch (err: any) {
      setMsg({ text: err.message, ok: false });
    } finally {
      setLoading(false);
    }
  }

  async function handleCheckReminders() {
    setLoading(true);
    try {
      const res = await fetch("/api/p2p/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "check_reminders" }),
      });
      const data = await res.json();
      if (res.ok) {
        setMsg({
          text: `Reminders check complete: ${data.result?.remindersSent || 0} reminders sent for ${data.result?.checkedCount || 0} pending POs.`,
          ok: true,
        });
        fetchData();
      } else {
        setMsg({ text: data.error || "Failed to check reminders.", ok: false });
      }
    } catch (err: any) {
      setMsg({ text: err.message, ok: false });
    } finally {
      setLoading(false);
    }
  }

  const statusBadgeColor: Record<string, string> = {
    SENT: "#059669",
    FAILED: "#dc2626",
    RETRYING: "#d97706",
    SKIPPED: "#64748b",
    PENDING: "#2563eb",
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* Alert Notification Message */}
      {msg && (
        <div
          style={{
            padding: "12px 16px",
            borderRadius: 6,
            background: msg.ok ? "#ecfdf5" : "#fef2f2",
            border: `1px solid ${msg.ok ? "#a7f3d0" : "#fecaca"}`,
            color: msg.ok ? "#065f46" : "#991b1b",
            fontSize: 14,
            fontWeight: 600,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span>{msg.text}</span>
          <button
            onClick={() => setMsg(null)}
            style={{ background: "none", border: "none", cursor: "pointer", fontWeight: 700, color: "inherit" }}
          >
            &times;
          </button>
        </div>
      )}

      {/* Configuration Status Card */}
      <div
        style={{
          background: "var(--panel, #1e293b)",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          borderRadius: 8,
          padding: "18px 20px",
          color: "#e2e8f0",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#fff" }}>
                P2P Automated Email Notification & Alert System
              </h3>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 800,
                  padding: "2px 8px",
                  borderRadius: 4,
                  textTransform: "uppercase",
                  background: configStatus?.notificationsEnabled ? "#059669" : "#d97706",
                  color: "#fff",
                }}
              >
                {configStatus?.notificationsEnabled ? "LIVE NOTIFICATIONS ACTIVE" : "SAFELY DISABLED (FLAG=OFF)"}
              </span>
            </div>
            <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 4 }}>
              Active Provider: <strong>{configStatus?.providerName || "mock"}</strong> • Sender Email:{" "}
              <strong>{configStatus?.senderEmail || "Not configured"}</strong> • Display Name:{" "}
              <strong>{configStatus?.fromName || "VSPL AI-TMS"}</strong>
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              onClick={() => setShowTestModal(true)}
              style={{
                padding: "8px 14px",
                background: "#0284c7",
                color: "#fff",
                border: "none",
                borderRadius: 6,
                fontWeight: 700,
                fontSize: 12,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              ✉ Send Test Email
            </button>
            <button
              onClick={handleProcessOutbox}
              disabled={loading}
              style={{
                padding: "8px 14px",
                background: "#334155",
                color: "#fff",
                border: "1px solid rgba(255,255,255,0.1)",
                borderRadius: 6,
                fontWeight: 600,
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              🔄 Sweep Outbox
            </button>
            <button
              onClick={handleCheckReminders}
              disabled={loading}
              style={{
                padding: "8px 14px",
                background: "#ea580c",
                color: "#fff",
                border: "none",
                borderRadius: 6,
                fontWeight: 700,
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              ⏰ Check CEO Reminders
            </button>
          </div>
        </div>
      </div>

      {/* Sub Tabs: History vs Event Settings */}
      <div style={{ display: "flex", gap: 8, borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
        <button
          onClick={() => setSubTab("HISTORY")}
          style={{
            padding: "8px 16px",
            background: "none",
            border: "none",
            borderBottom: subTab === "HISTORY" ? "2px solid #38bdf8" : "2px solid transparent",
            color: subTab === "HISTORY" ? "#38bdf8" : "#94a3b8",
            fontWeight: 700,
            fontSize: 13,
            cursor: "pointer",
          }}
        >
          Delivery Audit History ({deliveries.length})
        </button>
        <button
          onClick={() => setSubTab("SETTINGS")}
          style={{
            padding: "8px 16px",
            background: "none",
            border: "none",
            borderBottom: subTab === "SETTINGS" ? "2px solid #38bdf8" : "2px solid transparent",
            color: subTab === "SETTINGS" ? "#38bdf8" : "#94a3b8",
            fontWeight: 700,
            fontSize: 13,
            cursor: "pointer",
          }}
        >
          Event Routing & Recipients Configuration ({settings.length})
        </button>
      </div>

      {/* ==================================================================== */}
      {/* SUBTAB 1: DELIVERY AUDIT HISTORY */}
      {/* ==================================================================== */}
      {subTab === "HISTORY" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {/* Filter Bar */}
          <div
            style={{
              display: "flex",
              gap: 12,
              flexWrap: "wrap",
              background: "var(--panel, #1e293b)",
              padding: "12px 14px",
              borderRadius: 6,
              alignItems: "center",
            }}
          >
            <div>
              <label style={{ fontSize: 11, fontWeight: 700, color: "#94a3b8", display: "block", marginBottom: 4 }}>
                Status
              </label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                style={{
                  background: "#0f172a",
                  color: "#fff",
                  border: "1px solid rgba(255,255,255,0.15)",
                  padding: "6px 10px",
                  borderRadius: 4,
                  fontSize: 12,
                }}
              >
                <option value="ALL">All Statuses</option>
                <option value="SENT">SENT</option>
                <option value="FAILED">FAILED</option>
                <option value="RETRYING">RETRYING</option>
                <option value="SKIPPED">SKIPPED</option>
                <option value="PENDING">PENDING</option>
              </select>
            </div>

            <div>
              <label style={{ fontSize: 11, fontWeight: 700, color: "#94a3b8", display: "block", marginBottom: 4 }}>
                Event Type
              </label>
              <select
                value={filterEvent}
                onChange={(e) => setFilterEvent(e.target.value)}
                style={{
                  background: "#0f172a",
                  color: "#fff",
                  border: "1px solid rgba(255,255,255,0.15)",
                  padding: "6px 10px",
                  borderRadius: 4,
                  fontSize: 12,
                }}
              >
                <option value="ALL">All Event Types</option>
                <option value="PO_SUBMITTED_FOR_APPROVAL">PO Submitted (CEO Approval)</option>
                <option value="PO_APPROVED">PO Approved</option>
                <option value="PO_REJECTED">PO Rejected</option>
                <option value="PO_REMINDER">PO Reminder</option>
                <option value="PR_SUBMITTED">PR Submitted</option>
                <option value="PR_APPROVED">PR Approved</option>
                <option value="PR_REJECTED">PR Rejected</option>
                <option value="ORDER_PLACED">Order Placed</option>
                <option value="GOODS_RECEIVED">Goods Received (GRN)</option>
                <option value="PAYMENT_COMPLETED">Payment Completed</option>
                <option value="QA_COMPLETED">QA Completed</option>
                <option value="QA_REJECTED">QA Rejected</option>
                <option value="ENGRAVING_COMPLETED">Engraving Completed</option>
                <option value="MASTER_INWARD_COMPLETED">Master Inward</option>
                <option value="TEST_EMAIL">Test Email</option>
              </select>
            </div>

            <div style={{ flex: 1, minWidth: 200 }}>
              <label style={{ fontSize: 11, fontWeight: 700, color: "#94a3b8", display: "block", marginBottom: 4 }}>
                Search Recipient or PO/PR #
              </label>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search email, PO-2026-..., PR-2026-..."
                style={{
                  width: "100%",
                  background: "#0f172a",
                  color: "#fff",
                  border: "1px solid rgba(255,255,255,0.15)",
                  padding: "6px 10px",
                  borderRadius: 4,
                  fontSize: 12,
                }}
              />
            </div>

            <div style={{ alignSelf: "flex-end" }}>
              <button
                onClick={fetchData}
                style={{
                  background: "#334155",
                  color: "#fff",
                  border: "none",
                  padding: "6px 12px",
                  borderRadius: 4,
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Refresh
              </button>
            </div>
          </div>

          {/* Deliveries Table */}
          <div
            style={{
              overflowX: "auto",
              background: "var(--panel, #1e293b)",
              borderRadius: 6,
              border: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12, textAlign: "left", color: "#e2e8f0" }}>
              <thead>
                <tr style={{ background: "rgba(0,0,0,0.25)", borderBottom: "1px solid rgba(255,255,255,0.1)", color: "#94a3b8" }}>
                  <th style={{ padding: "10px 12px" }}>Delivery #</th>
                  <th style={{ padding: "10px 12px" }}>Event Type</th>
                  <th style={{ padding: "10px 12px" }}>Entity Ref</th>
                  <th style={{ padding: "10px 12px" }}>Recipient</th>
                  <th style={{ padding: "10px 12px" }}>Subject</th>
                  <th style={{ padding: "10px 12px" }}>Status</th>
                  <th style={{ padding: "10px 12px" }}>Attempts</th>
                  <th style={{ padding: "10px 12px" }}>Sent / Attempted</th>
                  <th style={{ padding: "10px 12px" }}>Details / Actions</th>
                </tr>
              </thead>
              <tbody>
                {deliveries.length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ padding: 24, textAlign: "center", color: "#94a3b8" }}>
                      No notification deliveries match the current filter.
                    </td>
                  </tr>
                ) : (
                  deliveries.map((d) => (
                    <tr key={d.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                      <td style={{ padding: "10px 12px", fontFamily: "monospace" }}>#{d.id}</td>
                      <td style={{ padding: "10px 12px" }}>
                        <span
                          style={{
                            padding: "2px 6px",
                            borderRadius: 4,
                            fontSize: 10,
                            fontWeight: 700,
                            background: d.event_type.includes("PO_SUBMITTED")
                              ? "#c2410c"
                              : d.event_type.includes("APPROVED")
                              ? "#065f46"
                              : "#334155",
                            color: "#fff",
                          }}
                        >
                          {d.event_type}
                        </span>
                      </td>
                      <td style={{ padding: "10px 12px", fontWeight: 700, color: "#38bdf8" }}>{d.entity_id}</td>
                      <td style={{ padding: "10px 12px" }}>
                        <div>{d.recipient_email}</div>
                        {d.recipient_role && (
                          <div style={{ fontSize: 10, color: "#94a3b8" }}>Role: {d.recipient_role}</div>
                        )}
                      </td>
                      <td style={{ padding: "10px 12px", maxWidth: 220, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {d.subject}
                      </td>
                      <td style={{ padding: "10px 12px" }}>
                        <span
                          style={{
                            padding: "3px 8px",
                            borderRadius: 4,
                            fontSize: 10,
                            fontWeight: 800,
                            background: statusBadgeColor[d.status] || "#475569",
                            color: "#fff",
                          }}
                        >
                          {d.status}
                        </span>
                      </td>
                      <td style={{ padding: "10px 12px" }}>
                        {d.attempt_count} / {d.max_attempts}
                      </td>
                      <td style={{ padding: "10px 12px", fontSize: 11, color: "#94a3b8" }}>
                        {d.sent_at ? new Date(d.sent_at).toLocaleString() : d.last_attempt_at ? new Date(d.last_attempt_at).toLocaleString() : "Pending"}
                      </td>
                      <td style={{ padding: "10px 12px" }}>
                        {d.last_error && (
                          <div style={{ fontSize: 10, color: "#f87171", marginBottom: 4, maxWidth: 160, overflow: "hidden", textOverflow: "ellipsis" }}>
                            {d.last_error}
                          </div>
                        )}
                        {["FAILED", "RETRYING", "SKIPPED"].includes(d.status) && (
                          <button
                            onClick={() => handleRetryDelivery(d.id)}
                            style={{
                              padding: "3px 8px",
                              fontSize: 10,
                              background: "#0284c7",
                              color: "#fff",
                              border: "none",
                              borderRadius: 4,
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            Retry Now
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* SUBTAB 2: EVENT ROUTING & SETTINGS CONFIGURATION */}
      {/* ==================================================================== */}
      {subTab === "SETTINGS" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div
            style={{
              overflowX: "auto",
              background: "var(--panel, #1e293b)",
              borderRadius: 6,
              border: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12, textAlign: "left", color: "#e2e8f0" }}>
              <thead>
                <tr style={{ background: "rgba(0,0,0,0.25)", borderBottom: "1px solid rgba(255,255,255,0.1)", color: "#94a3b8" }}>
                  <th style={{ padding: "10px 12px" }}>Event</th>
                  <th style={{ padding: "10px 12px" }}>Status</th>
                  <th style={{ padding: "10px 12px" }}>Primary Roles</th>
                  <th style={{ padding: "10px 12px" }}>Specific Email Recipients</th>
                  <th style={{ padding: "10px 12px" }}>CC Recipients</th>
                  <th style={{ padding: "10px 12px" }}>Description</th>
                  <th style={{ padding: "10px 12px" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {settings.map((s) => (
                  <tr key={s.event_type} style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                    <td style={{ padding: "10px 12px", fontWeight: 700 }}>
                      <span
                        style={{
                          padding: "3px 6px",
                          borderRadius: 4,
                          fontSize: 11,
                          background: s.event_type === "PO_SUBMITTED_FOR_APPROVAL" ? "#c2410c" : "#334155",
                          color: "#fff",
                        }}
                      >
                        {s.event_type}
                      </span>
                    </td>
                    <td style={{ padding: "10px 12px" }}>
                      <span
                        style={{
                          padding: "2px 7px",
                          borderRadius: 4,
                          fontSize: 10,
                          fontWeight: 800,
                          background: s.enabled ? "#059669" : "#64748b",
                          color: "#fff",
                        }}
                      >
                        {s.enabled ? "ENABLED" : "DISABLED"}
                      </span>
                    </td>
                    <td style={{ padding: "10px 12px" }}>
                      {s.primary_roles && s.primary_roles.length > 0 ? (
                        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                          {s.primary_roles.map((r) => (
                            <span key={r} style={{ background: "#0f172a", padding: "2px 6px", borderRadius: 4, fontSize: 10, border: "1px solid rgba(255,255,255,0.1)" }}>
                              {r}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span style={{ color: "#64748b" }}>—</span>
                      )}
                    </td>
                    <td style={{ padding: "10px 12px" }}>
                      {s.specific_recipients && s.specific_recipients.length > 0 ? (
                        <div style={{ fontSize: 11 }}>{s.specific_recipients.join(", ")}</div>
                      ) : (
                        <span style={{ color: "#64748b" }}>None configured</span>
                      )}
                    </td>
                    <td style={{ padding: "10px 12px" }}>
                      {s.cc_recipients && s.cc_recipients.length > 0 ? (
                        <div style={{ fontSize: 11 }}>{s.cc_recipients.join(", ")}</div>
                      ) : (
                        <span style={{ color: "#64748b" }}>—</span>
                      )}
                    </td>
                    <td style={{ padding: "10px 12px", color: "#94a3b8", fontSize: 11, maxWidth: 200 }}>
                      {s.description}
                    </td>
                    <td style={{ padding: "10px 12px" }}>
                      <button
                        onClick={() => setEditingSetting({ ...s })}
                        style={{
                          padding: "4px 10px",
                          background: "#1e4e5c",
                          color: "#fff",
                          border: "none",
                          borderRadius: 4,
                          fontSize: 11,
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        Configure
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL 1: SEND TEST EMAIL */}
      {/* ==================================================================== */}
      {showTestModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: 16,
          }}
        >
          <div
            style={{
              background: "#1e293b",
              borderRadius: 8,
              border: "1px solid rgba(255,255,255,0.15)",
              maxWidth: 440,
              width: "100%",
              padding: 24,
              color: "#fff",
            }}
          >
            <h3 style={{ margin: "0 0 10px", fontSize: 16, fontWeight: 700 }}>
              Send Controlled Test Email
            </h3>
            <p style={{ fontSize: 12, color: "#94a3b8", marginBottom: 16 }}>
              Dispatches a sample verification email directly through the active provider (
              <strong>{configStatus?.providerName}</strong>). Does not trigger any PR/PO business event.
            </p>

            <label style={{ fontSize: 11, fontWeight: 700, color: "#cbd5e1", display: "block", marginBottom: 6 }}>
              Target Email Address
            </label>
            <input
              type="email"
              value={testTargetEmail}
              onChange={(e) => setTestTargetEmail(e.target.value)}
              placeholder="e.g. yourname@vijayspheroidals.com"
              style={{
                width: "100%",
                padding: "8px 12px",
                background: "#0f172a",
                color: "#fff",
                border: "1px solid rgba(255,255,255,0.2)",
                borderRadius: 4,
                fontSize: 13,
                marginBottom: 20,
              }}
            />

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button
                onClick={() => setShowTestModal(false)}
                disabled={testSending}
                style={{
                  padding: "8px 14px",
                  background: "#475569",
                  color: "#fff",
                  border: "none",
                  borderRadius: 4,
                  fontSize: 12,
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleSendTestEmail}
                disabled={testSending || !testTargetEmail.trim()}
                style={{
                  padding: "8px 16px",
                  background: "#0284c7",
                  color: "#fff",
                  border: "none",
                  borderRadius: 4,
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: testSending ? "not-allowed" : "pointer",
                }}
              >
                {testSending ? "Sending..." : "Dispatch Test"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL 2: EDIT NOTIFICATION SETTING */}
      {/* ==================================================================== */}
      {editingSetting && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: 16,
          }}
        >
          <div
            style={{
              background: "#1e293b",
              borderRadius: 8,
              border: "1px solid rgba(255,255,255,0.15)",
              maxWidth: 500,
              width: "100%",
              padding: 24,
              color: "#fff",
            }}
          >
            <h3 style={{ margin: "0 0 6px", fontSize: 16, fontWeight: 700 }}>
              Configure: {editingSetting.event_type}
            </h3>
            <p style={{ fontSize: 12, color: "#94a3b8", marginBottom: 16 }}>{editingSetting.description}</p>

            <div style={{ marginBottom: 14 }}>
              <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 13, fontWeight: 700 }}>
                <input
                  type="checkbox"
                  checked={editingSetting.enabled}
                  onChange={(e) => setEditingSetting({ ...editingSetting, enabled: e.target.checked })}
                />
                Event Notifications Enabled
              </label>
            </div>

            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 11, fontWeight: 700, color: "#cbd5e1", display: "block", marginBottom: 4 }}>
                Primary Recipient Roles (comma separated)
              </label>
              <input
                type="text"
                value={(editingSetting.primary_roles || []).join(", ")}
                onChange={(e) =>
                  setEditingSetting({
                    ...editingSetting,
                    primary_roles: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                  })
                }
                placeholder="e.g. ceo, md, accounts, plant_head"
                style={{
                  width: "100%",
                  padding: "8px 10px",
                  background: "#0f172a",
                  color: "#fff",
                  border: "1px solid rgba(255,255,255,0.2)",
                  borderRadius: 4,
                  fontSize: 12,
                }}
              />
            </div>

            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 11, fontWeight: 700, color: "#cbd5e1", display: "block", marginBottom: 4 }}>
                Specific Direct Email Recipients (comma separated)
              </label>
              <input
                type="text"
                value={(editingSetting.specific_recipients || []).join(", ")}
                onChange={(e) =>
                  setEditingSetting({
                    ...editingSetting,
                    specific_recipients: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                  })
                }
                placeholder="e.g. ceo@vijayspheroidals.com, md@vijayspheroidals.com"
                style={{
                  width: "100%",
                  padding: "8px 10px",
                  background: "#0f172a",
                  color: "#fff",
                  border: "1px solid rgba(255,255,255,0.2)",
                  borderRadius: 4,
                  fontSize: 12,
                }}
              />
            </div>

            <div style={{ marginBottom: 20 }}>
              <label style={{ fontSize: 11, fontWeight: 700, color: "#cbd5e1", display: "block", marginBottom: 4 }}>
                CC Recipients (comma separated)
              </label>
              <input
                type="text"
                value={(editingSetting.cc_recipients || []).join(", ")}
                onChange={(e) =>
                  setEditingSetting({
                    ...editingSetting,
                    cc_recipients: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                  })
                }
                placeholder="e.g. audit@vijayspheroidals.com"
                style={{
                  width: "100%",
                  padding: "8px 10px",
                  background: "#0f172a",
                  color: "#fff",
                  border: "1px solid rgba(255,255,255,0.2)",
                  borderRadius: 4,
                  fontSize: 12,
                }}
              />
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button
                onClick={() => setEditingSetting(null)}
                disabled={savingSettings}
                style={{
                  padding: "8px 14px",
                  background: "#475569",
                  color: "#fff",
                  border: "none",
                  borderRadius: 4,
                  fontSize: 12,
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
              <button
                onClick={() => handleSaveSetting(editingSetting)}
                disabled={savingSettings}
                style={{
                  padding: "8px 16px",
                  background: "#059669",
                  color: "#fff",
                  border: "none",
                  borderRadius: 4,
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: savingSettings ? "not-allowed" : "pointer",
                }}
              >
                {savingSettings ? "Saving..." : "Save Configuration"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
