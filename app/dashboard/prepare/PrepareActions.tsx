"use client";
import { useState, useMemo } from "react";

export interface PrepRow {
  tool_id: string;
  name: string | null;
  where: string;
  since: string | null;
  by: string | null;
  issuedBy: string | null;
  inuseQty: number;
  currentLife: number | null;
  expectedLife?: number | null;
  lifeUom?: string | null;
}

type SectionKey = "inUse" | "atVendor" | "waitingRegrind";

function fmtDate(ts: string | null) {
  if (!ts) return "—";
  const d = new Date(ts);
  return isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

function daysSince(ts: string | null) {
  if (!ts) return null;
  return Math.max(0, Math.round((Date.now() - new Date(ts).getTime()) / 86400000));
}

function urgencyOf(days: number | null): "fresh" | "due-soon" | "overdue" {
  if (days == null) return "fresh";
  if (days >= 14) return "overdue";
  if (days >= 7) return "due-soon";
  return "fresh";
}

const URGENCY_CHIP = { overdue: "chip-wscrap", "due-soon": "chip-wregr", fresh: "chip-avail" } as const;
const URGENCY_LABEL = { overdue: "Overdue", "due-soon": "Due soon", fresh: "On time" } as const;

export default function PrepareActions({
  inUse,
  atVendor,
  waitingRegrind,
  person,
}: {
  inUse: PrepRow[];
  atVendor: PrepRow[];
  waitingRegrind: PrepRow[];
  person: string;
}) {
  const [data, setData] = useState({ inUse, atVendor, waitingRegrind });
  const [vendorInputs, setVendorInputs] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ ok: boolean; t: string } | null>(null);

  // Search filter query
  const [searchQuery, setSearchQuery] = useState("");
  const [urgencyFilter, setUrgencyFilter] = useState<string>("All");

  // Return modal state
  const [returnTarget, setReturnTarget] = useState<PrepRow | null>(null);
  const [returnQty, setReturnQty] = useState<number>(1);
  const [returnCondition, setReturnCondition] = useState<string>("Good");
  const [returnLifeRun, setReturnLifeRun] = useState<string>("");
  const [returnRemarks, setReturnRemarks] = useState<string>("");

  // Live KPIs
  const totalOut = data.inUse.length + data.atVendor.length;
  const overdueCount = [...data.inUse, ...data.atVendor].filter((r) => urgencyOf(daysSince(r.since)) === "overdue").length;
  const dueSoonCount = [...data.inUse, ...data.atVendor].filter((r) => urgencyOf(daysSince(r.since)) === "due-soon").length;

  // Filter inUse items by search and urgency
  const filteredInUse = useMemo(() => {
    return data.inUse.filter((r) => {
      const matchQ =
        !searchQuery.trim() ||
        r.tool_id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (r.name && r.name.toLowerCase().includes(searchQuery.toLowerCase())) ||
        r.where.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (r.by && r.by.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (r.issuedBy && r.issuedBy.toLowerCase().includes(searchQuery.toLowerCase()));

      const u = urgencyOf(daysSince(r.since));
      const matchUrgency = urgencyFilter === "All" || u === urgencyFilter;

      return matchQ && matchUrgency;
    });
  }, [data.inUse, searchQuery, urgencyFilter]);

  // Open Return Modal
  function openReturnModal(row: PrepRow) {
    setReturnTarget(row);
    setReturnQty(1);
    setReturnCondition("Good");
    setReturnLifeRun("");
    setReturnRemarks("");
  }

  // Submit Return Transaction
  async function submitReturn(e: React.FormEvent) {
    e.preventDefault();
    if (!returnTarget || busyId) return;

    const row = returnTarget;
    setBusyId(row.tool_id);
    setToast(null);

    const qty = Math.max(1, Math.min(row.inuseQty, returnQty));
    const lifeValue = returnLifeRun.trim() ? parseFloat(returnLifeRun) : null;

    // Condition mapping: If Good -> RECEIVE, if Worn-out / Chip-off / Broken -> CHIPOFF with condition
    let txnType = "RECEIVE";
    let condition = returnCondition;
    if (returnCondition === "Worn-out" || returnCondition === "Broken" || returnCondition === "Chipped") {
      txnType = "CHIPOFF";
    }

    const txn = {
      id: row.tool_id,
      type: txnType,
      qty: qty,
      person: person || "Store",
      machine: row.where,
      tofrom: "Store Return",
      dc: "",
      condition: condition,
      life: lifeValue,
      remark: (() => {
        const base = returnRemarks.trim();
        const totalLife = (Number(row.currentLife) || 0) + (lifeValue || 0);
        const ratingNote = row.expectedLife ? ` [Ran ${totalLife}m / ${row.expectedLife}m vendor limit]` : "";
        if (base) return `${base}${ratingNote}`;
        return `Returned from ${row.where} (Life: +${lifeValue ?? 0}m)${ratingNote}`;
      })(),
    };

    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ txns: [txn] }),
      });
      const json = await res.json();
      const result = json.results?.[0];

      if (result?.ok) {
        // Decrease inuse count or remove if all returned
        setData((d) => {
          const remainingInUse = row.inuseQty - qty;
          let newInUse = d.inUse;
          if (remainingInUse <= 0) {
            newInUse = d.inUse.filter((r) => r.tool_id !== row.tool_id);
          } else {
            newInUse = d.inUse.map((r) =>
              r.tool_id === row.tool_id
                ? {
                    ...r,
                    inuseQty: remainingInUse,
                    currentLife:
                      lifeValue != null
                        ? Number(((Number(r.currentLife) || 0) + lifeValue).toFixed(2))
                        : r.currentLife,
                  }
                : r
            );
          }
          return { ...d, inUse: newInUse };
        });

        const lifeMsg = lifeValue != null ? ` · Life logged: +${lifeValue}` : "";
        setToast({
          ok: true,
          t: `Successfully returned ${qty}x ${row.tool_id} (${result.txn_id})${lifeMsg}`,
        });
        setReturnTarget(null);
      } else {
        setToast({ ok: false, t: `${row.tool_id}: ${result?.errors?.join("; ") ?? "Return blocked"}` });
      }
    } catch {
      setToast({ ok: false, t: "Network error while processing return." });
    } finally {
      setBusyId(null);
    }
  }

  // Act on vendor receipt or dispatch
  async function act(section: SectionKey, row: PrepRow, txnType: string, tofrom: string, machine: string) {
    if (busyId) return;
    setBusyId(row.tool_id);
    setToast(null);

    const txn = {
      id: row.tool_id,
      type: txnType,
      qty: 1,
      person,
      machine,
      tofrom,
      dc: "",
      condition: "",
      life: null,
      remark: "Posted via In Use Tools",
    };

    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ txns: [txn] }),
      });
      const json = await res.json();
      const result = json.results?.[0];
      if (result?.ok) {
        setData((d) => ({ ...d, [section]: d[section].filter((r) => r.tool_id !== row.tool_id) }));
        setToast({ ok: true, t: `${txnType} posted for ${row.tool_id} (${result.txn_id})` });
      } else {
        setToast({ ok: false, t: `${row.tool_id}: ${result?.errors?.join("; ") ?? "blocked"}` });
      }
    } catch {
      setToast({ ok: false, t: "Network error." });
    } finally {
      setBusyId(null);
    }
  }

  const sortByUrgency = (rows: PrepRow[]) =>
    [...rows].sort((a, b) => {
      const rank = { overdue: 0, "due-soon": 1, fresh: 2 };
      const ua = urgencyOf(daysSince(a.since)),
        ub = urgencyOf(daysSince(b.since));
      if (rank[ua] !== rank[ub]) return rank[ua] - rank[ub];
      return (daysSince(b.since) ?? 0) - (daysSince(a.since) ?? 0);
    });

  return (
    <>
      {/* KPI Cards */}
      <div className="grid-kpi" style={{ marginBottom: 20 }}>
        <div className="kpi accent">
          <div className="k">Tools out</div>
          <div className="v">{totalOut}</div>
        </div>
        <div className="kpi">
          <div className="k">Due soon (7d+)</div>
          <div className="v" style={{ color: "#d69e2e" }}>
            {dueSoonCount}
          </div>
        </div>
        <div className="kpi">
          <div className="k">Overdue (14d+)</div>
          <div className="v" style={{ color: "#e53e3e" }}>
            {overdueCount}
          </div>
        </div>
        <div className="kpi">
          <div className="k">Waiting dispatch</div>
          <div className="v">{data.waitingRegrind.length}</div>
        </div>
      </div>

      {toast && (
        <div
          className="panel"
          style={{
            padding: "12px 16px",
            marginBottom: 16,
            borderRadius: 6,
            background: toast.ok ? "#def7ec" : "#fde8e8",
            borderColor: toast.ok ? "var(--ok, #319795)" : "var(--danger, #e53e3e)",
            color: toast.ok ? "#03543f" : "#9b1c1c",
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          {toast.t}
        </div>
      )}

      {/* Return Modal with Tool Life run capturing */}
      {returnTarget && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
          }}
        >
          <div
            style={{
              background: "#fff",
              borderRadius: 8,
              padding: 24,
              width: 480,
              maxWidth: "92vw",
              boxShadow: "0 10px 25px rgba(0,0,0,0.25)",
            }}
          >
            <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 4 }}>
              Return Tool: {returnTarget.tool_id}
            </h2>
            <p style={{ fontSize: 12, color: "#6c7a89", marginBottom: 16 }}>
              {returnTarget.name || "Tool"} · Issued to: <b>{returnTarget.where}</b>
            </p>

            <form onSubmit={submitReturn}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 14 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                    Return Quantity (Max: {returnTarget.inuseQty})
                  </label>
                  <input
                    type="number"
                    min="1"
                    max={returnTarget.inuseQty}
                    required
                    className="input"
                    style={{ width: "100%" }}
                    value={returnQty}
                    onChange={(e) => setReturnQty(Math.max(1, Math.min(returnTarget.inuseQty, parseInt(e.target.value) || 1)))}
                  />
                </div>

                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                    Tool Condition
                  </label>
                  <select
                    className="select"
                    style={{ width: "100%" }}
                    value={returnCondition}
                    onChange={(e) => setReturnCondition(e.target.value)}
                  >
                    <option value="Good">Good (Back to Available)</option>
                    <option value="Worn-out">Worn-out (Needs Regrind)</option>
                    <option value="Chipped">Chipped (Needs Regrind)</option>
                    <option value="Broken">Broken (Send to Scrap)</option>
                  </select>
                </div>
              </div>

              {/* Tool Life Run Input */}
              <div style={{ marginBottom: 14, background: "#f8fafc", padding: 12, borderRadius: 6, border: "1px solid #e2e8f0" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4, flexWrap: "wrap", gap: 4 }}>
                  <label style={{ fontSize: 12, fontWeight: 700, color: "#1e4e5c" }}>
                    ⏱ Tool Life Run on this job ({returnTarget.lifeUom || "Meters"})
                  </label>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11 }}>
                    <span style={{ color: "#64748b" }}>
                      Current: <b>{returnTarget.currentLife ?? 0}m</b>
                    </span>
                    {returnTarget.expectedLife && Number(returnTarget.expectedLife) > 0 ? (
                      <span style={{ color: "#1e40af", fontWeight: 700, background: "#dbeafe", padding: "1px 6px", borderRadius: 3 }}>
                        Vendor Limit: {returnTarget.expectedLife}m
                      </span>
                    ) : null}
                  </div>
                </div>
                <input
                  type="number"
                  step="any"
                  min="0"
                  placeholder="e.g. 3 or 4 (meters run)"
                  className="input"
                  style={{ width: "100%", background: "#fff" }}
                  value={returnLifeRun}
                  onChange={(e) => setReturnLifeRun(e.target.value)}
                />
                {(() => {
                  const run = parseFloat(returnLifeRun) || 0;
                  const curr = Number(returnTarget.currentLife) || 0;
                  const total = curr + run;
                  const rated = returnTarget.expectedLife && Number(returnTarget.expectedLife) > 0 ? Number(returnTarget.expectedLife) : null;
                  const isDamaged = returnCondition === "Broken" || returnCondition === "Chipped" || returnCondition === "Worn-out";

                  if (rated && run > 0) {
                    const pct = Math.min(100, Math.round((total / rated) * 100));
                    return (
                      <div style={{ marginTop: 6, display: "flex", flexDirection: "column", gap: 3 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, fontWeight: 600 }}>
                          <span>Projected Total: {total.toFixed(1)}m / {rated}m</span>
                          <span style={{ color: pct >= 90 ? "#dc2626" : pct >= 70 ? "#d97706" : "#16a34a" }}>{pct}% of vendor rating</span>
                        </div>
                        {isDamaged && total < rated && (
                          <div style={{ fontSize: 11, color: "#dc2626", background: "#fef2f2", padding: "4px 8px", borderRadius: 4, fontWeight: 600, border: "1px solid #fecaca" }}>
                            ⚠️ Premature failure: Broke at {total.toFixed(1)}m against {rated}m vendor rating (only {pct}% achieved). Keep this record for vendor warranty/bargain!
                          </div>
                        )}
                      </div>
                    );
                  }
                  if (rated && isDamaged && curr < rated) {
                    const pct = Math.min(100, Math.round((curr / rated) * 100));
                    return (
                      <div style={{ marginTop: 6, fontSize: 11, color: "#dc2626", background: "#fef2f2", padding: "4px 8px", borderRadius: 4, fontWeight: 600, border: "1px solid #fecaca" }}>
                        ⚠️ Premature failure: Broke at {curr}m against {rated}m vendor rating (only {pct}% achieved). Keep this record for vendor warranty/bargain!
                      </div>
                    );
                  }
                  return (
                    <span style={{ fontSize: 11, color: "#64748b", marginTop: 4, display: "block" }}>
                      Captures how much life was consumed while running on {returnTarget.where}.
                    </span>
                  );
                })()}
              </div>

              <div style={{ marginBottom: 18 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                  Remarks / Notes (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Finished batch #104 on Makino"
                  className="input"
                  style={{ width: "100%" }}
                  value={returnRemarks}
                  onChange={(e) => setReturnRemarks(e.target.value)}
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button
                  type="button"
                  className="btn-ghost"
                  style={{ border: "1px solid #cbd5e1", borderRadius: 6, padding: "8px 14px", cursor: "pointer" }}
                  onClick={() => setReturnTarget(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn"
                  style={{
                    background: "#1e4e5c",
                    color: "#fff",
                    border: "none",
                    borderRadius: 6,
                    padding: "8px 18px",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                  disabled={busyId === returnTarget.tool_id}
                >
                  {busyId === returnTarget.tool_id ? "Processing…" : "Confirm Return"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SECTION 1: Take back from operations (In Use) */}
      <div className="panel" style={{ marginBottom: 16 }}>
        <div className="panel-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>Take back from operations</span>
          <span className="muted" style={{ fontSize: 12 }}>
            {filteredInUse.length} shown of {data.inUse.length} in use
          </span>
        </div>

        <div className="panel-pad">
          {/* Search Filter Toolbar */}
          <div
            className="toolbar"
            style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 14, flexWrap: "wrap" }}
          >
            <input
              className="input"
              style={{ maxWidth: 320 }}
              placeholder="Search Tool ID, Name, Machine, Operator…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />

            <select
              className="select"
              style={{ maxWidth: 180 }}
              value={urgencyFilter}
              onChange={(e) => setUrgencyFilter(e.target.value)}
            >
              <option value="All">All Urgency Statuses</option>
              <option value="overdue">Overdue (14d+)</option>
              <option value="due-soon">Due soon (7d+)</option>
              <option value="fresh">On time (Fresh)</option>
            </select>

            <div className="spacer" />

            <span className="muted" style={{ fontSize: 12 }}>
              Click <b>Return Tool</b> to log return &amp; record tool life run
            </span>
          </div>

          <div style={{ overflow: "auto", maxHeight: "55vh" }}>
            <table className="tbl">
              <thead>
                <tr>
                  <th>Tool ID</th>
                  <th>Name</th>
                  <th className="num">In Use Qty</th>
                  <th>Machine / Location</th>
                  <th>Taken by</th>
                  <th>Issued by</th>
                  <th>Since</th>
                  <th className="right">Out</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {sortByUrgency(filteredInUse).map((r, i) => {
                  const d = daysSince(r.since);
                  const u = urgencyOf(d);
                  return (
                    <tr key={`${r.tool_id}-${i}`}>
                      <td className="id" style={{ fontWeight: 600 }}>
                        {r.tool_id}
                      </td>
                      <td className="muted">{r.name || "—"}</td>
                      <td className="num" style={{ fontWeight: 700, color: "#1e4e6b" }}>
                        {r.inuseQty}
                      </td>
                      <td className="id" style={{ fontSize: 12 }}>
                        {r.where}
                      </td>
                      <td>{r.by || "—"}</td>
                      <td>{r.issuedBy || "—"}</td>
                      <td className="muted">{fmtDate(r.since)}</td>
                      <td className="num">{d != null ? `${d}d` : "—"}</td>
                      <td>
                        <span className={"chip " + URGENCY_CHIP[u]}>{URGENCY_LABEL[u]}</span>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <button
                          className="btn"
                          style={{
                            padding: "6px 12px",
                            fontSize: 12,
                            fontWeight: 700,
                            background: "#1e4e5c",
                            color: "#fff",
                            border: "none",
                            borderRadius: 6,
                            cursor: "pointer",
                          }}
                          disabled={busyId === r.tool_id}
                          onClick={() => openReturnModal(r)}
                        >
                          Return Tool ⏱
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filteredInUse.length === 0 && (
                  <tr>
                    <td colSpan={10} className="muted" style={{ textAlign: "center", padding: 24 }}>
                      {searchQuery || urgencyFilter !== "All"
                        ? "No in-use tools match your search criteria."
                        : "No tools currently issued out."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* SECTION 2: Receive from vendor */}
      <div className="panel" style={{ marginBottom: 16 }}>
        <div className="panel-head">
          <span>Receive from vendor</span>
          <span className="muted">{data.atVendor.length}</span>
        </div>
        <div className="panel-pad">
          <p className="muted" style={{ fontSize: 12, marginTop: 0 }}>
            Tools at the regrind vendor — receive back into inventory when they return.
          </p>
          <div style={{ overflow: "auto", maxHeight: "48vh" }}>
            <table className="tbl">
              <thead>
                <tr>
                  <th>Tool ID</th>
                  <th>Name</th>
                  <th>Vendor</th>
                  <th>Sent by</th>
                  <th>Since</th>
                  <th className="right">Out</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {sortByUrgency(data.atVendor).map((r, i) => {
                  const d = daysSince(r.since);
                  const u = urgencyOf(d);
                  return (
                    <tr key={`${r.tool_id}-${i}`}>
                      <td className="id">{r.tool_id}</td>
                      <td className="muted">{r.name || "—"}</td>
                      <td className="id" style={{ fontSize: 12 }}>
                        {r.where}
                      </td>
                      <td>{r.by || "—"}</td>
                      <td className="muted">{fmtDate(r.since)}</td>
                      <td className="num">{d != null ? `${d}d` : "—"}</td>
                      <td>
                        <span className={"chip " + URGENCY_CHIP[u]}>{URGENCY_LABEL[u]}</span>
                      </td>
                      <td>
                        <button
                          className="btn"
                          style={{ padding: "5px 10px", fontSize: 12 }}
                          disabled={busyId === r.tool_id}
                          onClick={() => act("atVendor", r, "RECEIPT", r.where, "")}
                        >
                          {busyId === r.tool_id ? "…" : "Receipt ←"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {data.atVendor.length === 0 && (
                  <tr>
                    <td colSpan={8} className="muted" style={{ textAlign: "center", padding: 20 }}>
                      No tools currently at vendor.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* SECTION 3: Dispatch for regrind */}
      <div className="panel">
        <div className="panel-head">
          <span>Dispatch for regrind</span>
          <span className="muted">{data.waitingRegrind.length}</span>
        </div>
        <div className="panel-pad">
          <p className="muted" style={{ fontSize: 12, marginTop: 0 }}>
            Waiting-regrind tools ready to send out. Type the vendor name before dispatching.
          </p>
          <div style={{ overflow: "auto", maxHeight: "48vh" }}>
            <table className="tbl">
              <thead>
                <tr>
                  <th>Tool ID</th>
                  <th>Name</th>
                  <th>Vendor</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data.waitingRegrind.map((r, i) => (
                  <tr key={`${r.tool_id}-${i}`}>
                    <td className="id">{r.tool_id}</td>
                    <td className="muted">{r.name || "—"}</td>
                    <td>
                      <input
                        className="input"
                        placeholder="Vendor name"
                        style={{ minWidth: 160 }}
                        value={vendorInputs[r.tool_id] ?? ""}
                        onChange={(e) => setVendorInputs((v) => ({ ...v, [r.tool_id]: e.target.value }))}
                      />
                    </td>
                    <td>
                      <button
                        className="btn"
                        style={{ padding: "5px 10px", fontSize: 12 }}
                        disabled={busyId === r.tool_id || !(vendorInputs[r.tool_id] ?? "").trim()}
                        onClick={() =>
                          act("waitingRegrind", r, "DISPATCH", (vendorInputs[r.tool_id] ?? "").trim(), "")
                        }
                      >
                        {busyId === r.tool_id ? "…" : "Dispatch →"}
                      </button>
                    </td>
                  </tr>
                ))}
                {data.waitingRegrind.length === 0 && (
                  <tr>
                    <td colSpan={4} className="muted" style={{ textAlign: "center", padding: 20 }}>
                      No tools waiting for regrind dispatch.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
