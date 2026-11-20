"use client";
import { useMemo, useState } from "react";
import * as XLSX from "xlsx";

export interface Row {
  tool_id: string;
  name: string | null;
  type: string | null;
  status: string;
  loc: string | null;
  avail: number;
  inuse: number;
  wregr: number;
  atregr: number;
  wscrap: number;
  scrap: number;
  owned: number;
  life: number | null;
  expected_life?: number | null;
  life_uom?: string | null;
}

const CHIP: Record<string, string> = {
  "Available": "chip-avail",
  "In Use": "chip-inuse",
  "Waiting Regrind": "chip-wregr",
  "At Regrind": "chip-atregr",
  "Waiting Scrap": "chip-wscrap",
  "None/Scrapped": "chip-scrap",
};

export default function InventoryTable({
  rows: initialRows,
  live,
  isAdmin = false,
}: {
  rows: Row[];
  live: boolean;
  isAdmin?: boolean;
}) {
  const [rows, setRows] = useState<Row[]>(initialRows);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("All");
  const [showScrapped, setShowScrapped] = useState(false);
  const [sortKey, setSortKey] = useState<keyof Row>("tool_id");
  const [asc, setAsc] = useState(true);

  // Admin Modals
  const [editingTool, setEditingTool] = useState<Row | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  // Add Form State
  const [addId, setAddId] = useState("");
  const [addName, setAddName] = useState("");
  const [addType, setAddType] = useState("Solid Carbide");
  const [addLoc, setAddLoc] = useState("VSPL store");
  const [addAvail, setAddAvail] = useState("1");
  const [addLife, setAddLife] = useState("");

  // Edit Form State
  const [editName, setEditName] = useState("");
  const [editType, setEditType] = useState("");
  const [editLoc, setEditLoc] = useState("");
  const [editAvail, setEditAvail] = useState(0);
  const [editInuse, setEditInuse] = useState(0);
  const [editWregr, setEditWregr] = useState(0);
  const [editLife, setEditLife] = useState<string>("");

  const statuses = useMemo(
    () => ["All", ...Array.from(new Set(rows.map((r) => r.status))).sort()],
    [rows],
  );

  function exportInventoryExcel() {
    const data = view.map((r) => ({
      "Tool ID": r.tool_id,
      "Tool Name": r.name ?? "",
      "Type / Category": r.type ?? "",
      "Status": r.status,
      "Location": r.loc ?? "",
      "Available (Store)": r.avail,
      "In Use (Shop Floor)": r.inuse,
      "Waiting Regrind": r.wregr,
      "At Regrind Vendor": r.atregr,
      "Waiting Scrap": r.wscrap,
      "Scrapped": r.scrap,
      "Total Owned": r.owned,
      "Tool Life": r.life ?? "—",
    }));

    const inUseOnly = data.filter((r) => r["In Use (Shop Floor)"] > 0);
    const availOnly = data.filter((r) => r["Available (Store)"] > 0);

    const wb = XLSX.utils.book_new();

    // Summary Sheet
    const totalAvail = view.reduce((s, r) => s + (r.avail || 0), 0);
    const totalInUse = view.reduce((s, r) => s + (r.inuse || 0), 0);
    const totalRegr = view.reduce((s, r) => s + ((r.wregr || 0) + (r.atregr || 0)), 0);
    const totalScrap = view.reduce((s, r) => s + (r.scrap || 0), 0);
    const totalStock = view.reduce((s, r) => s + (r.owned || 0), 0);

    const summary = [
      { Metric: "Total Filtered Tools", Count: view.length },
      { Metric: "Total Available in Store (Ready)", Count: totalAvail },
      { Metric: "Total In Use (Shop Floor)", Count: totalInUse },
      { Metric: "Total in Regrind Loop", Count: totalRegr },
      { Metric: "Total Scrapped Quantity", Count: totalScrap },
      { Metric: "Total Stock Owned", Count: totalStock },
      { Metric: "Export Date", Count: new Date().toLocaleDateString() },
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summary), "Overview");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), "All Inventory");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(inUseOnly), "In Use Tools");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(availOnly), "Available Tools");

    XLSX.writeFile(wb, `AI_TMS_Tool_Inventory_${new Date().toISOString().slice(0, 10)}.xlsx`);
  }

  const view = useMemo(() => {
    let out = rows;
    if (!showScrapped) out = out.filter((r) => r.status !== "None/Scrapped");
    if (status !== "All") out = out.filter((r) => r.status === status);
    if (q.trim()) {
      const s = q.toLowerCase();
      out = out.filter((r) =>
        r.tool_id.toLowerCase().includes(s) || (r.name ?? "").toLowerCase().includes(s));
    }
    out = [...out].sort((a, b) => {
      const x = a[sortKey], y = b[sortKey];
      const c = typeof x === "number" && typeof y === "number"
        ? x - y : String(x ?? "").localeCompare(String(y ?? ""));
      return asc ? c : -c;
    });
    return out;
  }, [rows, q, status, showScrapped, sortKey, asc]);

  const sortBy = (k: keyof Row) => {
    if (k === sortKey) setAsc(!asc);
    else { setSortKey(k); setAsc(true); }
  };
  const arrow = (k: keyof Row) => (k === sortKey ? (asc ? " ▲" : " ▼") : "");

  function openEdit(r: Row) {
    setEditingTool(r);
    setEditName(r.name || "");
    setEditType(r.type || "Solid Carbide");
    setEditLoc(r.loc || "VSPL store");
    setEditAvail(r.avail ?? 0);
    setEditInuse(r.inuse ?? 0);
    setEditWregr(r.wregr ?? 0);
    setEditLife(r.life !== null && r.life !== undefined ? String(r.life) : "");
  }

  async function handleAddTool(e: React.FormEvent) {
    e.preventDefault();
    if (!addId.trim()) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/tools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tool_id: addId.trim(),
          name: addName.trim() || addId.trim(),
          type: addType.trim(),
          loc: addLoc.trim(),
          avail: Number(addAvail) || 0,
          life: addLife ? Number(addLife) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add tool");

      const newRow: Row = {
        tool_id: addId.trim(),
        name: addName.trim() || addId.trim(),
        type: addType.trim(),
        status: "Available",
        loc: addLoc.trim(),
        avail: Number(addAvail) || 0,
        inuse: 0,
        wregr: 0,
        atregr: 0,
        wscrap: 0,
        scrap: 0,
        owned: Number(addAvail) || 0,
        life: addLife ? Number(addLife) : null,
      };

      setRows((prev) => [newRow, ...prev]);
      setShowAddModal(false);
      setAddId("");
      setAddName("");
      setAddLife("");
      setMsg({ ok: true, text: `Tool ${newRow.tool_id} added to catalog.` });
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingTool) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/tools", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tool_id: editingTool.tool_id,
          name: editName.trim(),
          type: editType.trim(),
          loc: editLoc.trim(),
          avail: editAvail,
          inuse: editInuse,
          wregr: editWregr,
          life: editLife ? Number(editLife) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update tool");

      const updatedRow: Row = {
        ...editingTool,
        name: editName.trim(),
        type: editType.trim(),
        loc: editLoc.trim(),
        avail: editAvail,
        inuse: editInuse,
        wregr: editWregr,
        owned: editAvail + editInuse + editWregr + editingTool.atregr + editingTool.wscrap,
        status: editAvail > 0 ? "Available" : editInuse > 0 ? "In Use" : editWregr > 0 ? "Waiting Regrind" : "Available",
        life: editLife ? Number(editLife) : null,
      };

      setRows((prev) => prev.map((r) => (r.tool_id === editingTool.tool_id ? updatedRow : r)));
      setEditingTool(null);
      setMsg({ ok: true, text: `Tool ${editingTool.tool_id} updated successfully.` });
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(toolId: string) {
    if (!confirm(`Are you sure you want to permanently delete tool "${toolId}"? This will remove its master record, inventory, and history.`)) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/admin/tools?tool_id=${encodeURIComponent(toolId)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete tool");

      setRows((prev) => prev.filter((r) => r.tool_id !== toolId));
      setMsg({ ok: true, text: `Tool ${toolId} permanently deleted.` });
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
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

      <div className="toolbar" style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <input className="input" style={{ maxWidth: 280 }} placeholder="Search tool ID or name…"
          value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="select" style={{ maxWidth: 180 }} value={status} onChange={(e) => setStatus(e.target.value)}>
          {statuses.map((s) => <option key={s}>{s}</option>)}
        </select>
        <label className="muted" style={{ fontSize: 12, display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
          <input type="checkbox" checked={showScrapped} onChange={(e) => setShowScrapped(e.target.checked)} />
          Show scrapped
        </label>

        <div className="spacer" />

        <button
          onClick={exportInventoryExcel}
          style={{
            background: "#2e7d32",
            color: "#fff",
            border: "none",
            borderRadius: 6,
            padding: "7px 14px",
            fontWeight: 700,
            fontSize: 12,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: 6,
          }}
          title="Download full tool inventory and availability report as Excel spreadsheet"
        >
          <span>⬇</span> Export Excel (.xlsx)
        </button>

        {isAdmin && (
          <button
            onClick={() => setShowAddModal(true)}
            style={{
              background: "#1e4e5c",
              color: "#fff",
              border: "none",
              borderRadius: 6,
              padding: "7px 14px",
              fontWeight: 700,
              fontSize: 12,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 5
            }}
          >
            <span>+</span> Add Tool
          </button>
        )}

        <span className="muted" style={{ fontSize: 12 }}>
          {view.length.toLocaleString()} shown
        </span>
      </div>

      <div className="panel" style={{ overflow: "auto", maxHeight: "70vh" }}>
        <table className="tbl">
          <thead>
            <tr>
              <th style={{ cursor: "pointer" }} onClick={() => sortBy("tool_id")}>Tool ID{arrow("tool_id")}</th>
              <th style={{ cursor: "pointer" }} onClick={() => sortBy("name")}>Name{arrow("name")}</th>
              <th style={{ cursor: "pointer" }} onClick={() => sortBy("type")}>Type{arrow("type")}</th>
              <th style={{ cursor: "pointer" }} onClick={() => sortBy("status")}>Status{arrow("status")}</th>
              <th>Location</th>
              <th className="right" style={{ cursor: "pointer" }} onClick={() => sortBy("avail")}>Avail{arrow("avail")}</th>
              <th className="right">In use</th>
              <th className="right">W.Regr</th>
              <th className="right">Owned</th>
              <th className="right">Life (Used / Rated)</th>
              {isAdmin && <th style={{ textAlign: "right" }}>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {view.map((r) => (
              <tr key={r.tool_id}>
                <td className="id" style={{ fontWeight: 700 }}>{r.tool_id}</td>
                <td>{r.name}</td>
                <td className="muted">{r.type}</td>
                <td><span className={"chip " + (CHIP[r.status] ?? "chip-scrap")}>{r.status}</span></td>
                <td className="muted">{r.loc}</td>
                <td className="num">
                  {r.avail === 0 ? (
                    <span className="chip chip-wscrap" style={{ fontSize: 10, padding: "1px 6px" }}>0 · No spare</span>
                  ) : (
                    r.avail
                  )}
                </td>
                <td className="num">{r.inuse}</td>
                <td className="num">{r.wregr}</td>
                <td className="num">{r.owned}</td>
                <td className="num">
                  {r.expected_life && Number(r.expected_life) > 0 ? (
                    <span title={`Used: ${r.life ?? 0}m, Vendor Rated: ${r.expected_life}m`}>
                      <b>{r.life ?? 0}m</b> / <span style={{ color: "#1e40af", fontWeight: 700 }}>{r.expected_life}m</span>
                    </span>
                  ) : (
                    r.life ? `${r.life}m` : "—"
                  )}
                </td>
                {isAdmin && (
                  <td style={{ textAlign: "right" }}>
                    <div style={{ display: "inline-flex", gap: 6 }}>
                      <button
                        title="Edit tool"
                        onClick={() => openEdit(r)}
                        style={{
                          background: "transparent",
                          border: "1px solid #c7cdd4",
                          borderRadius: 4,
                          padding: "3px 8px",
                          fontSize: 12,
                          cursor: "pointer",
                          color: "#1e4e5c"
                        }}
                      >
                        ✏️ Edit
                      </button>
                      <button
                        title="Delete tool"
                        onClick={() => handleDelete(r.tool_id)}
                        style={{
                          background: "transparent",
                          border: "1px solid #f5c6cb",
                          borderRadius: 4,
                          padding: "3px 8px",
                          fontSize: 12,
                          cursor: "pointer",
                          color: "#c0392b"
                        }}
                      >
                        🗑️
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
            {view.length === 0 && (
              <tr><td colSpan={isAdmin ? 11 : 10} className="muted" style={{ textAlign: "center", padding: 24 }}>No tools match.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Add Tool Modal */}
      {showAddModal && (
        <div style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)",
          display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000
        }}>
          <div style={{
            background: "#fff", borderRadius: 8, padding: 24, width: 440, maxWidth: "90vw",
            boxShadow: "0 10px 25px rgba(0,0,0,0.2)"
          }}>
            <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 4 }}>Add New Tool</h2>
            <p style={{ fontSize: 12, color: "#6c7a89", marginBottom: 16 }}>
              Register a new tool master record into the crib catalog.
            </p>

            <form onSubmit={handleAddTool}>
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Tool ID *</label>
                <input required className="input" style={{ width: "100%" }} placeholder="e.g. SC 1020 030 01"
                  value={addId} onChange={(e) => setAddId(e.target.value)} />
              </div>
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Tool Name</label>
                <input className="input" style={{ width: "100%" }} placeholder="e.g. DIA 10.2x3D SC DRILL PA140"
                  value={addName} onChange={(e) => setAddName(e.target.value)} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Type</label>
                  <input className="input" style={{ width: "100%" }} placeholder="Solid Carbide"
                    value={addType} onChange={(e) => setAddType(e.target.value)} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Storage Location</label>
                  <input className="input" style={{ width: "100%" }} placeholder="VSPL store / 4-B"
                    value={addLoc} onChange={(e) => setAddLoc(e.target.value)} />
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 18 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Initial Available Qty</label>
                  <input type="number" min="0" className="input" style={{ width: "100%" }}
                    value={addAvail} onChange={(e) => setAddAvail(e.target.value)} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Rated Tool Life</label>
                  <input type="number" min="0" className="input" style={{ width: "100%" }} placeholder="e.g. 50"
                    value={addLife} onChange={(e) => setAddLife(e.target.value)} />
                </div>
              </div>

              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setShowAddModal(false)}
                  style={{ background: "#f0f4f8", border: "1px solid #ccc", borderRadius: 6, padding: "8px 16px", cursor: "pointer", fontWeight: 600 }}>
                  Cancel
                </button>
                <button type="submit" disabled={busy}
                  style={{ background: "#1e4e5c", color: "#fff", border: "none", borderRadius: 6, padding: "8px 18px", fontWeight: 700, cursor: busy ? "not-allowed" : "pointer" }}>
                  {busy ? "Saving..." : "Add Tool"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Tool Modal */}
      {editingTool && (
        <div style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)",
          display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000
        }}>
          <div style={{
            background: "#fff", borderRadius: 8, padding: 24, width: 440, maxWidth: "90vw",
            boxShadow: "0 10px 25px rgba(0,0,0,0.2)"
          }}>
            <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 4 }}>Edit Tool: {editingTool.tool_id}</h2>
            <p style={{ fontSize: 12, color: "#6c7a89", marginBottom: 16 }}>
              Change tool properties, location, quantities, or rated life.
            </p>

            <form onSubmit={handleSaveEdit}>
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Tool Name</label>
                <input required className="input" style={{ width: "100%" }}
                  value={editName} onChange={(e) => setEditName(e.target.value)} />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Type</label>
                  <input className="input" style={{ width: "100%" }}
                    value={editType} onChange={(e) => setEditType(e.target.value)} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Location</label>
                  <input className="input" style={{ width: "100%" }}
                    value={editLoc} onChange={(e) => setEditLoc(e.target.value)} />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Available Qty</label>
                  <input type="number" min="0" className="input" style={{ width: "100%" }}
                    value={editAvail} onChange={(e) => setEditAvail(Math.max(0, parseInt(e.target.value) || 0))} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>In Use Qty</label>
                  <input type="number" min="0" className="input" style={{ width: "100%" }}
                    value={editInuse} onChange={(e) => setEditInuse(Math.max(0, parseInt(e.target.value) || 0))} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>W.Regrind</label>
                  <input type="number" min="0" className="input" style={{ width: "100%" }}
                    value={editWregr} onChange={(e) => setEditWregr(Math.max(0, parseInt(e.target.value) || 0))} />
                </div>
              </div>

              <div style={{ marginBottom: 18 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Rated Tool Life</label>
                <input type="number" min="0" className="input" style={{ width: "100%" }} placeholder="e.g. 60"
                  value={editLife} onChange={(e) => setEditLife(e.target.value)} />
              </div>

              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setEditingTool(null)}
                  style={{ background: "#f0f4f8", border: "1px solid #ccc", borderRadius: 6, padding: "8px 16px", cursor: "pointer", fontWeight: 600 }}>
                  Cancel
                </button>
                <button type="submit" disabled={busy}
                  style={{ background: "#1e4e5c", color: "#fff", border: "none", borderRadius: 6, padding: "8px 18px", fontWeight: 700, cursor: busy ? "not-allowed" : "pointer" }}>
                  {busy ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
