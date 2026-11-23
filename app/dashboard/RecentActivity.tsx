"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

export interface RecentLedgerItem {
  id: string | number;
  ts: string;
  tool_id: string;
  txn_type: string;
  qty: number;
  person: string | null;
  machine: string | null;
  tofrom: string | null;
  dc: string | null;
  condition: string | null;
  life: string | number | null;
  remarks: string | null;
  part_no: string | null;
  issued_by: string | null;
  tool_name: string | null;
  tool_type: string | null;
}

export interface RecentP2pItem {
  id: string;
  doc_no: string;
  doc_type: "PR" | "PO" | "GRN";
  title: string;
  status: string;
  vendor_name?: string | null;
  created_at: string;
  amount?: number | null;
  creator?: string | null;
}

const TXN_CHIP: Record<string, string> = {
  INWARD: "chip-avail",
  ISSUE: "chip-inuse",
  RECEIVE: "chip-avail",
  RETURN: "chip-avail",
  CHIPOFF: "chip-wregr",
  DISPATCH: "chip-atregr",
  RECEIPT: "chip-avail",
  SCRAP: "chip-wscrap",
};

function formatTimestamp(ts: string): { formatted: string; relative: string } {
  if (!ts) return { formatted: "—", relative: "" };
  const d = new Date(ts.includes("T") ? ts : ts.replace(" ", "T"));
  if (isNaN(d.getTime())) return { formatted: ts, relative: "" };

  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  let relative = "";
  if (diffMins < 1) relative = "Just now";
  else if (diffMins < 60) relative = `${diffMins}m ago`;
  else if (diffHours < 24) relative = `${diffHours}h ago`;
  else if (diffDays === 1) relative = "Yesterday";
  else if (diffDays < 7) relative = `${diffDays}d ago`;

  const formatted = d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  return { formatted, relative };
}

export default function RecentActivity({
  ledgerRows = [],
  p2pRows = [],
}: {
  ledgerRows: RecentLedgerItem[];
  p2pRows?: RecentP2pItem[];
}) {
  const [filterTab, setFilterTab] = useState<"ALL" | "ISSUE" | "REGRIND" | "INWARD" | "P2P">("ALL");
  const [search, setSearch] = useState("");

  const filteredLedger = useMemo(() => {
    let list = ledgerRows;
    if (filterTab === "ISSUE") {
      list = list.filter((r) => r.txn_type === "ISSUE");
    } else if (filterTab === "REGRIND") {
      list = list.filter((r) => ["CHIPOFF", "DISPATCH", "RECEIPT", "RETURN", "SCRAP"].includes(r.txn_type));
    } else if (filterTab === "INWARD") {
      list = list.filter((r) => ["INWARD", "RECEIPT"].includes(r.txn_type));
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (r) =>
          r.tool_id.toLowerCase().includes(q) ||
          (r.tool_name ?? "").toLowerCase().includes(q) ||
          (r.person ?? "").toLowerCase().includes(q) ||
          (r.machine ?? "").toLowerCase().includes(q) ||
          (r.part_no ?? "").toLowerCase().includes(q) ||
          (r.dc ?? "").toLowerCase().includes(q)
      );
    }
    return list;
  }, [ledgerRows, filterTab, search]);

  const filteredP2p = useMemo(() => {
    if (!p2pRows) return [];
    if (filterTab !== "ALL" && filterTab !== "P2P") return [];
    if (!search.trim()) return p2pRows;
    const q = search.toLowerCase();
    return p2pRows.filter(
      (r) =>
        r.doc_no.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        (r.vendor_name ?? "").toLowerCase().includes(q)
    );
  }, [p2pRows, filterTab, search]);

  const totalCount = filteredLedger.length + filteredP2p.length;

  return (
    <div className="panel" style={{ marginTop: 24, boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }}>
      {/* Panel Header */}
      <div
        className="panel-head"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 12,
          padding: "12px 16px",
          background: "#f8fafb",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 16 }}>⚡</span>
          <span style={{ fontWeight: 700, fontSize: 13, color: "var(--ink)", letterSpacing: "0.03em" }}>
            RECENT ACTIVITY
          </span>
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              padding: "2px 8px",
              borderRadius: 999,
              background: "#e3ecf3",
              color: "#1e4e6b",
            }}
          >
            Live {ledgerRows.length} entries
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <Link
            href="/dashboard/inbox"
            className="btn"
            style={{ fontSize: 12, padding: "5px 11px", height: 30, background: "var(--steel)" }}
          >
            <span>+ Quick Issue / Move</span>
          </Link>
          <Link
            href="/dashboard/p2p"
            className="btn btn-ghost"
            style={{
              fontSize: 12,
              padding: "5px 11px",
              height: 30,
              border: "1px solid var(--line)",
              background: "#fff",
            }}
          >
            <span>🛒 Procure (P2P)</span>
          </Link>
          <Link
            href="/dashboard/ledger"
            className="btn btn-ghost"
            style={{
              fontSize: 12,
              padding: "5px 11px",
              height: 30,
              border: "1px solid var(--line)",
              background: "#fff",
            }}
          >
            <span>Full Ledger →</span>
          </Link>
        </div>
      </div>

      {/* Sub Toolbar: Filter tabs & quick search */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "10px 16px",
          borderBottom: "1px solid var(--line)",
          background: "#fff",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {[
            { id: "ALL", label: `All Activity (${ledgerRows.length})` },
            { id: "ISSUE", label: "Issues" },
            { id: "REGRIND", label: "Regrind / Scrap" },
            { id: "INWARD", label: "Inward" },
            { id: "P2P", label: `P2P Requisitions (${p2pRows.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilterTab(tab.id as any)}
              style={{
                fontSize: 12,
                fontWeight: filterTab === tab.id ? 700 : 500,
                padding: "4px 10px",
                borderRadius: 4,
                border: filterTab === tab.id ? "1px solid var(--steel)" : "1px solid transparent",
                background: filterTab === tab.id ? "var(--steel)" : "#f0f3f5",
                color: filterTab === tab.id ? "#fff" : "var(--ink)",
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div style={{ maxWidth: 280, width: "100%" }}>
          <input
            className="input"
            style={{ height: 32, fontSize: 12, padding: "4px 10px" }}
            placeholder="Search tool ID, name, operator..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Activity Table */}
      {totalCount === 0 ? (
        <div style={{ padding: "40px 20px", textAlign: "center", color: "var(--ink-soft)" }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>📋</div>
          <div style={{ fontWeight: 600, fontSize: 14 }}>No activity found</div>
          <div style={{ fontSize: 12, marginTop: 4 }}>
            {search ? "No records match your search filter." : "No transactions have been recorded yet."}
          </div>
          <div style={{ marginTop: 16 }}>
            <Link href="/dashboard/inbox" className="btn" style={{ fontSize: 12, padding: "6px 14px" }}>
              Go to Inbox to Issue Tools
            </Link>
          </div>
        </div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table className="tbl" style={{ margin: 0 }}>
            <thead>
              <tr>
                <th style={{ width: 120 }}>TYPE</th>
                <th>TOOL & DESCRIPTION</th>
                <th style={{ width: 70, textAlign: "right" }}>QTY</th>
                <th>OPERATOR / MACHINE</th>
                <th>PART / DC / REF</th>
                <th>REMARKS</th>
                <th style={{ width: 160, textAlign: "right" }}>TIMESTAMP</th>
              </tr>
            </thead>
            <tbody>
              {/* P2P entries if on ALL or P2P */}
              {(filterTab === "ALL" || filterTab === "P2P") &&
                filteredP2p.map((p) => {
                  const time = formatTimestamp(p.created_at);
                  return (
                    <tr key={`p2p-${p.id}`} style={{ background: "#fbfcfd" }}>
                      <td>
                        <span
                          className="chip"
                          style={{
                            background: "#e8edf5",
                            color: "#1e3a8a",
                            borderColor: "#bfdbfe",
                          }}
                        >
                          🛒 {p.doc_type}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: "var(--ink)" }}>{p.doc_no}</div>
                        <div className="muted" style={{ fontSize: 11 }}>
                          {p.title} {p.vendor_name ? `· Vendor: ${p.vendor_name}` : ""}
                        </div>
                      </td>
                      <td style={{ textAlign: "right", fontFamily: "var(--mono)", fontWeight: 700 }}>
                        {p.amount ? `₹${p.amount.toLocaleString("en-IN")}` : "—"}
                      </td>
                      <td>
                        <div style={{ fontSize: 12 }}>{p.creator || "System"}</div>
                        <div className="muted" style={{ fontSize: 11 }}>
                          Status: {p.status}
                        </div>
                      </td>
                      <td className="muted" style={{ fontSize: 12 }}>
                        {p.doc_type} Lifecycle
                      </td>
                      <td className="muted" style={{ fontSize: 12 }}>
                        {p.status}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <div style={{ fontSize: 11, fontWeight: 600 }}>{time.formatted}</div>
                        {time.relative && (
                          <div className="muted" style={{ fontSize: 10 }}>
                            {time.relative}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}

              {/* Ledger tool transactions */}
              {filterTab !== "P2P" &&
                filteredLedger.map((r) => {
                  const time = formatTimestamp(r.ts);
                  const chipClass = TXN_CHIP[r.txn_type] || "chip-avail";

                  return (
                    <tr key={`ledger-${r.id}`}>
                      <td>
                        <span className={`chip ${chipClass}`}>
                          {r.txn_type === "ISSUE" ? "📤 ISSUE" :
                           r.txn_type === "INWARD" ? "📥 INWARD" :
                           r.txn_type === "CHIPOFF" ? "⚠️ CHIPOFF" :
                           r.txn_type === "DISPATCH" ? "🚚 DISPATCH" :
                           r.txn_type === "SCRAP" ? "🗑️ SCRAP" :
                           r.txn_type === "RETURN" ? "↩️ RETURN" :
                           r.txn_type}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
                          <span className="id" style={{ fontWeight: 700, color: "var(--steel)" }}>
                            {r.tool_id}
                          </span>
                          {r.tool_type && (
                            <span
                              style={{
                                fontSize: 10,
                                background: "#eee",
                                padding: "1px 5px",
                                borderRadius: 3,
                                color: "#666",
                              }}
                            >
                              {r.tool_type}
                            </span>
                          )}
                        </div>
                        {r.tool_name && (
                          <div
                            style={{
                              fontSize: 12,
                              color: "var(--ink-soft)",
                              marginTop: 2,
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              maxWidth: 340,
                            }}
                            title={r.tool_name}
                          >
                            {r.tool_name}
                          </div>
                        )}
                      </td>
                      <td style={{ textAlign: "right", fontFamily: "var(--mono)", fontWeight: 700 }}>
                        {r.qty}
                      </td>
                      <td>
                        {r.person ? (
                          <div style={{ fontWeight: 600, fontSize: 12 }}>{r.person}</div>
                        ) : (
                          <span className="muted" style={{ fontSize: 12 }}>—</span>
                        )}
                        {r.machine && (
                          <div className="muted" style={{ fontSize: 11 }}>
                            Machine: {r.machine}
                          </div>
                        )}
                        {r.issued_by && r.issued_by !== r.person && (
                          <div className="muted" style={{ fontSize: 10 }}>
                            By: {r.issued_by}
                          </div>
                        )}
                      </td>
                      <td>
                        {r.part_no && (
                          <div style={{ fontSize: 12, fontWeight: 500 }}>
                            Part: <span style={{ fontFamily: "var(--mono)" }}>{r.part_no}</span>
                          </div>
                        )}
                        {r.dc && (
                          <div className="muted" style={{ fontSize: 11 }}>
                            DC: {r.dc}
                          </div>
                        )}
                        {r.tofrom && (
                          <div className="muted" style={{ fontSize: 11 }}>
                            {r.tofrom}
                          </div>
                        )}
                        {!r.part_no && !r.dc && !r.tofrom && (
                          <span className="muted" style={{ fontSize: 12 }}>—</span>
                        )}
                      </td>
                      <td>
                        {r.condition && (
                          <span
                            style={{
                              fontSize: 11,
                              background: "#fef3c7",
                              color: "#92400e",
                              padding: "1px 6px",
                              borderRadius: 3,
                              marginRight: 4,
                            }}
                          >
                            {r.condition}
                          </span>
                        )}
                        {r.life != null && (
                          <span
                            style={{
                              fontSize: 11,
                              background: "#e0e7ff",
                              color: "#3730a3",
                              padding: "1px 6px",
                              borderRadius: 3,
                              marginRight: 4,
                            }}
                          >
                            Life: {r.life}
                          </span>
                        )}
                        {r.remarks ? (
                          <span style={{ fontSize: 12, color: "var(--ink-soft)" }}>{r.remarks}</span>
                        ) : !r.condition && r.life == null ? (
                          <span className="muted" style={{ fontSize: 12 }}>—</span>
                        ) : null}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <div style={{ fontSize: 11, fontWeight: 600, color: "var(--ink)" }}>
                          {time.formatted}
                        </div>
                        {time.relative && (
                          <div className="muted" style={{ fontSize: 10 }}>
                            {time.relative}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
