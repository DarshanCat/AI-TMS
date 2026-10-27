"use client";

import { useState } from "react";
import type { MasterToolRow, RegrindRow, ScrapRow } from "./page";

export default function MasterClient({
  initialTools,
  initialRegrind,
  initialScrap,
  vendorSuggestions = [],
  isAdmin,
}: {
  initialTools: MasterToolRow[];
  initialRegrind: RegrindRow[];
  initialScrap: ScrapRow[];
  vendorSuggestions?: string[];
  isAdmin: boolean;
}) {
  const [activeTab, setActiveTab] = useState<"master" | "regrind" | "scrap">("master");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  // Data states
  const [tools, setTools] = useState<MasterToolRow[]>(initialTools);
  const [regrind, setRegrind] = useState<RegrindRow[]>(initialRegrind);
  const [scrap, setScrap] = useState<ScrapRow[]>(initialScrap);

  // Modals
  const [showAddTool, setShowAddTool] = useState(false);
  const [showEditTool, setShowEditTool] = useState<MasterToolRow | null>(null);
  const [showAddRegrind, setShowAddRegrind] = useState(false);
  const [showAddScrap, setShowAddScrap] = useState(false);

  // Add Tool Form
  const [newToolId, setNewToolId] = useState("");
  const [newToolName, setNewToolName] = useState("");
  const [newToolType, setNewToolType] = useState("Solid Carbide");
  const [newToolLoc, setNewToolLoc] = useState("VSPL store");
  const [newToolVendor, setNewToolVendor] = useState("");
  const [newToolPrice, setNewToolPrice] = useState("");
  const [newToolQty, setNewToolQty] = useState(1);
  const [newToolLife, setNewToolLife] = useState("");

  // Edit Tool Form
  const [editName, setEditName] = useState("");
  const [editType, setEditType] = useState("");
  const [editLoc, setEditLoc] = useState("");
  const [editVendor, setEditVendor] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editLife, setEditLife] = useState("");

  // Add Regrind Form
  const [regrindToolId, setRegrindToolId] = useState("");
  const [regrindVendor, setRegrindVendor] = useState("Sri Ram cutting tools");
  const [regrindDate, setRegrindDate] = useState(new Date().toISOString().slice(0, 10));
  const [regrindQty, setRegrindQty] = useState(1);
  const [regrindDc, setRegrindDc] = useState("");
  const [regrindSentBy, setRegrindSentBy] = useState("Setter");
  const [regrindRemarks, setRegrindRemarks] = useState("to regrind vendor");

  // Add Scrap Form
  const [scrapToolId, setScrapToolId] = useState("");
  const [scrapDate, setScrapDate] = useState(new Date().toISOString().slice(0, 10));
  const [scrapQty, setScrapQty] = useState(1);
  const [scrapStatus, setScrapStatus] = useState("Scrapped");
  const [scrapCondition, setScrapCondition] = useState("Worn-out");
  const [scrapDc, setScrapDc] = useState("");
  const [scrapPerson, setScrapPerson] = useState("Setter");
  const [scrapRemarks, setScrapRemarks] = useState("to disposal store");

  // Unique vendor suggestions combining initial + live tools
  const allVendors = Array.from(
    new Set([
      ...vendorSuggestions,
      ...tools.map((t) => t.vendor).filter(Boolean),
    ])
  ).sort();

  // Metrics
  const activeVendorsCount = new Set(tools.map((t) => t.vendor).filter(Boolean)).size;
  const totalValuation = tools.reduce((sum, t) => {
    return sum + (t.unit_price ? Number(t.unit_price) * (t.owned || 0) : 0);
  }, 0);

  // Filtering
  const filtTools = tools.filter((t) => {
    const s = q.trim().toLowerCase();
    if (!s) return true;
    return (
      t.tool_id.toLowerCase().includes(s) ||
      t.name.toLowerCase().includes(s) ||
      t.type.toLowerCase().includes(s) ||
      t.storage_location.toLowerCase().includes(s) ||
      (t.vendor || "").toLowerCase().includes(s) ||
      (t.unit_price !== null && String(t.unit_price).includes(s))
    );
  });

  const filtRegrind = regrind.filter((r) => {
    const s = q.trim().toLowerCase();
    if (!s) return true;
    return (
      r.tool_id.toLowerCase().includes(s) ||
      (r.vendor || "").toLowerCase().includes(s) ||
      (r.dc_no || "").toLowerCase().includes(s) ||
      (r.remarks || "").toLowerCase().includes(s)
    );
  });

  const filtScrap = scrap.filter((r) => {
    const s = q.trim().toLowerCase();
    if (!s) return true;
    return (
      r.tool_id.toLowerCase().includes(s) ||
      (r.condition_vendor || "").toLowerCase().includes(s) ||
      (r.remarks || "").toLowerCase().includes(s)
    );
  });

  const fmtDate = (d: string | null) =>
    d ? new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—";

  const fmtCurrency = (val: number | null) => {
    if (val === null || val === undefined || isNaN(val)) return "—";
    return "₹" + Number(val).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  };

  // Handlers: Tool Master
  async function handleAddTool(e: React.FormEvent) {
    e.preventDefault();
    if (!newToolId.trim()) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/tools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tool_id: newToolId.trim(),
          name: newToolName.trim() || newToolId.trim(),
          type: newToolType.trim(),
          loc: newToolLoc.trim(),
          vendor: newToolVendor.trim(),
          unit_price: newToolPrice ? Number(newToolPrice) : null,
          avail: Number(newToolQty) || 0,
          life: newToolLife ? Number(newToolLife) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create tool");

      const newRow: MasterToolRow = {
        tool_id: newToolId.trim(),
        name: newToolName.trim() || newToolId.trim(),
        type: newToolType.trim(),
        storage_location: newToolLoc.trim(),
        vendor: newToolVendor.trim(),
        unit_price: newToolPrice ? Number(newToolPrice) : null,
        status: "Available",
        avail: Number(newToolQty) || 0,
        inuse: 0,
        owned: Number(newToolQty) || 0,
        life: newToolLife ? Number(newToolLife) : null,
      };

      setTools((prev) => [newRow, ...prev]);
      setShowAddTool(false);
      setNewToolId("");
      setNewToolName("");
      setNewToolVendor("");
      setNewToolPrice("");
      setNewToolLife("");
      setMsg({ ok: true, text: `Tool ${newRow.tool_id} registered into Master catalog with vendor & pricing!` });
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  function openEdit(t: MasterToolRow) {
    setShowEditTool(t);
    setEditName(t.name);
    setEditType(t.type);
    setEditLoc(t.storage_location);
    setEditVendor(t.vendor || "");
    setEditPrice(t.unit_price !== null ? String(t.unit_price) : "");
    setEditLife(t.life !== null ? String(t.life) : "");
  }

  async function handleEditTool(e: React.FormEvent) {
    e.preventDefault();
    if (!showEditTool) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/tools", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tool_id: showEditTool.tool_id,
          name: editName.trim(),
          type: editType.trim(),
          loc: editLoc.trim(),
          vendor: editVendor.trim(),
          unit_price: editPrice ? Number(editPrice) : null,
          life: editLife ? Number(editLife) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update tool");

      setTools((prev) =>
        prev.map((t) =>
          t.tool_id === showEditTool.tool_id
            ? {
                ...t,
                name: editName.trim(),
                type: editType.trim(),
                storage_location: editLoc.trim(),
                vendor: editVendor.trim(),
                unit_price: editPrice ? Number(editPrice) : null,
                life: editLife ? Number(editLife) : null,
              }
            : t
        )
      );
      setShowEditTool(null);
      setMsg({ ok: true, text: `Master record for ${showEditTool.tool_id} updated with vendor and pricing.` });
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteTool(toolId: string) {
    if (!confirm(`Are you sure you want to permanently delete tool "${toolId}" from Master and Inventory?`)) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/admin/tools?tool_id=${encodeURIComponent(toolId)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete tool");

      setTools((prev) => prev.filter((t) => t.tool_id !== toolId));
      setMsg({ ok: true, text: `Tool ${toolId} permanently deleted from Master.` });
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  // Handlers: Regrind
  async function handleAddRegrind(e: React.FormEvent) {
    e.preventDefault();
    if (!regrindToolId.trim()) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/regrind", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tool_id: regrindToolId.trim(),
          vendor: regrindVendor.trim(),
          event_date: regrindDate,
          qty: Number(regrindQty) || 1,
          dc_no: regrindDc.trim(),
          sent_by: regrindSentBy.trim(),
          remarks: regrindRemarks.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add regrind entry");

      setRegrind((prev) => [data.entry, ...prev]);
      setShowAddRegrind(false);
      setRegrindToolId("");
      setRegrindDc("");
      setMsg({ ok: true, text: `Regrind dispatch entry for ${regrindToolId} saved.` });
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteRegrind(id: number, toolId: string) {
    if (!confirm(`Delete regrind dispatch record for ${toolId}?`)) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/admin/regrind?id=${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete regrind entry");

      setRegrind((prev) => prev.filter((r) => r.id !== id));
      setMsg({ ok: true, text: `Regrind entry deleted.` });
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  // Handlers: Scrap
  async function handleAddScrap(e: React.FormEvent) {
    e.preventDefault();
    if (!scrapToolId.trim()) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/scrap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tool_id: scrapToolId.trim(),
          event_date: scrapDate,
          qty: Number(scrapQty) || 1,
          status: scrapStatus.trim(),
          condition_vendor: scrapCondition.trim(),
          dc_no: scrapDc.trim(),
          person: scrapPerson.trim(),
          remarks: scrapRemarks.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add scrap record");

      setScrap((prev) => [data.entry, ...prev]);
      setShowAddScrap(false);
      setScrapToolId("");
      setMsg({ ok: true, text: `Scrap record for ${scrapToolId} added.` });
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteScrap(id: number, toolId: string) {
    if (!confirm(`Delete scrap record for ${toolId}?`)) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/admin/scrap?id=${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete scrap record");

      setScrap((prev) => prev.filter((s) => s.id !== id));
      setMsg({ ok: true, text: `Scrap record deleted.` });
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
        <div>
          <h1 className="page-title">Tool Master Module</h1>
          <p className="page-sub">
            Authoritative catalog with permanent home locations, plus Regrinding & Scrap audit registers.
          </p>
        </div>

        {isAdmin && (
          <div style={{ display: "flex", gap: 8 }}>
            {activeTab === "master" && (
              <button
                onClick={() => setShowAddTool(true)}
                style={{
                  background: "#1e4e5c",
                  color: "#fff",
                  border: "none",
                  borderRadius: 6,
                  padding: "8px 14px",
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: "pointer",
                }}
              >
                + Add Tool to Master
              </button>
            )}
            {activeTab === "regrind" && (
              <button
                onClick={() => setShowAddRegrind(true)}
                style={{
                  background: "#8e44ad",
                  color: "#fff",
                  border: "none",
                  borderRadius: 6,
                  padding: "8px 14px",
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: "pointer",
                }}
              >
                + Add Regrind Dispatch
              </button>
            )}
            {activeTab === "scrap" && (
              <button
                onClick={() => setShowAddScrap(true)}
                style={{
                  background: "#c0392b",
                  color: "#fff",
                  border: "none",
                  borderRadius: 6,
                  padding: "8px 14px",
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: "pointer",
                }}
              >
                + Add Scrap Record
              </button>
            )}
          </div>
        )}
      </div>

      {/* Metric Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14, marginBottom: 18 }}>
        <div className="panel" style={{ padding: "14px 18px", borderLeft: "4px solid #1e4e5c" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#6c7a89", textTransform: "uppercase" }}>Master Catalog</div>
          <div style={{ fontSize: 22, fontWeight: 800, marginTop: 4, color: "#1e4e5c" }}>{tools.length.toLocaleString()} tools</div>
        </div>
        <div className="panel" style={{ padding: "14px 18px", borderLeft: "4px solid #00838f" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#6c7a89", textTransform: "uppercase" }}>Vendors & Suppliers</div>
          <div style={{ fontSize: 22, fontWeight: 800, marginTop: 4, color: "#00838f" }}>{activeVendorsCount} registered</div>
        </div>
        <div className="panel" style={{ padding: "14px 18px", borderLeft: "4px solid #27ae60" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#6c7a89", textTransform: "uppercase" }}>Total Catalog Valuation</div>
          <div style={{ fontSize: 22, fontWeight: 800, marginTop: 4, color: "#27ae60" }}>{fmtCurrency(totalValuation)}</div>
        </div>
        <div className="panel" style={{ padding: "14px 18px", borderLeft: "4px solid #8e44ad" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#6c7a89", textTransform: "uppercase" }}>Sent to Regrinding</div>
          <div style={{ fontSize: 22, fontWeight: 800, marginTop: 4, color: "#8e44ad" }}>{regrind.length} logs</div>
        </div>
        <div className="panel" style={{ padding: "14px 18px", borderLeft: "4px solid #c0392b" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#6c7a89", textTransform: "uppercase" }}>Scrap History</div>
          <div style={{ fontSize: 22, fontWeight: 800, marginTop: 4, color: "#c0392b" }}>{scrap.length} logs</div>
        </div>
      </div>

      {/* Notification Toast */}
      {msg && (
        <div
          style={{
            padding: "10px 16px",
            marginBottom: 14,
            borderRadius: 6,
            fontSize: 13,
            background: msg.ok ? "#d4edda" : "#f8d7da",
            color: msg.ok ? "#155724" : "#721c24",
            border: `1px solid ${msg.ok ? "#c3e6cb" : "#f5c6cb"}`,
          }}
        >
          {msg.text}
        </div>
      )}

      {/* Tabs & Search Toolbar */}
      <div className="toolbar" style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 14 }}>
        <button
          className={activeTab === "master" ? "btn" : "btn-ghost"}
          style={{ padding: "7px 14px", fontSize: 12, borderRadius: 6, cursor: "pointer" }}
          onClick={() => setActiveTab("master")}
        >
          📦 Tool Master ({tools.length})
        </button>
        <button
          className={activeTab === "regrind" ? "btn" : "btn-ghost"}
          style={{ padding: "7px 14px", fontSize: 12, borderRadius: 6, cursor: "pointer" }}
          onClick={() => setActiveTab("regrind")}
        >
          🔄 Sent to Regrinding ({regrind.length})
        </button>
        <button
          className={activeTab === "scrap" ? "btn" : "btn-ghost"}
          style={{ padding: "7px 14px", fontSize: 12, borderRadius: 6, cursor: "pointer" }}
          onClick={() => setActiveTab("scrap")}
        >
          🗑️ Scrap History ({scrap.length})
        </button>

        <div style={{ flex: 1 }} />
        <input
          className="input"
          placeholder="Search records…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          style={{ maxWidth: 260 }}
        />
      </div>

      {/* Tab 1: Tool Master Table */}
      {activeTab === "master" && (
        <div className="panel" style={{ overflow: "auto", maxHeight: "68vh" }}>
          <table className="tbl">
            <thead>
              <tr>
                <th>Tool ID</th>
                <th>Tool Name</th>
                <th>Type</th>
                <th>Permanent Storage Location</th>
                <th>Vendor / Supplier</th>
                <th className="right">Unit Price</th>
                <th className="right">Total Value</th>
                <th className="right">In Store</th>
                <th className="right">In Use</th>
                <th className="right">Owned</th>
                <th className="right">Cumulative Life</th>
                <th>Status</th>
                {isAdmin && <th style={{ textAlign: "center" }}>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {filtTools.map((t) => (
                <tr key={t.tool_id}>
                  <td className="id" style={{ fontWeight: 700 }}>{t.tool_id}</td>
                  <td>{t.name}</td>
                  <td className="muted" style={{ fontSize: 12 }}>{t.type}</td>
                  <td>
                    <span
                      style={{
                        padding: "2px 8px",
                        background: "#eef2f5",
                        borderRadius: 4,
                        fontSize: 12,
                        fontWeight: 600,
                        color: "#2c3e50",
                      }}
                    >
                      {t.storage_location || "VSPL store"}
                    </span>
                  </td>
                  <td>
                    {t.vendor ? (
                      <span
                        style={{
                          padding: "2px 8px",
                          background: "#e8f4f8",
                          color: "#006680",
                          borderRadius: 4,
                          fontSize: 12,
                          fontWeight: 600,
                          display: "inline-block",
                        }}
                      >
                        {t.vendor}
                      </span>
                    ) : (
                      <span className="muted" style={{ fontSize: 12 }}>—</span>
                    )}
                  </td>
                  <td className="num" style={{ fontWeight: 600, color: t.unit_price ? "#2c3e50" : "#95a5a6" }}>
                    {fmtCurrency(t.unit_price)}
                  </td>
                  <td className="num" style={{ fontWeight: 700, color: t.unit_price ? "#27ae60" : "#95a5a6" }}>
                    {t.unit_price ? fmtCurrency(t.unit_price * t.owned) : "—"}
                  </td>
                  <td className="num">{t.avail}</td>
                  <td className="num">{t.inuse}</td>
                  <td className="num" style={{ fontWeight: 700 }}>{t.owned}</td>
                  <td className="num" style={{ color: t.life ? "#2980b9" : "#95a5a6", fontWeight: 600 }}>
                    {t.life !== null ? `${t.life}m` : "—"}
                  </td>
                  <td>
                    <span className={"chip " + (t.status === "Available" ? "chip-avail" : t.status === "In Use" ? "chip-inuse" : "chip-wregr")}>
                      {t.status}
                    </span>
                  </td>
                  {isAdmin && (
                    <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                      <button
                        onClick={() => openEdit(t)}
                        style={{
                          background: "#f0f4f8",
                          border: "1px solid #c7cdd4",
                          borderRadius: 4,
                          padding: "3px 8px",
                          fontSize: 11,
                          fontWeight: 600,
                          cursor: "pointer",
                          marginRight: 6,
                        }}
                      >
                        ✏️ Edit
                      </button>
                      <button
                        onClick={() => handleDeleteTool(t.tool_id)}
                        disabled={busy}
                        style={{
                          background: "#fff0f0",
                          border: "1px solid #f5c6cb",
                          color: "#c0392b",
                          borderRadius: 4,
                          padding: "3px 8px",
                          fontSize: 11,
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        🗑️ Delete
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {filtTools.length === 0 && (
                <tr>
                  <td colSpan={isAdmin ? 13 : 12} style={{ textAlign: "center", padding: 30, color: "#888" }}>
                    No matching master tools found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 2: Sent to Regrinding Table */}
      {activeTab === "regrind" && (
        <div className="panel" style={{ overflow: "auto", maxHeight: "68vh" }}>
          <table className="tbl">
            <thead>
              <tr>
                <th>Date</th>
                <th>Tool ID</th>
                <th className="right">Qty</th>
                <th>Regrind Vendor</th>
                <th>DC No</th>
                <th>Sent By</th>
                <th>Remarks</th>
                {isAdmin && <th style={{ textAlign: "center" }}>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {filtRegrind.map((r) => (
                <tr key={r.id}>
                  <td className="muted">{fmtDate(r.event_date)}</td>
                  <td className="id" style={{ fontWeight: 700 }}>{r.tool_id}</td>
                  <td className="num">{r.qty ?? 1}</td>
                  <td style={{ fontWeight: 600, color: "#6c3483" }}>{r.vendor || "—"}</td>
                  <td>{r.dc_no ? <span className="chip chip-inuse">{r.dc_no}</span> : "—"}</td>
                  <td>{r.sent_by || "—"}</td>
                  <td className="muted" style={{ fontSize: 12 }}>{r.remarks || "—"}</td>
                  {isAdmin && (
                    <td style={{ textAlign: "center" }}>
                      <button
                        onClick={() => handleDeleteRegrind(r.id, r.tool_id)}
                        disabled={busy}
                        style={{
                          background: "#fff0f0",
                          border: "1px solid #f5c6cb",
                          color: "#c0392b",
                          borderRadius: 4,
                          padding: "3px 8px",
                          fontSize: 11,
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        🗑️
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {filtRegrind.length === 0 && (
                <tr>
                  <td colSpan={isAdmin ? 8 : 7} style={{ textAlign: "center", padding: 30, color: "#888" }}>
                    No regrind dispatch records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 3: Scrap History Table */}
      {activeTab === "scrap" && (
        <div className="panel" style={{ overflow: "auto", maxHeight: "68vh" }}>
          <table className="tbl">
            <thead>
              <tr>
                <th>Date</th>
                <th>Tool ID</th>
                <th className="right">Qty</th>
                <th>Status</th>
                <th>Condition / Vendor</th>
                <th>DC No</th>
                <th>Person</th>
                <th>Remarks</th>
                {isAdmin && <th style={{ textAlign: "center" }}>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {filtScrap.map((s) => (
                <tr key={s.id}>
                  <td className="muted">{fmtDate(s.event_date)}</td>
                  <td className="id" style={{ fontWeight: 700 }}>{s.tool_id}</td>
                  <td className="num">{s.qty ?? 1}</td>
                  <td><span className="chip chip-wscrap">{s.status || "Scrapped"}</span></td>
                  <td>{s.condition_vendor || "—"}</td>
                  <td>{s.dc_no || "—"}</td>
                  <td>{s.person || "—"}</td>
                  <td className="muted" style={{ fontSize: 12 }}>{s.remarks || "—"}</td>
                  {isAdmin && (
                    <td style={{ textAlign: "center" }}>
                      <button
                        onClick={() => handleDeleteScrap(s.id, s.tool_id)}
                        disabled={busy}
                        style={{
                          background: "#fff0f0",
                          border: "1px solid #f5c6cb",
                          color: "#c0392b",
                          borderRadius: 4,
                          padding: "3px 8px",
                          fontSize: 11,
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        🗑️
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {filtScrap.length === 0 && (
                <tr>
                  <td colSpan={isAdmin ? 9 : 8} style={{ textAlign: "center", padding: 30, color: "#888" }}>
                    No scrap history records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* MODAL: Add Tool to Master */}
      {showAddTool && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
          <div style={{ background: "#fff", padding: 24, borderRadius: 8, width: 440, maxWidth: "90vw" }}>
            <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 14 }}>+ Add Tool to Master</h2>
            <form onSubmit={handleAddTool}>
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Tool ID *</label>
                <input required className="input" style={{ width: "100%" }} placeholder="e.g. SC 0800 120 01" value={newToolId} onChange={(e) => setNewToolId(e.target.value)} />
              </div>
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Tool Name</label>
                <input className="input" style={{ width: "100%" }} placeholder="e.g. DIA 8 SC Drill" value={newToolName} onChange={(e) => setNewToolName(e.target.value)} />
              </div>
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Tool Type</label>
                <input className="input" style={{ width: "100%" }} placeholder="e.g. Solid Carbide, Holder, Insert" value={newToolType} onChange={(e) => setNewToolType(e.target.value)} />
              </div>
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Permanent Storage Location *</label>
                <input required className="input" style={{ width: "100%" }} placeholder="e.g. 7-A, 3-C, VSPL store" value={newToolLoc} onChange={(e) => setNewToolLoc(e.target.value)} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Vendor / Supplier</label>
                  <input
                    list="vendors-datalist"
                    className="input"
                    style={{ width: "100%" }}
                    placeholder="e.g. METCUT, SHAKTI"
                    value={newToolVendor}
                    onChange={(e) => setNewToolVendor(e.target.value)}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Unit Price (₹ INR)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className="input"
                    style={{ width: "100%" }}
                    placeholder="e.g. 5000"
                    value={newToolPrice}
                    onChange={(e) => setNewToolPrice(e.target.value)}
                  />
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Initial Stock</label>
                  <input type="number" min="0" className="input" style={{ width: "100%" }} value={newToolQty} onChange={(e) => setNewToolQty(Number(e.target.value))} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Cumulative Life (m)</label>
                  <input type="number" step="0.01" className="input" style={{ width: "100%" }} placeholder="0" value={newToolLife} onChange={(e) => setNewToolLife(e.target.value)} />
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setShowAddTool(false)} style={{ padding: "8px 14px", borderRadius: 6, border: "1px solid #ccc", background: "#f0f4f8", cursor: "pointer" }}>Cancel</button>
                <button type="submit" disabled={busy} style={{ padding: "8px 16px", borderRadius: 6, border: "none", background: "#1e4e5c", color: "#fff", fontWeight: 700, cursor: "pointer" }}>Save Tool</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Edit Tool */}
      {showEditTool && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
          <div style={{ background: "#fff", padding: 24, borderRadius: 8, width: 440, maxWidth: "90vw" }}>
            <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 4 }}>Edit Master Tool</h2>
            <div style={{ fontSize: 13, color: "#1e4e5c", fontWeight: 700, marginBottom: 14 }}>{showEditTool.tool_id}</div>
            <form onSubmit={handleEditTool}>
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Tool Name</label>
                <input className="input" style={{ width: "100%" }} value={editName} onChange={(e) => setEditName(e.target.value)} />
              </div>
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Tool Type</label>
                <input className="input" style={{ width: "100%" }} value={editType} onChange={(e) => setEditType(e.target.value)} />
              </div>
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Permanent Storage Location</label>
                <input className="input" style={{ width: "100%" }} value={editLoc} onChange={(e) => setEditLoc(e.target.value)} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Vendor / Supplier</label>
                  <input
                    list="vendors-datalist"
                    className="input"
                    style={{ width: "100%" }}
                    placeholder="e.g. METCUT, SHAKTI"
                    value={editVendor}
                    onChange={(e) => setEditVendor(e.target.value)}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Unit Price (₹ INR)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className="input"
                    style={{ width: "100%" }}
                    placeholder="e.g. 5000"
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                  />
                </div>
              </div>
              <div style={{ marginBottom: 16 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Cumulative Tool Life (m)</label>
                <input type="number" step="0.01" className="input" style={{ width: "100%" }} value={editLife} onChange={(e) => setEditLife(e.target.value)} />
              </div>
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setShowEditTool(null)} style={{ padding: "8px 14px", borderRadius: 6, border: "1px solid #ccc", background: "#f0f4f8", cursor: "pointer" }}>Cancel</button>
                <button type="submit" disabled={busy} style={{ padding: "8px 16px", borderRadius: 6, border: "none", background: "#1e4e5c", color: "#fff", fontWeight: 700, cursor: "pointer" }}>Update Master</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Add Regrind Dispatch */}
      {showAddRegrind && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
          <div style={{ background: "#fff", padding: 24, borderRadius: 8, width: 440, maxWidth: "90vw" }}>
            <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 14 }}>+ Add Regrind Dispatch</h2>
            <form onSubmit={handleAddRegrind}>
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Tool ID *</label>
                <input required className="input" style={{ width: "100%" }} placeholder="e.g. SC 1200 100 01" value={regrindToolId} onChange={(e) => setRegrindToolId(e.target.value)} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Date</label>
                  <input type="date" className="input" style={{ width: "100%" }} value={regrindDate} onChange={(e) => setRegrindDate(e.target.value)} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Quantity</label>
                  <input type="number" min="1" className="input" style={{ width: "100%" }} value={regrindQty} onChange={(e) => setRegrindQty(Number(e.target.value))} />
                </div>
              </div>
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Regrind Vendor</label>
                <input className="input" style={{ width: "100%" }} value={regrindVendor} onChange={(e) => setRegrindVendor(e.target.value)} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>DC Number</label>
                  <input className="input" style={{ width: "100%" }} placeholder="e.g. 1602" value={regrindDc} onChange={(e) => setRegrindDc(e.target.value)} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Sent By</label>
                  <input className="input" style={{ width: "100%" }} value={regrindSentBy} onChange={(e) => setRegrindSentBy(e.target.value)} />
                </div>
              </div>
              <div style={{ marginBottom: 16 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Remarks</label>
                <input className="input" style={{ width: "100%" }} value={regrindRemarks} onChange={(e) => setRegrindRemarks(e.target.value)} />
              </div>
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setShowAddRegrind(false)} style={{ padding: "8px 14px", borderRadius: 6, border: "1px solid #ccc", background: "#f0f4f8", cursor: "pointer" }}>Cancel</button>
                <button type="submit" disabled={busy} style={{ padding: "8px 16px", borderRadius: 6, border: "none", background: "#8e44ad", color: "#fff", fontWeight: 700, cursor: "pointer" }}>Save Regrind Log</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Add Scrap Record */}
      {showAddScrap && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
          <div style={{ background: "#fff", padding: 24, borderRadius: 8, width: 440, maxWidth: "90vw" }}>
            <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 14 }}>+ Add Scrap Record</h2>
            <form onSubmit={handleAddScrap}>
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Tool ID *</label>
                <input required className="input" style={{ width: "100%" }} placeholder="e.g. CF C10-2 01" value={scrapToolId} onChange={(e) => setScrapToolId(e.target.value)} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Date</label>
                  <input type="date" className="input" style={{ width: "100%" }} value={scrapDate} onChange={(e) => setScrapDate(e.target.value)} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Quantity</label>
                  <input type="number" min="1" className="input" style={{ width: "100%" }} value={scrapQty} onChange={(e) => setScrapQty(Number(e.target.value))} />
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Status</label>
                  <select className="select" style={{ width: "100%" }} value={scrapStatus} onChange={(e) => setScrapStatus(e.target.value)}>
                    <option value="Scrapped">Scrapped</option>
                    <option value="Waiting Scrap">Waiting Scrap</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Condition</label>
                  <input className="input" style={{ width: "100%" }} value={scrapCondition} onChange={(e) => setScrapCondition(e.target.value)} />
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>DC Number</label>
                  <input className="input" style={{ width: "100%" }} placeholder="Optional" value={scrapDc} onChange={(e) => setScrapDc(e.target.value)} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Person</label>
                  <input className="input" style={{ width: "100%" }} value={scrapPerson} onChange={(e) => setScrapPerson(e.target.value)} />
                </div>
              </div>
              <div style={{ marginBottom: 16 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Remarks</label>
                <input className="input" style={{ width: "100%" }} value={scrapRemarks} onChange={(e) => setScrapRemarks(e.target.value)} />
              </div>
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setShowAddScrap(false)} style={{ padding: "8px 14px", borderRadius: 6, border: "1px solid #ccc", background: "#f0f4f8", cursor: "pointer" }}>Cancel</button>
                <button type="submit" disabled={busy} style={{ padding: "8px 16px", borderRadius: 6, border: "none", background: "#c0392b", color: "#fff", fontWeight: 700, cursor: "pointer" }}>Save Scrap Record</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Global Datalist for Vendors */}
      <datalist id="vendors-datalist">
        {allVendors.map((v) => (
          <option key={v} value={v} />
        ))}
      </datalist>
    </div>
  );
}
