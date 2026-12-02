"use client";

import { useState, useMemo } from "react";
import * as XLSX from "xlsx";

export interface MasterToolReportRow {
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
}

export interface IssuedToolReportRow {
  tool_id: string;
  name: string | null;
  type: string | null;
  inuse_qty: number;
  issued_to: string; // Machine, Subcontractor, or Location
  person: string;
  issued_by: string;
  issued_at: string;
  expected_return: string;
  days_out: number;
  is_overdue: boolean;
}

export interface MonthlyToolReportRow {
  month: string;
  tool_id: string;
  name: string | null;
  type: string | null;
  avail_store: number;
  inuse_floor: number;
  qty_issued_month: number;
  qty_returned_month: number;
  qty_broken_month: number;
  qty_regrind_month: number;
  qty_inward_month: number;
  wregr: number;
  scrapped: number;
  total_stock: number;
}

export interface MonthlySummaryKpi {
  month: string;
  total_issued: number;
  total_returned: number;
  total_broken: number;
  total_regrind: number;
  total_inward: number;
  total_available: number;
  total_in_use: number;
}

export default function ReportsDashboard({
  masterRows,
  issuedRows,
  monthlyToolRows,
  monthlySummaries,
  monthsList,
  totalTransactions,
  topIssued,
  typeBreakdown,
}: {
  masterRows: MasterToolReportRow[];
  issuedRows: IssuedToolReportRow[];
  monthlyToolRows: MonthlyToolReportRow[];
  monthlySummaries: Record<string, MonthlySummaryKpi>;
  monthsList: string[];
  totalTransactions: number;
  topIssued: [string, number][];
  typeBreakdown: [string, number][];
}) {
  const [activeTab, setActiveTab] = useState<"monthly" | "master" | "issued" | "analytics">("monthly");
  const [selectedMonth, setSelectedMonth] = useState<string>(monthsList[0] || new Date().toISOString().slice(0, 7));
  const [q, setQ] = useState("");
  const [filterType, setFilterType] = useState("All");
  const [brokenBusy, setBrokenBusy] = useState(false);
  const [brokenError, setBrokenError] = useState("");

  const categories = useMemo(() => {
    const set = new Set(masterRows.map((r) => r.type || "Other"));
    return ["All", ...Array.from(set)];
  }, [masterRows]);

  // Filtered Monthly Rows
  const filteredMonthly = useMemo(() => {
    return monthlyToolRows.filter((r) => {
      if (r.month !== selectedMonth) return false;
      const matchQ =
        !q.trim() ||
        r.tool_id.toLowerCase().includes(q.toLowerCase()) ||
        (r.name && r.name.toLowerCase().includes(q.toLowerCase()));
      const matchType = filterType === "All" || (r.type || "Other") === filterType;
      return matchQ && matchType;
    });
  }, [monthlyToolRows, selectedMonth, q, filterType]);

  // Master tools filtered
  const filteredMaster = useMemo(() => {
    return masterRows.filter((r) => {
      const matchQ =
        !q.trim() ||
        r.tool_id.toLowerCase().includes(q.toLowerCase()) ||
        (r.name && r.name.toLowerCase().includes(q.toLowerCase())) ||
        (r.loc && r.loc.toLowerCase().includes(q.toLowerCase()));
      const matchType = filterType === "All" || (r.type || "Other") === filterType;
      return matchQ && matchType;
    });
  }, [masterRows, q, filterType]);

  // Issued tools filtered
  const filteredIssued = useMemo(() => {
    return issuedRows.filter((r) => {
      const matchQ =
        !q.trim() ||
        r.tool_id.toLowerCase().includes(q.toLowerCase()) ||
        (r.name && r.name.toLowerCase().includes(q.toLowerCase())) ||
        r.issued_to.toLowerCase().includes(q.toLowerCase()) ||
        r.person.toLowerCase().includes(q.toLowerCase());
      const matchType = filterType === "All" || (r.type || "Other") === filterType;
      return matchQ && matchType;
    });
  }, [issuedRows, q, filterType]);

  // KPI calculations for active monthly view
  const currentMonthKpi = monthlySummaries[selectedMonth] || {
    month: selectedMonth,
    total_issued: 0,
    total_returned: 0,
    total_broken: 0,
    total_regrind: 0,
    total_inward: 0,
    total_available: masterRows.reduce((a, b) => a + (b.avail || 0), 0),
    total_in_use: masterRows.reduce((a, b) => a + (b.inuse || 0), 0),
  };

  const totalMasterCount = masterRows.length;
  const totalAvailableQty = masterRows.reduce((a, b) => a + (b.avail || 0), 0);
  const totalInUseQty = masterRows.reduce((a, b) => a + (b.inuse || 0), 0);
  const totalInRegrindQty = masterRows.reduce((a, b) => a + ((b.wregr || 0) + (b.atregr || 0)), 0);
  const totalScrappedQty = masterRows.reduce((a, b) => a + (b.scrap || 0), 0);

  // Excel Export: Monthly Stock & Activity Register
  const exportMonthlyExcel = () => {
    const data = filteredMonthly.map((r) => ({
      "Month": r.month,
      "Tool ID": r.tool_id,
      "Tool Name": r.name ?? "",
      "Category / Type": r.type ?? "",
      "Available (Store)": r.avail_store,
      "In Use (Shop Floor)": r.inuse_floor,
      "Broken / Scrapped (This Month)": r.qty_broken_month,
      "Sent to Regrind (This Month)": r.qty_regrind_month,
      "Issued to Floor (This Month)": r.qty_issued_month,
      "Returned to Store (This Month)": r.qty_returned_month,
      "Inwarded (New Stock This Month)": r.qty_inward_month,
      "Waiting Regrind Balance": r.wregr,
      "Total Scrapped": r.scrapped,
      "Total Physical Stock": r.total_stock,
    }));

    const wb = XLSX.utils.book_new();

    // Summary Sheet
    const summary = [
      { Metric: "Audit Month", Value: selectedMonth },
      { Metric: "Total Available in Store", Value: currentMonthKpi.total_available },
      { Metric: "Total In Use on Shop Floor", Value: currentMonthKpi.total_in_use },
      { Metric: "Tools Broken / Chipped (This Month)", Value: currentMonthKpi.total_broken },
      { Metric: "Tools Sent to Regrind (This Month)", Value: currentMonthKpi.total_regrind },
      { Metric: "Total Qty Issued to Floor (This Month)", Value: currentMonthKpi.total_issued },
      { Metric: "Total Qty Returned to Store (This Month)", Value: currentMonthKpi.total_returned },
      { Metric: "Total Inwarded / New Added (This Month)", Value: currentMonthKpi.total_inward },
      { Metric: "Generated On", Value: new Date().toLocaleString() },
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summary), `Summary_${selectedMonth}`);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), `Monthly_Audit_${selectedMonth}`);

    // Separate focused sheets
    const inUseOnly = data.filter((r) => r["In Use (Shop Floor)"] > 0);
    const brokenOnly = data.filter((r) => r["Broken / Scrapped (This Month)"] > 0);
    const regrindOnly = data.filter((r) => r["Sent to Regrind (This Month)"] > 0);

    if (inUseOnly.length > 0) {
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(inUseOnly), "In Use Tools");
    }
    if (brokenOnly.length > 0) {
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(brokenOnly), "Broken This Month");
    }
    if (regrindOnly.length > 0) {
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(regrindOnly), "Sent to Regrind");
    }

    XLSX.writeFile(wb, `AI_TMS_Monthly_Stock_Audit_${selectedMonth}.xlsx`);
  };

  // Excel Export: ONLY the tools broken in the selected month (built on the server from the ledger, so it is complete).
  const exportBrokenToolsExcel = async () => {
    if (brokenBusy) return;
    setBrokenBusy(true);
    setBrokenError("");
    try {
      const res = await fetch(`/api/reports/broken-tools?month=${encodeURIComponent(selectedMonth)}`, { cache: "no-store" });
      if (!res.ok) {
        let message = "Could not create the broken tools report.";
        try {
          const body = await res.json();
          if (body?.error) message = String(body.error);
        } catch { /* keep the default message */ }
        if (res.status === 401) message = "Your session has ended. Please sign in again.";
        throw new Error(message);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `AI_TMS_Broken_Tools_${selectedMonth}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setBrokenError(err instanceof Error ? err.message : "Could not create the broken tools report.");
    } finally {
      setBrokenBusy(false);
    }
  };

  // Excel Export: Master Data
  const exportMasterExcel = () => {
    const data = filteredMaster.map((r) => ({
      "Tool ID": r.tool_id,
      "Tool Name": r.name ?? "",
      "Class / Type": r.type ?? "",
      Status: r.status,
      Location: r.loc ?? "",
      Available: r.avail,
      "In Use": r.inuse,
      "Waiting Regrind": r.wregr,
      "At Regrind Vendor": r.atregr,
      "Waiting Scrap": r.wscrap,
      Scrapped: r.scrap,
      "Total Owned": r.owned,
      "Tool Life": r.life ?? "—",
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), "Master Tools Inventory");
    XLSX.writeFile(wb, `AI_TMS_Master_Tools_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  // Excel Export: Issued Tools (Where tools are)
  const exportIssuedExcel = () => {
    const data = filteredIssued.map((r) => ({
      "Tool ID": r.tool_id,
      "Tool Name": r.name ?? "",
      "Type": r.type ?? "",
      "Qty In Use": r.inuse_qty,
      "Issued To (Machine / Subcon)": r.issued_to,
      "Taken By (Operator)": r.person,
      "Issued By (Store)": r.issued_by,
      "Issue Date": r.issued_at,
      "Expected Return": r.expected_return || "—",
      "Days Out": r.days_out,
      "Status": r.is_overdue ? "OVERDUE (14+ Days)" : r.days_out >= 7 ? "DUE SOON (7+ Days)" : "ACTIVE",
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), "Tools Issued Report");
    XLSX.writeFile(wb, `AI_TMS_Issued_Tools_Report_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* KPI Overview Cards */}
      {activeTab === "monthly" ? (
        <div className="grid-kpi">
          <div className="kpi accent">
            <div className="k">Month: {selectedMonth}</div>
            <div className="v">{filteredMonthly.length.toLocaleString()} tools</div>
          </div>
          <div className="kpi">
            <div className="k">Available in Store</div>
            <div className="v" style={{ color: "#1f6a4a" }}>
              {currentMonthKpi.total_available.toLocaleString()}
            </div>
          </div>
          <div className="kpi">
            <div className="k">In Use on Floor</div>
            <div className="v" style={{ color: "#1e4e6b" }}>
              {currentMonthKpi.total_in_use.toLocaleString()}
            </div>
          </div>
          <div className="kpi">
            <div className="k">Broken / Scrapped (Month)</div>
            <div className="v" style={{ color: "#c53030" }}>
              {currentMonthKpi.total_broken.toLocaleString()}
            </div>
          </div>
          <div className="kpi">
            <div className="k">Sent to Regrind (Month)</div>
            <div className="v" style={{ color: "#d69e2e" }}>
              {currentMonthKpi.total_regrind.toLocaleString()}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid-kpi">
          <div className="kpi accent">
            <div className="k">Total Tools Master</div>
            <div className="v">{totalMasterCount.toLocaleString()}</div>
          </div>
          <div className="kpi">
            <div className="k">Available in Store</div>
            <div className="v" style={{ color: "#1f6a4a" }}>
              {totalAvailableQty.toLocaleString()}
            </div>
          </div>
          <div className="kpi">
            <div className="k">Currently In Use</div>
            <div className="v" style={{ color: "#1e4e6b" }}>
              {totalInUseQty.toLocaleString()}
            </div>
          </div>
          <div className="kpi">
            <div className="k">In Regrind Loop</div>
            <div className="v" style={{ color: "#8a5a12" }}>
              {totalInRegrindQty.toLocaleString()}
            </div>
          </div>
          <div className="kpi">
            <div className="k">Scrapped</div>
            <div className="v" style={{ color: "#5b636e" }}>
              {totalScrappedQty.toLocaleString()}
            </div>
          </div>
        </div>
      )}

      {/* Tabs Toolbar */}
      <div className="toolbar" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
        <button
          className={activeTab === "monthly" ? "btn" : "btn-ghost"}
          style={{
            padding: "8px 16px",
            borderRadius: 6,
            cursor: "pointer",
            fontWeight: 700,
            border: activeTab === "monthly" ? "1px solid var(--steel)" : "1px solid var(--line)",
          }}
          onClick={() => setActiveTab("monthly")}
        >
          📅 Monthly Stock &amp; Audit ({selectedMonth})
        </button>

        <button
          className={activeTab === "master" ? "btn" : "btn-ghost"}
          style={{
            padding: "8px 16px",
            borderRadius: 6,
            cursor: "pointer",
            border: activeTab === "master" ? "1px solid var(--steel)" : "1px solid var(--line)",
          }}
          onClick={() => setActiveTab("master")}
        >
          📦 Total Master Data ({masterRows.length})
        </button>

        <button
          className={activeTab === "issued" ? "btn" : "btn-ghost"}
          style={{
            padding: "8px 16px",
            borderRadius: 6,
            cursor: "pointer",
            border: activeTab === "issued" ? "1px solid var(--steel)" : "1px solid var(--line)",
          }}
          onClick={() => setActiveTab("issued")}
        >
          📍 Issued Tools &amp; Where Placed ({issuedRows.length})
        </button>

        <button
          className={activeTab === "analytics" ? "btn" : "btn-ghost"}
          style={{
            padding: "8px 16px",
            borderRadius: 6,
            cursor: "pointer",
            border: activeTab === "analytics" ? "1px solid var(--steel)" : "1px solid var(--line)",
          }}
          onClick={() => setActiveTab("analytics")}
        >
          📊 Movement Analytics
        </button>

        <div className="spacer" />

        {activeTab !== "analytics" && (
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            {activeTab === "monthly" && (
              <select
                className="select"
                style={{ width: "auto", fontSize: 12, padding: "6px 10px", fontWeight: 700 }}
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
              >
                {monthsList.map((m) => (
                  <option key={m} value={m}>
                    Month: {m}
                  </option>
                ))}
              </select>
            )}

            <select
              className="select"
              style={{ width: "auto", fontSize: 12, padding: "6px 10px" }}
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              className="input"
              style={{ maxWidth: 220, fontSize: 12, padding: "6px 10px" }}
              placeholder={
                activeTab === "monthly"
                  ? "Search tool ID or name…"
                  : activeTab === "master"
                  ? "Search Master Tool ID, name…"
                  : "Search tool, machine, person…"
              }
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            {activeTab === "monthly" && (
              <button
                className="btn"
                title={`Download only the tools broken in ${selectedMonth}`}
                disabled={brokenBusy}
                style={{
                  padding: "6px 14px",
                  fontSize: 12,
                  fontWeight: 700,
                  background: "#fff",
                  color: "#c53030",
                  border: "1px solid #c53030",
                  borderRadius: 6,
                  cursor: brokenBusy ? "wait" : "pointer",
                  opacity: brokenBusy ? 0.7 : 1,
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                }}
                onClick={exportBrokenToolsExcel}
              >
                <span>⬇</span> {brokenBusy ? "Preparing…" : `Broken Tools Only (${currentMonthKpi.total_broken.toLocaleString()})`}
              </button>
            )}
            <button
              className="btn"
              style={{
                padding: "6px 14px",
                fontSize: 12,
                fontWeight: 700,
                background: "#2e7d32",
                color: "#fff",
                border: "none",
                borderRadius: 6,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 5,
              }}
              onClick={
                activeTab === "monthly"
                  ? exportMonthlyExcel
                  : activeTab === "master"
                  ? exportMasterExcel
                  : exportIssuedExcel
              }
            >
              <span>⬇</span> Export Excel (.xlsx)
            </button>
          </div>
        )}
      </div>

      {brokenError && (
        <div role="alert" style={{ background: "#fdecec", border: "1px solid #f5b5b5", color: "#9b1c1c", padding: "8px 12px", borderRadius: 6, fontSize: 13 }}>
          {brokenError}
        </div>
      )}

      {/* TAB 0: Monthly Stock & Audit (Available, In Use, Broken, Regrind) */}
      {activeTab === "monthly" && (
        <div className="panel">
          <div className="panel-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span>
              Monthly Stock Register for <b>{selectedMonth}</b> — Available, In Use, Broken &amp; Sent to Regrind
            </span>
            <span className="muted" style={{ fontSize: 12 }}>
              Showing {filteredMonthly.length} tools
            </span>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table className="tbl">
              <thead>
                <tr>
                  <th>Tool ID</th>
                  <th>Tool Name</th>
                  <th>Category</th>
                  <th className="num" style={{ color: "#1f6a4a", fontWeight: 700 }}>Available (Store)</th>
                  <th className="num" style={{ color: "#1e4e6b", fontWeight: 700 }}>In Use (Floor)</th>
                  <th className="num" style={{ color: "#c53030", fontWeight: 700 }}>Broken / Scrapped</th>
                  <th className="num" style={{ color: "#d69e2e", fontWeight: 700 }}>Sent to Regrind</th>
                  <th className="num">Issued (Month)</th>
                  <th className="num">Returned (Month)</th>
                  <th className="num">W-Regr</th>
                  <th className="num">Scrapped Total</th>
                </tr>
              </thead>
              <tbody>
                {filteredMonthly.map((r) => (
                  <tr key={`${r.month}-${r.tool_id}`}>
                    <td className="id" style={{ fontWeight: 600 }}>
                      {r.tool_id}
                    </td>
                    <td>{r.name || "—"}</td>
                    <td className="muted">{r.type || "—"}</td>
                    <td className="num" style={{ fontWeight: 700, color: r.avail_store > 0 ? "#1f6a4a" : "inherit" }}>
                      {r.avail_store}
                    </td>
                    <td className="num" style={{ fontWeight: 700, color: r.inuse_floor > 0 ? "#1e4e6b" : "inherit" }}>
                      {r.inuse_floor}
                    </td>
                    <td className="num" style={{ fontWeight: r.qty_broken_month > 0 ? 800 : 400, color: r.qty_broken_month > 0 ? "#c53030" : "inherit" }}>
                      {r.qty_broken_month > 0 ? (
                        <span className="chip chip-wscrap">{r.qty_broken_month}</span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="num" style={{ fontWeight: r.qty_regrind_month > 0 ? 800 : 400, color: r.qty_regrind_month > 0 ? "#d69e2e" : "inherit" }}>
                      {r.qty_regrind_month > 0 ? (
                        <span className="chip chip-wregr">{r.qty_regrind_month}</span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="num">{r.qty_issued_month || "—"}</td>
                    <td className="num">{r.qty_returned_month || "—"}</td>
                    <td className="num">{r.wregr}</td>
                    <td className="num">{r.scrapped}</td>
                  </tr>
                ))}
                {filteredMonthly.length === 0 && (
                  <tr>
                    <td colSpan={11} className="muted" style={{ textAlign: "center", padding: 32 }}>
                      No tool records found for the selected month and filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 1: Total Master Data Report */}
      {activeTab === "master" && (
        <div className="panel">
          <div className="panel-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span>Complete Master Inventory &amp; Total Quantity Breakdown</span>
            <span className="muted" style={{ fontSize: 12 }}>
              Showing {filteredMaster.length} of {masterRows.length} tools
            </span>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table className="tbl">
              <thead>
                <tr>
                  <th>Tool ID</th>
                  <th>Tool Name</th>
                  <th>Class / Type</th>
                  <th>Status</th>
                  <th>Location</th>
                  <th className="num">Avail</th>
                  <th className="num">In Use</th>
                  <th className="num">W-Regr</th>
                  <th className="num">At Vendor</th>
                  <th className="num">Scrap</th>
                  <th className="num">Total Owned</th>
                </tr>
              </thead>
              <tbody>
                {filteredMaster.map((r) => (
                  <tr key={r.tool_id}>
                    <td className="id" style={{ fontWeight: 600 }}>
                      {r.tool_id}
                    </td>
                    <td>{r.name || "—"}</td>
                    <td className="muted">{r.type || "—"}</td>
                    <td>
                      <span
                        className={
                          "chip " +
                          (r.avail > 0
                            ? "chip-avail"
                            : r.inuse > 0
                            ? "chip-inuse"
                            : r.wregr > 0
                            ? "chip-wregr"
                            : "chip-scrap")
                        }
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="muted">{r.loc || "VSPL store"}</td>
                    <td className="num" style={{ fontWeight: 700, color: "var(--steel)" }}>
                      {r.avail}
                    </td>
                    <td className="num" style={{ fontWeight: 700, color: "var(--amber)" }}>
                      {r.inuse}
                    </td>
                    <td className="num">{r.wregr}</td>
                    <td className="num">{r.atregr}</td>
                    <td className="num">{r.scrap}</td>
                    <td className="num" style={{ fontWeight: 700 }}>
                      {r.owned}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Issued Tools & Where Placed */}
      {activeTab === "issued" && (
        <div className="panel">
          <div className="panel-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span>Active Issued Tools &amp; Placement Location</span>
            <span className="muted" style={{ fontSize: 12 }}>
              {filteredIssued.length} tools currently issued
            </span>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table className="tbl">
              <thead>
                <tr>
                  <th>Tool ID</th>
                  <th>Tool Name</th>
                  <th className="num">Qty In Use</th>
                  <th>Placed At (Machine / Subcon)</th>
                  <th>Taken By</th>
                  <th>Issued By</th>
                  <th>Issue Date</th>
                  <th>Expected Return</th>
                  <th className="num">Days Out</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredIssued.map((r, i) => (
                  <tr key={`${r.tool_id}-${i}`}>
                    <td className="id" style={{ fontWeight: 600 }}>
                      {r.tool_id}
                    </td>
                    <td>{r.name || "—"}</td>
                    <td className="num" style={{ fontWeight: 700, color: "var(--steel)" }}>
                      {r.inuse_qty}
                    </td>
                    <td style={{ fontWeight: 600 }}>
                      <span className="chip chip-inuse" style={{ fontSize: 12 }}>
                        {r.issued_to}
                      </span>
                    </td>
                    <td>{r.person || "—"}</td>
                    <td className="muted">{r.issued_by || "—"}</td>
                    <td className="muted" style={{ fontSize: 12 }}>
                      {r.issued_at
                        ? new Date(r.issued_at).toLocaleString("en-GB", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "—"}
                    </td>
                    <td className="muted" style={{ fontSize: 12 }}>
                      {r.expected_return || "—"}
                    </td>
                    <td
                      className="num"
                      style={{
                        fontWeight: 700,
                        color: r.is_overdue ? "var(--danger)" : r.days_out >= 7 ? "var(--warn)" : "inherit",
                      }}
                    >
                      {r.days_out}d
                    </td>
                    <td>
                      {r.is_overdue ? (
                        <span className="chip chip-wscrap" style={{ fontWeight: 700 }}>
                          OVERDUE (14+ d)
                        </span>
                      ) : r.days_out >= 7 ? (
                        <span className="chip chip-wregr" style={{ fontWeight: 700 }}>
                          DUE SOON
                        </span>
                      ) : (
                        <span className="chip chip-avail">ACTIVE</span>
                      )}
                    </td>
                  </tr>
                ))}
                {filteredIssued.length === 0 && (
                  <tr>
                    <td colSpan={10} className="muted" style={{ textAlign: "center", padding: 32 }}>
                      No tools currently issued to machines or subcontractors. All usable stock is in the store.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Movement Analytics */}
      {activeTab === "analytics" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
          <div className="panel">
            <div className="panel-head">Transactions by Type ({totalTransactions} total)</div>
            <div className="panel-pad">
              {typeBreakdown.map(([type, count]) => {
                const max = Math.max(1, ...typeBreakdown.map(([, c]) => c));
                return (
                  <div key={type} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                    <span className="chip chip-inuse" style={{ minWidth: 80, textAlign: "center" }}>
                      {type}
                    </span>
                    <div
                      style={{
                        flex: 1,
                        background: "var(--panel-2)",
                        borderRadius: 4,
                        height: 10,
                        overflow: "hidden",
                      }}
                    >
                      <div style={{ width: `${(count / max) * 100}%`, height: "100%", background: "var(--steel)" }} />
                    </div>
                    <span className="muted" style={{ fontSize: 12, minWidth: 36, textAlign: "right" }}>
                      {count}
                    </span>
                  </div>
                );
              })}
              {typeBreakdown.length === 0 && <div className="muted">No transactions recorded yet.</div>}
            </div>
          </div>

          <div className="panel">
            <div className="panel-head">Top 10 Most-Issued Tools</div>
            <div style={{ overflowX: "auto" }}>
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Tool ID</th>
                    <th className="num">Quantity Issued</th>
                  </tr>
                </thead>
                <tbody>
                  {topIssued.map(([id, count]) => (
                    <tr key={id}>
                      <td className="id">{id}</td>
                      <td className="num">{count}</td>
                    </tr>
                  ))}
                  {topIssued.length === 0 && (
                    <tr>
                      <td colSpan={2} className="muted" style={{ textAlign: "center", padding: 20 }}>
                        No issue events yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
