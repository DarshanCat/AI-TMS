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

  async function handleRetryDelivery(deliveryId: number) {
    setMsg(null);
    try {
      const res = await fetch("/api/p2p/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "retry_delivery", delivery_id: deliveryId }),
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

  const renderStatusBadge = (status: string) => {
    let bg = "#f1f5f9";
    let color = "#475569";
    let border = "#e2e8f0";

    if (status === "SENT") {
      bg = "#ecfdf5";
      color = "#065f46";
      border = "#a7f3d0";
    } else if (status === "FAILED") {
      bg = "#fef2f2";
      color = "#991b1b";
      border = "#fecaca";
    } else if (status === "RETRYING") {
      bg = "#fffbeb";
      color = "#b45309";
      border = "#fde68a";
    } else if (status === "PENDING") {
      bg = "#eff6ff";
      color = "#1d4ed8";
      border = "#bfdbfe";
    }

    return (
      <span
        style={{
          display: "inline-block",
          padding: "3px 9px",
          borderRadius: 4,
          fontSize: 11,
          fontWeight: 800,
          letterSpacing: "0.03em",
          background: bg,
          color: color,
          border: `1px solid ${border}`,
        }}
      >
        {status}
      </span>
    );
  };

  const renderEventBadge = (eventType: string) => {
    let bg = "#f1f5f9";
    let color = "#334155";
    let border = "#e2e8f0";

    if (eventType.includes("PO_SUBMITTED")) {
      bg = "#fff7ed";
      color = "#c2410c";
      border = "#fed7aa";
    } else if (eventType.includes("APPROVED")) {
      bg = "#ecfdf5";
      color = "#065f46";
      border = "#a7f3d0";
    } else if (eventType.includes("REJECTED")) {
      bg = "#fef2f2";
      color = "#991b1b";
      border = "#fecaca";
    } else if (eventType.includes("PR_SUBMITTED")) {
      bg = "#eff6ff";
      color = "#1d4ed8";
      border = "#bfdbfe";
    }

    return (
      <span
        style={{
          display: "inline-block",
          padding: "3px 7px",
          borderRadius: 4,
          fontSize: 10,
          fontWeight: 700,
          background: bg,
          color: color,
          border: `1px solid ${border}`,
          whiteSpace: "nowrap",
        }}
      >
        {eventType}
      </span>
    );
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Alert Notification Toast */}
      {msg && (
        <div
          style={{
            padding: "12px 16px",
            borderRadius: 6,
            background: msg.ok ? "#ecfdf5" : "#fef2f2",
            border: `1px solid ${msg.ok ? "#a7f3d0" : "#fecaca"}`,
            color: msg.ok ? "#065f46" : "#991b1b",
            fontSize: 13,
            fontWeight: 600,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span>{msg.ok ? "✅" : "⚠️"}</span>
            <span>{msg.text}</span>
          </div>
          <button
            onClick={() => setMsg(null)}
            style={{ background: "none", border: "none", cursor: "pointer", fontWeight: 700, color: "inherit", fontSize: 16 }}
          >
            &times;
          </button>
        </div>
      )}

      {/* Configuration Status Card */}
      <div
        style={{
          background: "#ffffff",
          border: "1px solid #e2e8f0",
          borderRadius: 8,
          padding: "16px 20px",
          boxShadow: "0 1px 3px rgba(0, 0, 0, 0.04)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 14 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: "#0f2b35" }}>
                P2P Automated Email Notification &amp; Alert System
              </h3>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 800,
                  padding: "3px 8px",
                  borderRadius: 4,
                  textTransform: "uppercase",
                  background: configStatus?.notificationsEnabled ? "#ecfdf5" : "#fff7ed",
                  color: configStatus?.notificationsEnabled ? "#065f46" : "#c2410c",
                  border: `1px solid ${configStatus?.notificationsEnabled ? "#a7f3d0" : "#fed7aa"}`,
                }}
              >
                {configStatus?.notificationsEnabled ? "● LIVE NOTIFICATIONS ACTIVE" : "○ SAFELY DISABLED"}
              </span>
            </div>
            <div style={{ fontSize: 12, color: "#64748b", marginTop: 5 }}>
              Provider: <strong style={{ color: "#1e293b" }}>{configStatus?.providerName || "gmail-api"}</strong> • Sender:{" "}
              <strong style={{ color: "#1e293b" }}>{configStatus?.senderEmail || "data.analyst@vijayspheroidals.com"}</strong> • Display Name:{" "}
              <strong style={{ color: "#1e293b" }}>{configStatus?.fromName || "VSPL AI-TMS"}</strong>
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              onClick={() => setShowTestModal(true)}
              style={{
                padding: "8px 14px",
                background: "#1e4e5c",
                color: "#ffffff",
                border: "none",
                borderRadius: 6,
                fontWeight: 700,
                fontSize: 12,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 6,
                boxShadow: "0 1px 2px rgba(0,0,0,0.08)",
              }}
            >
              ✉ Send Test Email
            </button>
            <button
              onClick={handleProcessOutbox}
              disabled={loading}
              style={{
                padding: "8px 14px",
                background: "#ffffff",
                color: "#334155",
                border: "1px solid #cbd5e1",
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
                background: "#fff7ed",
                color: "#c2410c",
                border: "1px solid #fed7aa",
                borderRadius: 6,
                fontWeight: 700,
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              ⏰ Check Reminders
            </button>
          </div>
        </div>
      </div>

      {/* Sub Tabs: History vs Event Settings */}
      <div style={{ display: "flex", gap: 8, borderBottom: "2px solid #e2e8f0" }}>
        <button
          onClick={() => setSubTab("HISTORY")}
          style={{
            padding: "10px 18px",
            background: "none",
            border: "none",
            borderBottom: subTab === "HISTORY" ? "3px solid #1e4e5c" : "3px solid transparent",
            color: subTab === "HISTORY" ? "#1e4e5c" : "#64748b",
            fontWeight: subTab === "HISTORY" ? 800 : 600,
            fontSize: 13,
            cursor: "pointer",
          }}
        >
          Delivery Audit History ({deliveries.length})
        </button>
        <button
          onClick={() => setSubTab("SETTINGS")}
          style={{
            padding: "10px 18px",
            background: "none",
            border: "none",
            borderBottom: subTab === "SETTINGS" ? "3px solid #1e4e5c" : "3px solid transparent",
            color: subTab === "SETTINGS" ? "#1e4e5c" : "#64748b",
            fontWeight: subTab === "SETTINGS" ? 800 : 600,
            fontSize: 13,
            cursor: "pointer",
          }}
        >
          Event Routing &amp; Recipients ({settings.length})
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
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
              padding: "14px 16px",
              borderRadius: 6,
              alignItems: "center",
            }}
          >
            <div>
              <label style={{ fontSize: 11, fontWeight: 700, color: "#475569", display: "block", marginBottom: 5, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                Status
              </label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                style={{
                  background: "#ffffff",
                  color: "#0f172a",
                  border: "1px solid #cbd5e1",
                  padding: "7px 12px",
                  borderRadius: 6,
                  fontSize: 12,
                  fontWeight: 600,
                  outline: "none",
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
              <label style={{ fontSize: 11, fontWeight: 700, color: "#475569", display: "block", marginBottom: 5, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                Event Type
              </label>
              <select
                value={filterEvent}
                onChange={(e) => setFilterEvent(e.target.value)}
                style={{
                  background: "#ffffff",
                  color: "#0f172a",
                  border: "1px solid #cbd5e1",
                  padding: "7px 12px",
                  borderRadius: 6,
                  fontSize: 12,
                  fontWeight: 600,
                  outline: "none",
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

            <div style={{ flex: 1, minWidth: 220 }}>
              <label style={{ fontSize: 11, fontWeight: 700, color: "#475569", display: "block", marginBottom: 5, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                Search Recipient or PO/PR #
              </label>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search email, PO-2026-..., PR-2026-..."
                style={{
                  width: "100%",
                  background: "#ffffff",
                  color: "#0f172a",
                  border: "1px solid #cbd5e1",
                  padding: "7px 12px",
                  borderRadius: 6,
                  fontSize: 12,
                  outline: "none",
                }}
              />
            </div>

            <div style={{ alignSelf: "flex-end" }}>
              <button
                onClick={fetchData}
                style={{
                  background: "#1e4e5c",
                  color: "#ffffff",
                  border: "none",
                  padding: "7px 16px",
                  borderRadius: 6,
                  fontSize: 12,
                  fontWeight: 700,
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
              background: "#ffffff",
              borderRadius: 8,
              border: "1px solid #e2e8f0",
              boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
            }}
          >
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12, textAlign: "left" }}>
              <thead>
                <tr style={{ background: "#f8fafc", borderBottom: "2px solid #cbd5e1", color: "#334155" }}>
                  <th style={{ padding: "12px 14px", fontWeight: 700 }}>Delivery #</th>
                  <th style={{ padding: "12px 14px", fontWeight: 700 }}>Event Type</th>
                  <th style={{ padding: "12px 14px", fontWeight: 700 }}>Entity Ref</th>
                  <th style={{ padding: "12px 14px", fontWeight: 700 }}>Recipient</th>
                  <th style={{ padding: "12px 14px", fontWeight: 700 }}>Subject</th>
                  <th style={{ padding: "12px 14px", fontWeight: 700 }}>Status</th>
                  <th style={{ padding: "12px 14px", fontWeight: 700 }}>Attempts</th>
                  <th style={{ padding: "12px 14px", fontWeight: 700 }}>Sent / Attempted</th>
                  <th style={{ padding: "12px 14px", fontWeight: 700 }}>Details / Actions</th>
                </tr>
              </thead>
              <tbody>
                {deliveries.length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ padding: 32, textAlign: "center", color: "#64748b", fontSize: 13 }}>
                      No notification deliveries match the current filter.
                    </td>
                  </tr>
                ) : (
                  deliveries.map((d) => (
                    <tr
                      key={d.id}
                      style={{
                        borderBottom: "1px solid #f1f5f9",
                        transition: "background 0.15s ease",
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = "#f8fafc")}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "#ffffff")}
                    >
                      <td style={{ padding: "12px 14px", fontFamily: "monospace", fontWeight: 700, color: "#64748b" }}>
                        #{d.id}
                      </td>
                      <td style={{ padding: "12px 14px" }}>
                        {renderEventBadge(d.event_type)}
                      </td>
                      <td style={{ padding: "12px 14px", fontWeight: 700, color: "#0284c7" }}>
                        {d.entity_id}
                      </td>
                      <td style={{ padding: "12px 14px" }}>
                        <div style={{ color: "#0f172a", fontWeight: 600 }}>{d.recipient_email}</div>
                        {d.recipient_role && (
                          <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>Role: {d.recipient_role}</div>
                        )}
                      </td>
                      <td style={{ padding: "12px 14px", color: "#1e293b", maxWidth: 220, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={d.subject}>
                        {d.subject}
                      </td>
                      <td style={{ padding: "12px 14px" }}>
                        {renderStatusBadge(d.status)}
                      </td>
                      <td style={{ padding: "12px 14px", color: "#334155", fontWeight: 600 }}>
                        {d.attempt_count} / {d.max_attempts}
                      </td>
                      <td style={{ padding: "12px 14px", fontSize: 11, color: "#475569" }}>
                        {d.sent_at
                          ? new Date(d.sent_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "short", timeStyle: "short" })
                          : d.last_attempt_at
                          ? new Date(d.last_attempt_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "short", timeStyle: "short" })
                          : "Pending"}
                      </td>
                      <td style={{ padding: "12px 14px" }}>
                        {d.last_error && (
                          <div
                            style={{
                              fontSize: 11,
                              color: "#dc2626",
                              marginBottom: 6,
                              maxWidth: 180,
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                            title={d.last_error}
                          >
                            ⚠️ {d.last_error}
                          </div>
                        )}
                        {["FAILED", "RETRYING", "SKIPPED"].includes(d.status) && (
                          <button
                            onClick={() => handleRetryDelivery(d.id)}
                            style={{
                              padding: "4px 10px",
                              fontSize: 11,
                              background: "#1e4e5c",
                              color: "#ffffff",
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
              background: "#ffffff",
              borderRadius: 8,
              border: "1px solid #e2e8f0",
              boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
            }}
          >
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12, textAlign: "left" }}>
              <thead>
                <tr style={{ background: "#f8fafc", borderBottom: "2px solid #cbd5e1", color: "#334155" }}>
                  <th style={{ padding: "12px 14px", fontWeight: 700 }}>Event</th>
                  <th style={{ padding: "12px 14px", fontWeight: 700 }}>Status</th>
                  <th style={{ padding: "12px 14px", fontWeight: 700 }}>Primary Roles</th>
                  <th style={{ padding: "12px 14px", fontWeight: 700 }}>Specific Email Recipients</th>
                  <th style={{ padding: "12px 14px", fontWeight: 700 }}>CC Recipients</th>
                  <th style={{ padding: "12px 14px", fontWeight: 700 }}>Description</th>
                  <th style={{ padding: "12px 14px", fontWeight: 700 }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {settings.map((s) => (
                  <tr
                    key={s.event_type}
                    style={{
                      borderBottom: "1px solid #f1f5f9",
                      transition: "background 0.15s ease",
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = "#f8fafc")}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "#ffffff")}
                  >
                    <td style={{ padding: "12px 14px" }}>
                      {renderEventBadge(s.event_type)}
                    </td>
                    <td style={{ padding: "12px 14px" }}>
                      <span
                        style={{
                          display: "inline-block",
                          padding: "3px 8px",
                          borderRadius: 4,
                          fontSize: 10,
                          fontWeight: 800,
                          background: s.enabled ? "#ecfdf5" : "#f1f5f9",
                          color: s.enabled ? "#065f46" : "#64748b",
                          border: `1px solid ${s.enabled ? "#a7f3d0" : "#cbd5e1"}`,
                        }}
                      >
                        {s.enabled ? "ACTIVE" : "MUTED"}
                      </span>
                    </td>
                    <td style={{ padding: "12px 14px" }}>
                      {s.primary_roles && s.primary_roles.length > 0 ? (
                        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                          {s.primary_roles.map((r) => (
                            <span
                              key={r}
                              style={{
                                background: "#f1f5f9",
                                color: "#334155",
                                padding: "2px 6px",
                                borderRadius: 4,
                                fontSize: 10,
                                fontWeight: 600,
                                border: "1px solid #e2e8f0",
                              }}
                            >
                              {r}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span style={{ color: "#94a3b8" }}>—</span>
                      )}
                    </td>
                    <td style={{ padding: "12px 14px", color: "#0f172a", fontWeight: 600 }}>
                      {s.specific_recipients && s.specific_recipients.length > 0 ? (
                        <div>{s.specific_recipients.join(", ")}</div>
                      ) : (
                        <span style={{ color: "#94a3b8", fontWeight: 400 }}>None</span>
                      )}
                    </td>
                    <td style={{ padding: "12px 14px", color: "#475569" }}>
                      {s.cc_recipients && s.cc_recipients.length > 0 ? (
                        <div>{s.cc_recipients.join(", ")}</div>
                      ) : (
                        <span style={{ color: "#94a3b8" }}>—</span>
                      )}
                    </td>
                    <td style={{ padding: "12px 14px", color: "#64748b", fontSize: 11, maxWidth: 220 }}>
                      {s.description}
                    </td>
                    <td style={{ padding: "12px 14px" }}>
                      <button
                        onClick={() => setEditingSetting({ ...s })}
                        style={{
                          padding: "5px 12px",
                          background: "#ffffff",
                          color: "#1e4e5c",
                          border: "1px solid #1e4e5c",
                          borderRadius: 4,
                          fontSize: 11,
                          fontWeight: 700,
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
            background: "rgba(15, 23, 42, 0.6)",
            backdropFilter: "blur(2px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: 16,
          }}
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: 8,
              border: "1px solid #cbd5e1",
              maxWidth: 460,
              width: "100%",
              padding: 24,
              boxShadow: "0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04)",
            }}
          >
            <h3 style={{ margin: "0 0 8px", fontSize: 16, fontWeight: 800, color: "#0f2b35" }}>
              Send Controlled Test Email
            </h3>
            <p style={{ fontSize: 12, color: "#64748b", marginBottom: 18, lineHeight: 1.5 }}>
              Dispatches a sample verification email directly through the active provider (
              <strong>{configStatus?.providerName}</strong>). Does not trigger any PR or PO business events.
            </p>

            <label style={{ fontSize: 11, fontWeight: 700, color: "#334155", display: "block", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.04em" }}>
              Target Recipient Email Address
            </label>
            <input
              type="email"
              value={testTargetEmail}
              onChange={(e) => setTestTargetEmail(e.target.value)}
              placeholder="e.g. yourname@vijayspheroidals.com"
              style={{
                width: "100%",
                padding: "8px 12px",
                background: "#ffffff",
                color: "#0f172a",
                border: "1px solid #cbd5e1",
                borderRadius: 6,
                fontSize: 13,
                marginBottom: 20,
                outline: "none",
              }}
            />

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button
                onClick={() => setShowTestModal(false)}
                disabled={testSending}
                style={{
                  padding: "8px 14px",
                  background: "#f1f5f9",
                  color: "#475569",
                  border: "1px solid #cbd5e1",
                  borderRadius: 6,
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleSendTestEmail}
                disabled={testSending || !testTargetEmail.trim()}
                style={{
                  padding: "8px 18px",
                  background: "#1e4e5c",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: 6,
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: testSending ? "not-allowed" : "pointer",
                }}
              >
                {testSending ? "Sending..." : "Dispatch Verification Email"}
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
            background: "rgba(15, 23, 42, 0.6)",
            backdropFilter: "blur(2px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: 16,
          }}
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: 8,
              border: "1px solid #cbd5e1",
              maxWidth: 520,
              width: "100%",
              padding: 24,
              boxShadow: "0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04)",
            }}
          >
            <h3 style={{ margin: "0 0 6px", fontSize: 16, fontWeight: 800, color: "#0f2b35" }}>
              Configure Event: {editingSetting.event_type}
            </h3>
            <p style={{ fontSize: 12, color: "#64748b", marginBottom: 18 }}>{editingSetting.description}</p>

            <div style={{ marginBottom: 16, background: "#f8fafc", padding: "10px 14px", borderRadius: 6, border: "1px solid #e2e8f0" }}>
              <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", fontSize: 13, fontWeight: 700, color: "#0f172a" }}>
                <input
                  type="checkbox"
                  checked={editingSetting.enabled}
                  onChange={(e) => setEditingSetting({ ...editingSetting, enabled: e.target.checked })}
                  style={{ width: 16, height: 16 }}
                />
                Enable notifications for this event
              </label>
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 11, fontWeight: 700, color: "#475569", display: "block", marginBottom: 5, textTransform: "uppercase" }}>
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
                  padding: "8px 12px",
                  background: "#ffffff",
                  color: "#0f172a",
                  border: "1px solid #cbd5e1",
                  borderRadius: 6,
                  fontSize: 12,
                  outline: "none",
                }}
              />
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 11, fontWeight: 700, color: "#475569", display: "block", marginBottom: 5, textTransform: "uppercase" }}>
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
                placeholder="e.g. aravind.gurudev@vijayspheroidals.com"
                style={{
                  width: "100%",
                  padding: "8px 12px",
                  background: "#ffffff",
                  color: "#0f172a",
                  border: "1px solid #cbd5e1",
                  borderRadius: 6,
                  fontSize: 12,
                  outline: "none",
                }}
              />
            </div>

            <div style={{ marginBottom: 22 }}>
              <label style={{ fontSize: 11, fontWeight: 700, color: "#475569", display: "block", marginBottom: 5, textTransform: "uppercase" }}>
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
                  padding: "8px 12px",
                  background: "#ffffff",
                  color: "#0f172a",
                  border: "1px solid #cbd5e1",
                  borderRadius: 6,
                  fontSize: 12,
                  outline: "none",
                }}
              />
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button
                onClick={() => setEditingSetting(null)}
                disabled={savingSettings}
                style={{
                  padding: "8px 14px",
                  background: "#f1f5f9",
                  color: "#475569",
                  border: "1px solid #cbd5e1",
                  borderRadius: 6,
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
              <button
                onClick={() => handleSaveSetting(editingSetting)}
                disabled={savingSettings}
                style={{
                  padding: "8px 18px",
                  background: "#1e4e5c",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: 6,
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
