"use client";
import { useMemo, useState } from "react";
import * as XLSX from "xlsx";

export interface LedgerRow {
  id: number;
  ts: string;
  tool_id: string;
  txn_type: string;
  qty: number;
  person: string | null;
  machine: string | null;
  tofrom: string | null;
  condition: string | null;
  remarks: string | null;
}

const CHIP: Record<string, string> = {
  INWARD: "chip-avail",
  ISSUE: "chip-inuse",
  RECEIVE: "chip-avail",
  RETURN: "chip-avail",
  CHIPOFF: "chip-wregr",
  DISPATCH: "chip-atregr",
  RECEIPT: "chip-avail",
  SCRAP: "chip-wscrap",
};

const dateKey = (ts: string) => (ts ? ts.slice(0, 10) : "undated");
const today = new Date().toISOString().slice(0, 10);
const yday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
const dayLabel = (d: string) => (d === today ? "Today" : d === yday ? "Yesterday" : "");
const weekday = (d: string) => {
  try {
    return new Date(d + "T00:00").toLocaleDateString(undefined, { weekday: "long" });
  } catch {
    return "";
  }
};
const timeOf = (ts: string) => {
  const d = new Date(ts);
  return isNaN(d.getTime()) ? "—" : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

function breakdown(rows: LedgerRow[]): [string, number][] {
  const c: Record<string, number> = {};
  rows.forEach((r) => {
    c[r.txn_type] = (c[r.txn_type] ?? 0) + 1;
  });
  return Object.entries(c).sort((a, b) => b[1] - a[1]);
}

export default function DailyView({ rows }: { rows: LedgerRow[] }) {
  const [sel, setSel] = useState<string | null>(null);
  const [searchDate, setSearchDate] = useState("");
  const [filterMonth, setFilterMonth] = useState("All");

  const byDate = useMemo(() => {
    const m = new Map<string, LedgerRow[]>();
    for (const r of rows) {
      const d = dateKey(r.ts);
      if (!m.has(d)) m.set(d, []);
      m.get(d)!.push(r);
    }
    return m;
  }, [rows]);

  const dates = useMemo(() => [...byDate.keys()].sort().reverse(), [byDate]);

  const months = useMemo(() => {
    const set = new Set<string>();
    dates.forEach((d) => {
      if (d && d.length >= 7) set.add(d.slice(0, 7));
    });
    return ["All", ...Array.from(set).sort().reverse()];
  }, [dates]);

  const filteredDates = useMemo(() => {
    return dates.filter((d) => {
      const matchMonth = filterMonth === "All" || d.startsWith(filterMonth);
      const matchSearch = !searchDate.trim() || d.includes(searchDate.trim());
      return matchMonth && matchSearch;
    });
  }, [dates, filterMonth, searchDate]);

  // Excel Export: Single Selected Day
  function exportDay(d: string, dayRows: LedgerRow[]) {
    const data = dayRows.map((r) => ({
      "Txn ID": `TX-${r.id}`,
      "Timestamp": r.ts,
      "Tool ID": r.tool_id,
      "Type": r.txn_type,
      "Qty": r.qty,
      "Machine": r.machine ?? "",
      "To / From": r.tofrom ?? "",
      "Person": r.person ?? "",
      "Condition": r.condition ?? "",
      "Remarks": r.remarks ?? "",
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), `Daily_${d}`);
    XLSX.writeFile(wb, `TMS_Daily_Register_${d}.xlsx`);
  }

  // Excel Export: All Filtered Days / Month Register
  function exportAllDays() {
    const allMatchingRows: any[] = [];
    filteredDates.forEach((d) => {
      const dRows = byDate.get(d) || [];
      dRows.forEach((r) => {
        allMatchingRows.push({
          "Date": d,
          "Txn ID": `TX-${r.id}`,
          "Timestamp": r.ts,
          "Tool ID": r.tool_id,
          "Type": r.txn_type,
          "Qty": r.qty,
          "Machine": r.machine ?? "",
          "To / From": r.tofrom ?? "",
          "Person": r.person ?? "",
          "Condition": r.condition ?? "",
          "Remarks": r.remarks ?? "",
        });
      });
    });

    const wb = XLSX.utils.book_new();

    // Summary sheet by date
    const dateSummary = filteredDates.map((d) => {
      const dRows = byDate.get(d) || [];
      const issues = dRows.filter((r) => r.txn_type === "ISSUE").reduce((s, r) => s + r.qty, 0);
      const returns = dRows.filter((r) => r.txn_type === "RECEIVE" || r.txn_type === "RETURN").reduce((s, r) => s + r.qty, 0);
      const broken = dRows.filter((r) => r.txn_type === "CHIPOFF" && (r.condition || "").toLowerCase().includes("broken")).reduce((s, r) => s + r.qty, 0);
      const regrind = dRows.filter((r) => r.txn_type === "DISPATCH" || (r.txn_type === "CHIPOFF" && !(r.condition || "").toLowerCase().includes("broken"))).reduce((s, r) => s + r.qty, 0);

      return {
        "Date": d,
        "Day": weekday(d),
        "Total Transactions": dRows.length,
        "Qty Issued": issues,
        "Qty Returned": returns,
        "Qty Broken / Scrapped": broken,
        "Qty Sent to Regrind": regrind,
      };
    });

    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dateSummary), "Daily Summary");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(allMatchingRows), "All Transactions Log");

    const label = filterMonth === "All" ? "All_Days" : filterMonth;
    XLSX.writeFile(wb, `TMS_Daily_Register_${label}_${new Date().toISOString().slice(0, 10)}.xlsx`);
  }

  if (!sel) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {/* Toolbar with Month Filter, Search, and Bulk Export */}
        <div className="toolbar" style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <select
            className="select"
            style={{ maxWidth: 180 }}
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
          >
            {months.map((m) => (
              <option key={m} value={m}>
                {m === "All" ? "All Months" : `Month: ${m}`}
              </option>
            ))}
          </select>

          <input
            className="input"
            style={{ maxWidth: 220 }}
            placeholder="Search date (YYYY-MM-DD)…"
            value={searchDate}
            onChange={(e) => setSearchDate(e.target.value)}
          />

          <div className="spacer" />

          <button
            onClick={exportAllDays}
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
            title="Download Daily Register with all transactions and summary as Excel"
          >
            <span>⬇</span> Export Daily Register (.xlsx)
          </button>

          <span className="muted" style={{ fontSize: 12 }}>
            {filteredDates.length} days found ({rows.length} total txns)
          </span>
        </div>

        {/* Day Folders Grid */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(220px,1fr))", gap: 12 }}>
          {filteredDates.map((d) => {
            const dayRows = byDate.get(d)!;
            return (
              <button
                key={d}
                onClick={() => setSel(d)}
                className="panel"
                style={{
                  textAlign: "left",
                  cursor: "pointer",
                  padding: 14,
                  background: "var(--panel)",
                  transition: "transform 0.1s ease, box-shadow 0.1s ease",
                  border: d === today ? "2px solid var(--accent, #1e4e5c)" : "1px solid var(--line, #e2e8f0)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <span style={{ fontSize: 22 }}>📁</span>
                  {dayLabel(d) && (
                    <span className="chip chip-inuse" style={{ fontWeight: 700 }}>
                      {dayLabel(d)}
                    </span>
                  )}
                </div>
                <div className="id" style={{ fontWeight: 700, fontSize: 15 }}>
                  {d}
                </div>
                <div className="muted" style={{ fontSize: 12, marginBottom: 8 }}>
                  {weekday(d)}
                </div>
                <div style={{ fontSize: 13, marginBottom: 8 }}>
                  <b>{dayRows.length}</b> transaction{dayRows.length !== 1 ? "s" : ""}
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                  {breakdown(dayRows)
                    .slice(0, 4)
                    .map(([t, n]) => (
                      <span key={t} className={"chip " + (CHIP[t] ?? "chip-scrap")} style={{ fontSize: 10 }}>
                        {t} {n}
                      </span>
                    ))}
                </div>
              </button>
            );
          })}
          {filteredDates.length === 0 && (
            <div className="muted" style={{ padding: 24, gridColumn: "1 / -1", textAlign: "center" }}>
              No transactions match the selected filter.
            </div>
          )}
        </div>
      </div>
    );
  }

  const dayRows = [...(byDate.get(sel) ?? [])].sort((a, b) => b.ts.localeCompare(a.ts));

  return (
    <div>
      <div className="toolbar" style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <button
          className="btn-ghost"
          style={{ border: "1px solid var(--line)", cursor: "pointer", padding: "6px 12px", borderRadius: 6 }}
          onClick={() => setSel(null)}
        >
          ← Back to All Days
        </button>
        <div>
          <div className="id" style={{ fontWeight: 700, fontSize: 16 }}>
            {sel} {dayLabel(sel) && <span style={{ color: "var(--accent)" }}>· {dayLabel(sel)}</span>}
          </div>
          <div className="muted" style={{ fontSize: 12 }}>
            {weekday(sel)} · {dayRows.length} transactions
          </div>
        </div>
        <div className="spacer" />
        <button
          className="btn"
          style={{
            background: "#2e7d32",
            color: "#fff",
            border: "none",
            borderRadius: 6,
            padding: "7px 14px",
            fontWeight: 700,
            cursor: "pointer",
          }}
          onClick={() => exportDay(sel, dayRows)}
        >
          ⬇ Export Day ({sel}) (.xlsx)
        </button>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 14 }}>
        {breakdown(dayRows).map(([t, n]) => (
          <span key={t} className={"chip " + (CHIP[t] ?? "chip-scrap")}>
            {t} · {n}
          </span>
        ))}
      </div>

      <div className="panel" style={{ overflow: "auto", maxHeight: "62vh" }}>
        <table className="tbl">
          <thead>
            <tr>
              <th>Time</th>
              <th>Txn ID</th>
              <th>Tool ID</th>
              <th>Type</th>
              <th className="right">Qty</th>
              <th>Condition</th>
              <th>To / From / Machine</th>
              <th>Person</th>
              <th>Remarks</th>
            </tr>
          </thead>
          <tbody>
            {dayRows.map((r) => (
              <tr key={r.id}>
                <td className="muted" style={{ fontSize: 12 }}>
                  {timeOf(r.ts)}
                </td>
                <td className="id">TX-{r.id}</td>
                <td className="id" style={{ fontWeight: 600 }}>
                  {r.tool_id}
                </td>
                <td>
                  <span className={"chip " + (CHIP[r.txn_type] ?? "chip-scrap")}>{r.txn_type}</span>
                </td>
                <td className="num">{r.qty}</td>
                <td>
                  <span
                    className={
                      "chip " +
                      (r.condition?.toLowerCase().includes("broken")
                        ? "chip-wscrap"
                        : r.condition?.toLowerCase().includes("worn")
                        ? "chip-wregr"
                        : "chip-avail")
                    }
                    style={{ fontSize: 11 }}
                  >
                    {r.condition || "—"}
                  </span>
                </td>
                <td className="muted" style={{ fontSize: 12 }}>
                  {r.tofrom || r.machine || "—"}
                </td>
                <td>{r.person || "—"}</td>
                <td className="muted" style={{ fontSize: 11.5 }}>
                  {r.remarks || ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
