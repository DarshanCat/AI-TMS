"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { LOGS, type LogSpec, type FieldSpec } from "./logs";
import ToolIdAutocomplete from "./ToolIdAutocomplete";
import { parseLogFile } from "./parseLogFile";
import PendingReturns from "./PendingReturns";

type Vals = Record<string, string>;
interface RowDraft {
  rowKey: string;
  tool_id: string;
  qty: string;
  vals: Vals;
  resolvedName?: string;
  recordedLife?: number | null;
  expectedLife?: number | null;
  lifeUom?: string | null;
}
interface PostResult { id: string; ok: boolean; errors: string[]; warnings: string[]; txn_id?: string; rowKey?: string; }

const today = () => new Date().toISOString().slice(0, 10);
let keyCounter = 0;
const newRowKey = () => `row-${Date.now()}-${keyCounter++}`;

function initHeader(log: LogSpec): Vals {
  const v: Vals = {};
  log.fields.filter((f) => f.scope === "header").forEach((f) => {
    v[f.key] = f.type === "date" ? today() : f.type === "select" ? (f.options?.[0] ?? "") : "";
  });
  return v;
}
function initRow(log: LogSpec): RowDraft {
  const v: Vals = {};
  log.fields.filter((f) => f.scope === "row").forEach((f) => {
    v[f.key] = f.type === "select" ? (f.options?.[0] ?? "") : "";
  });
  return { rowKey: newRowKey(), tool_id: "", qty: "1", vals: v };
}

function Field({ f, value, onChange }: { f: FieldSpec; value: string; onChange: (v: string) => void }) {
  if (f.type === "select")
    return (
      <select className="select" value={value} onChange={(e) => onChange(e.target.value)}>
        {f.options!.map((o) => <option key={o}>{o}</option>)}
      </select>
    );
  if (f.key === "wo") {
    return (
      <input
        list="wo-suggestions-list"
        className="input"
        type="text"
        placeholder={f.placeholder ?? "Select or enter WO ID"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{ fontWeight: 600 }}
      />
    );
  }
  return (
    <input className={"input" + (f.type === "number" ? " num" : "")}
      type={f.type === "number" ? "number" : f.type === "date" ? "date" : "text"}
      placeholder={f.placeholder ?? ""} value={value} onChange={(e) => onChange(e.target.value)} />
  );
}

export default function InboxForms({ isReadOnly = false }: { isReadOnly?: boolean }) {
  const [active, setActive] = useState<LogSpec>(LOGS[0]);
  const [header, setHeader] = useState<Vals>(() => initHeader(LOGS[0]));
  const [rows, setRows] = useState<RowDraft[]>(() => [initRow(LOGS[0])]);
  const [results, setResults] = useState<PostResult[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState("");
  const [uploadWarnings, setUploadWarnings] = useState<string[]>([]);
  const [returnsRefresh, setReturnsRefresh] = useState(0);
  const [workOrderSuggestions, setWorkOrderSuggestions] = useState<string[]>([]);

  // Fetch known and recent Work Orders for auto-dropdown suggestions
  useEffect(() => {
    fetch("/api/tools/work-orders")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.workOrders)) {
          setWorkOrderSuggestions(data.workOrders);
        }
      })
      .catch((err) => console.warn("Could not fetch work orders:", err));
  }, []);

  // Draft persistence state
  const [draftRestoredAt, setDraftRestoredAt] = useState<string | null>(null);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const isLoadedRef = useRef(false);

  const headerFields = active.fields.filter((f) => f.scope === "header");
  const rowFields = active.fields.filter((f) => f.scope === "row");
  const isInward = active.key === "inward";

  const getDraftKey = useCallback((logKey: string) => `tms_inbox_draft_${logKey}`, []);

  // Restore draft when active tab changes or on mount
  const restoreDraft = useCallback((logKey: string, logSpec: LogSpec) => {
    if (typeof window === "undefined") return;
    try {
      const saved = localStorage.getItem(getDraftKey(logKey));
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.rows) && parsed.rows.length > 0) {
          // Check if there is actual non-empty content
          const hasContent = parsed.rows.some((r: RowDraft) => r.tool_id && r.tool_id.trim() !== "") ||
            Object.values(parsed.header || {}).some((v) => typeof v === "string" && v.trim() !== "" && v !== today());
          if (hasContent) {
            setHeader(parsed.header || initHeader(logSpec));
            setRows(parsed.rows);
            setDraftRestoredAt(parsed.savedAt || new Date().toISOString());
            setDraftSavedAt(new Date(parsed.savedAt || Date.now()).toLocaleTimeString());
            return true;
          }
        }
      }
    } catch (e) {
      console.warn("Failed to restore inbox draft:", e);
    }
    setDraftRestoredAt(null);
    setDraftSavedAt(null);
    return false;
  }, [getDraftKey]);

  // Initial load on mount
  useEffect(() => {
    restoreDraft(active.key, active);
    isLoadedRef.current = true;
  }, [active.key, active, restoreDraft]);

  // Auto-save draft on header or rows change (debounced 600ms)
  useEffect(() => {
    if (!isLoadedRef.current || typeof window === "undefined") return;

    // Check if there's any non-default content to save
    const hasTools = rows.some((r) => r.tool_id.trim() !== "");
    const hasHeader = Object.entries(header).some(([k, v]) => {
      if (!v || v.trim() === "") return false;
      if (v === today()) return false;
      const f = active.fields.find((field) => field.key === k);
      if (f?.type === "select" && f.options?.[0] === v) return false;
      return true;
    });

    const timer = setTimeout(() => {
      try {
        if (hasTools || hasHeader) {
          const draft = {
            savedAt: new Date().toISOString(),
            header,
            rows,
          };
          localStorage.setItem(getDraftKey(active.key), JSON.stringify(draft));
          setDraftSavedAt(new Date().toLocaleTimeString());
        } else {
          // If cleaned out completely, remove draft
          localStorage.removeItem(getDraftKey(active.key));
          setDraftSavedAt(null);
          setDraftRestoredAt(null);
        }
      } catch (err) {
        console.warn("Failed to auto-save draft:", err);
      }
    }, 600);

    return () => clearTimeout(timer);
  }, [header, rows, active.key, active.fields, getDraftKey]);

  // Manual save draft handler
  const saveDraftManually = () => {
    if (typeof window === "undefined") return;
    try {
      const draft = {
        savedAt: new Date().toISOString(),
        header,
        rows,
      };
      localStorage.setItem(getDraftKey(active.key), JSON.stringify(draft));
      const now = new Date().toLocaleTimeString();
      setDraftSavedAt(now);
      setSummary(`Draft saved at ${now} (${rows.length} row(s))`);
    } catch {
      setSummary("Failed to save draft to local storage.");
    }
  };

  // Discard / Clear draft handler
  const clearDraft = () => {
    if (typeof window === "undefined") return;
    try {
      localStorage.removeItem(getDraftKey(active.key));
    } catch {}
    setHeader(initHeader(active));
    setRows([initRow(active)]);
    setDraftRestoredAt(null);
    setDraftSavedAt(null);
    setResults(null);
    setSummary("Draft discarded. Fresh form loaded.");
  };

  function pick(log: LogSpec) {
    setActive(log);
    setResults(null);
    setSummary("");
    setUploadWarnings([]);
    const restored = restoreDraft(log.key, log);
    if (!restored) {
      setHeader(initHeader(log));
      setRows([initRow(log)]);
    }
  }
  const setH = (k: string, v: string) => setHeader((h) => ({ ...h, [k]: v }));
  const setRTool = (i: number, v: string) => setRows((rs) => rs.map((r, j) => j === i ? { ...r, tool_id: v, resolvedName: undefined } : r));
  const setRQty = (i: number, v: string) => setRows((rs) => rs.map((r, j) => j === i ? { ...r, qty: v } : r));
  const setRVal = (i: number, k: string, v: string) =>
    setRows((rs) => rs.map((r, j) => j === i ? { ...r, vals: { ...r.vals, [k]: v } } : r));
  const addRow = () => setRows((rs) => [...rs, initRow(active)]);
  const delRow = (i: number) => setRows((rs) => rs.length === 1 ? rs : rs.filter((_, j) => j !== i));

  function addReturnRow(
    toolId: string,
    machine: string,
    person: string,
    qty: number,
    recordedLife?: number | null,
    expectedLife?: number | null,
    workOrder?: string | null
  ) {
    setRows((rs) => {
      const base = rs.length === 1 && !rs[0].tool_id.trim() ? [] : rs;
      const row = initRow(active);
      row.tool_id = toolId;
      row.qty = String(qty);
      if (workOrder) {
        row.vals["wo"] = workOrder;
      }
      row.recordedLife = recordedLife !== undefined && recordedLife !== null ? Number(recordedLife) : null;
      row.expectedLife = expectedLife !== undefined && expectedLife !== null ? Number(expectedLife) : null;
      return [...base, row];
    });
    setHeader((h) => ({
      ...h,
      ...(!h["machine"] ? { machine: machine } : {}),
      ...(!h["person"] ? { person: person } : {}),
      ...(!h["wo"] && workOrder ? { wo: workOrder } : {}),
    }));
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const parsed = await parseLogFile(file, active);
    if (parsed.rows.length === 0) {
      setSummary("No usable rows found in that file — check it matches this log type.");
      return;
    }
    setHeader((h) => ({ ...h, ...parsed.header }));
    setRows(parsed.rows.map((r) => ({ rowKey: newRowKey(), tool_id: r.tool_id, qty: r.qty, vals: r.vals })));
    setUploadWarnings(parsed.warnings);
    setResults(null);
    setSummary(`Loaded ${parsed.rows.length} rows from "${file.name}" — review before posting.`);
  }

  function mapped(name: string, row: RowDraft): string {
    const f = active.fields.find((x) => x.maps === name);
    if (!f) return "";
    return (f.scope === "header" ? header[f.key] : row.vals[f.key]) ?? "";
  }

  async function post() {
    if (isReadOnly) {
      setSummary("Posting disabled: Viewer role has read-only access.");
      return;
    }
    if (busy) return;
    setBusy(true); setResults(null); setSummary("");
    const skippedNoName: string[] = [];

    const eligibleRows = rows.filter((r) => {
      if (!r.tool_id.trim()) return false;
      const isNewTool = isInward && r.vals["newtool"] === "Y";
      if (isNewTool && !r.vals["name"]?.trim()) {
        skippedNoName.push(r.tool_id.trim());
        return false;
      }
      return true;
    });

    const txns = eligibleRows.map((r) => {
      const cond = mapped("condition", r);
      const isDamage = active.txn === "CHIPOFF" || (active.txn === "RECEIVE" && (cond === "Chip-off" || cond === "Broken"));
      const dispatchTo = header["dispatchto"] ?? "";
      const isScrap = active.txn === "DISPATCH" && dispatchTo === "Scrap";
      const type = isDamage ? "CHIPOFF" : isScrap ? "SCRAP" : active.txn;
      const isNewTool = isInward && r.vals["newtool"] === "Y";
      const expLife = r.vals["expected_life"]
        ? Number(r.vals["expected_life"])
        : (r.expectedLife ? Number(r.expectedLife) : null);

      return {
        id: r.tool_id.trim(),
        type,
        qty: Number(r.qty || "0"),
        person: mapped("person", r),
        machine: mapped("machine", r),
        tofrom: isScrap ? "Scrap Store" : mapped("tofrom", r),
        dc: mapped("dc", r),
        condition: isDamage ? (cond === "Broken" ? "Broken" : "Chip-off") : "",
        life: (() => {
          const l = mapped("life", r);
          if (l !== "" && l !== null && l !== undefined && !isNaN(Number(l))) {
            return Number(l);
          }
          if (active.key === "issue" && r.recordedLife !== undefined && r.recordedLife !== null) {
            return Number(r.recordedLife);
          }
          return null;
        })(),
        expected_life: expLife,
        life_uom: r.lifeUom || "Meters",
        remark: (() => {
          const baseRem = r.vals["remarks"] ?? "";
          if (isInward && expLife && !baseRem.includes("Rated Life") && !baseRem.includes("rated")) {
            return baseRem ? `${baseRem} (Vendor Rated Life: ${expLife}m)` : `Vendor Rated Life: ${expLife}m`;
          }
          return baseRem;
        })(),
        part_no: header["partno"] ?? r.vals["partno"] ?? "",
        work_order: r.vals["wo"]?.trim() || header["wo"]?.trim() || "",
        po_no: header["po"] ?? "",
        brand: r.vals["brand"] ?? "",
        unit_price: r.vals["price"] ? Number(r.vals["price"]) : null,
        regrind_cost: r.vals["cost"] ? Number(r.vals["cost"]) : null,
        issued_by: header["issuedby"] ?? "",
        loc: r.vals["loc"]?.trim() || "",
        rowKey: r.rowKey,
        ...(isNewTool
          ? {
              newTool: {
                name: r.vals["name"].trim(),
                type: r.vals["class"]?.trim() || "",
                loc: r.vals["loc"]?.trim() || "VSPL store",
                typecode: r.vals["typecode"]?.trim() || "",
                dia: r.vals["dia"] ? Number(r.vals["dia"]) : null,
                length: r.vals["length"] ? Number(r.vals["length"]) : null,
                nameCode: r.vals["namecode"]?.trim() || "",
                supplierCode: header["supcode"]?.trim() || "",
                expected_life: expLife,
                life_uom: r.lifeUom || "Meters",
              },
            }
          : {}),
      };
    });

    if (txns.length === 0) {
      setBusy(false);
      setSummary(skippedNoName.length
        ? `${skippedNoName.length} row(s) need a Tool Name (New Tool = Y) before posting.`
        : "Add at least one tool ID.");
      return;
    }

    try {
      const res = await fetch("/api/transactions", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ txns }),
      });
      const data = await res.json();
      const resultList: PostResult[] = data.results ?? [];
      setResults(resultList);
      const skippedNote = skippedNoName.length ? ` · ${skippedNoName.length} skipped (missing Tool Name)` : "";
      setSummary(`Posted ${data.posted ?? 0} · blocked ${data.blocked ?? 0}${skippedNote}`);

      const failedKeys = new Set(resultList.filter((r) => !r.ok).map((r) => r.rowKey));
      setRows((rs) => {
        const remaining = rs.filter((r) => failedKeys.has(r.rowKey));
        return remaining.length > 0 ? remaining : [initRow(active)];
      });

      if (failedKeys.size === 0) {
        try {
          localStorage.removeItem(getDraftKey(active.key));
          setDraftRestoredAt(null);
          setDraftSavedAt(null);
        } catch {}
      }

      if (active.key === "return") setReturnsRefresh((n) => n + 1);
    } catch {
      setSummary("Network error — is the dev server running?");
    } finally { setBusy(false); }
  }

  const resultFor = (rowKey: string) => results?.find((r) => r.rowKey === rowKey);

  return (
    <>
      <div className="toolbar" style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
        {LOGS.map((l) => {
          const isSel = l.key === active.key;
          const [num, ...rest] = l.title.split(" · ");
          const name = rest.join(" · ");
          return (
            <button key={l.key}
              className={isSel ? "btn" : "btn-ghost"}
              style={{
                padding: "8px 14px",
                fontSize: 13,
                borderRadius: 8,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                fontWeight: isSel ? 700 : 500,
                border: isSel ? "1px solid var(--steel)" : "1px solid var(--line)",
                background: isSel ? "var(--steel)" : "var(--panel)",
                color: isSel ? "#fff" : "var(--ink)",
                transition: "all 0.15s ease",
              }}
              title={l.title}
              onClick={() => pick(l)}>
              <span style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: 20,
                height: 20,
                borderRadius: "50%",
                background: isSel ? "rgba(255,255,255,0.25)" : "var(--panel-2)",
                color: isSel ? "#fff" : "var(--steel)",
                fontSize: 11,
                fontWeight: 700,
              }}>
                {num}
              </span>
              <span>{name}</span>
            </button>
          );
        })}
      </div>

      <div className="panel" style={{ marginBottom: 16 }}>
        <div className="panel-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
          <span>{active.title}</span>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, textTransform: "none", fontWeight: "normal" }}>
            {draftSavedAt && (
              <span className="muted" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                <span style={{ color: "#16a34a", fontSize: 12 }}>●</span> Auto-saved {draftSavedAt}
              </span>
            )}
            <button
              type="button"
              onClick={saveDraftManually}
              className="btn-ghost"
              style={{ padding: "2px 8px", fontSize: 11, borderRadius: 4, border: "1px solid var(--line)" }}
              title="Save current progress as draft"
            >
              💾 Save Draft
            </button>
            <button
              type="button"
              onClick={clearDraft}
              className="btn-ghost"
              style={{ padding: "2px 8px", fontSize: 11, borderRadius: 4, border: "1px solid var(--line)", color: "#dc2626" }}
              title="Discard draft and reset"
            >
              🗑️ Clear
            </button>
          </div>
        </div>
        <div className="panel-pad">
          {draftRestoredAt && (
            <div
              style={{
                background: "#eff6ff",
                border: "1px solid #bfdbfe",
                borderRadius: 6,
                padding: "8px 12px",
                marginBottom: 14,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontSize: 12,
                color: "#1e40af",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 15 }}>💾</span>
                <span>
                  <strong>Unsaved Draft Restored:</strong> Recovered your previous entries from{" "}
                  {new Date(draftRestoredAt).toLocaleTimeString()} ({rows.filter((r) => r.tool_id.trim()).length} tool item(s)). You can continue editing or clear it.
                </span>
              </div>
              <button
                type="button"
                onClick={clearDraft}
                style={{
                  background: "#fff",
                  border: "1px solid #93c5fd",
                  borderRadius: 4,
                  padding: "3px 8px",
                  color: "#dc2626",
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Discard Draft
              </button>
            </div>
          )}
          <p className="muted" style={{ marginTop: 0, fontSize: 13 }}>{active.blurb}</p>
          {isInward && (
            <p className="muted" style={{ marginTop: -6, fontSize: 12 }}>
              <b>New Tool = Y</b>: type the Tool ID your team has already decided, plus Tool Name — posted exactly as typed, nothing auto-generated.{" "}
              <b>New Tool = N</b>: pick the existing tool from the search box and add a note in Remarks.
            </p>
          )}

          {uploadWarnings.length > 0 && (
            <div className="panel panel-pad" style={{ marginBottom: 12, borderColor: "var(--warn)", fontSize: 12 }}>
              {uploadWarnings.map((w, i) => <div key={i}>⚠ {w}</div>)}
            </div>
          )}

          {active.key === "return" && <PendingReturns onAdd={addReturnRow} refreshKey={returnsRefresh} />}

          {/* Autocomplete Datalist for Work Order (WO ID) */}
          <datalist id="wo-suggestions-list">
            {workOrderSuggestions.map((wo) => (
              <option key={wo} value={wo} />
            ))}
          </datalist>

          {headerFields.length > 0 && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 12, marginBottom: 16 }}>
              {headerFields.map((f) => {
                let label = f.label;
                let placeholder = f.placeholder;
                if (f.key === "machine" && (active.key === "issue" || active.key === "return")) {
                  const toggleKey = active.key === "issue" ? "issuedto" : "returnedfrom";
                  const isSubcon = header[toggleKey] === "Subcon";
                  label = isSubcon ? "Subcontractor Company" : "Machine";
                  placeholder = isSubcon ? "e.g. Excellence, Yajamana Industries" : "e.g. HMC, VMC-1";
                }
                return (
                  <div key={f.key}>
                    <label className="muted" style={{ fontSize: 11, display: "block", marginBottom: 4 }}>{label}</label>
                    <Field f={{ ...f, placeholder }} value={header[f.key] ?? ""} onChange={(v) => setH(f.key, v)} />
                  </div>
                );
              })}
            </div>
          )}

          <div style={{ overflow: "auto" }}>
            <table className="tbl" style={{ marginBottom: 12 }}>
              <thead>
                <tr>
                  <th style={{ minWidth: 200 }}>Tool ID</th>
                  {!isInward && <th style={{ minWidth: 160 }}>Tool Name</th>}
                  <th className="right" style={{ width: 90, minWidth: 90 }}>Qty</th>
                  {rowFields.map((f) => <th key={f.key} style={{ minWidth: 120 }}>{f.label}</th>)}
                  <th style={{ minWidth: 130 }}>Result</th>
                  <th style={{ width: 36 }}></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const res = resultFor(r.rowKey);
                  const isNewTool = isInward && r.vals["newtool"] === "Y";
                  const remarksEmpty = !isNewTool && isInward && !r.vals["remarks"]?.trim();
                  return (
                    <tr key={r.rowKey}>
                      <td>
                        <ToolIdAutocomplete
                          value={r.tool_id}
                          onChange={(v) => setRTool(i, v)}
                          placeholder={isNewTool ? "type the ID your team decided" : "e.g. SC 0680 035 01"}
                          allowNew={isNewTool}
                          onResolved={(m) => setRows((rs) => rs.map((row, j) => {
                            if (j !== i) return row;
                            const currentLife = m?.life !== undefined && m?.life !== null ? Number(m.life) : 0;
                            return {
                              ...row,
                              resolvedName: m?.name ?? undefined,
                              recordedLife: m?.life !== undefined && m?.life !== null ? Number(m.life) : null,
                              expectedLife: m?.expected_life !== undefined && m?.expected_life !== null ? Number(m.expected_life) : null,
                              lifeUom: m?.life_uom ?? "Meters",
                              vals: {
                                ...row.vals,
                                ...(active.key === "issue" && m ? {
                                  lifeissue: String(currentLife),
                                } : {}),
                              },
                            };
                          }))}
                        />
                      </td>
                      {!isInward && (
                        <td className="muted" style={{ fontSize: 13 }}>{r.resolvedName ?? "—"}</td>
                      )}
                      <td style={{ minWidth: 90 }}>
                        <input
                          className="input num"
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          style={{ width: "100%", minWidth: 70, textAlign: "right" }}
                          value={r.qty}
                          onChange={(e) => setRQty(i, e.target.value.replace(/[^0-9]/g, ""))}
                        />
                      </td>
                      {rowFields.map((f) => {
                        const dimensionOnly = ["dia", "length", "namecode", "typecode", "name", "class"].includes(f.key);
                        if (isInward && f.key === "newtool") {
                          return (
                            <td key={f.key}>
                              <Field f={f} value={r.vals[f.key] ?? ""} onChange={(v) => setRVal(i, f.key, v)} />
                            </td>
                          );
                        }
                        if (isInward && dimensionOnly && !isNewTool) {
                          return (
                            <td key={f.key}>
                              <input className="input" disabled value="—"
                                style={{ color: "var(--ink-soft)", fontSize: 12 }} />
                            </td>
                          );
                        }
                        if (isInward && f.key === "remarks") {
                          return (
                            <td key={f.key}>
                              <Field f={f} value={r.vals[f.key] ?? ""} onChange={(v) => setRVal(i, f.key, v)} />
                              {remarksEmpty && (
                                <div className="muted" style={{ fontSize: 10, color: "var(--warn)" }}>Add a note for this restock</div>
                              )}
                            </td>
                          );
                        }
                        if (isInward && f.key === "expected_life") {
                          const existingRated = r.expectedLife && Number(r.expectedLife) > 0 ? Number(r.expectedLife) : null;
                          return (
                            <td key={f.key} style={{ minWidth: 140 }}>
                              <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                                {existingRated && !isNewTool && (
                                  <div style={{ fontSize: 10, color: "#1e40af", fontWeight: 700 }}>
                                    Current: {existingRated}m
                                  </div>
                                )}
                                <input
                                  className="input num"
                                  type="number"
                                  step="any"
                                  min="0"
                                  placeholder={existingRated ? `${existingRated}m (change)` : "e.g. 60m"}
                                  value={r.vals[f.key] ?? ""}
                                  onChange={(e) => setRVal(i, f.key, e.target.value)}
                                  style={{ width: "100%", background: "#fff" }}
                                />
                                {isNewTool && !r.vals[f.key] && (
                                  <div className="muted" style={{ fontSize: 10, color: "#64748b" }}>
                                    Vendor capacity (e.g. 60m)
                                  </div>
                                )}
                              </div>
                            </td>
                          );
                        }
                        if (f.maps === "life" && active.key === "issue") {
                          const currentLife = r.recordedLife !== undefined && r.recordedLife !== null ? Number(r.recordedLife) : (r.tool_id.trim() ? 0 : null);
                          const rated = r.expectedLife && Number(r.expectedLife) > 0 ? Number(r.expectedLife) : null;
                          const val = r.vals[f.key] !== undefined && r.vals[f.key] !== "" ? r.vals[f.key] : (currentLife !== null ? String(currentLife) : "");
                          const numVal = Number(val) || 0;
                          return (
                            <td key={f.key} style={{ minWidth: 155 }}>
                              <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 10 }}>
                                  <span style={{ color: "#1e4e5c" }}>
                                    Current Life: <b style={{ color: "#0f766e" }}>{currentLife !== null ? `${currentLife}m` : "—"}</b>
                                  </span>
                                  {rated && (
                                    <span style={{ color: "#1e40af", fontWeight: 700, background: "#dbeafe", padding: "1px 5px", borderRadius: 3 }}>
                                      Rated: {rated}m
                                    </span>
                                  )}
                                </div>
                                <input
                                  className="input num"
                                  type="number"
                                  step="any"
                                  placeholder="0"
                                  value={val}
                                  onChange={(e) => setRVal(i, f.key, e.target.value)}
                                  style={{ width: "100%", background: "#fff", fontWeight: 600 }}
                                />
                                {rated && (
                                  <div className="muted" style={{ fontSize: 10, color: numVal >= rated ? "#dc2626" : "#64748b" }}>
                                    {numVal >= rated
                                      ? `⚠️ At/over 100% of vendor rated capacity (${rated}m)`
                                      : `${(rated - numVal).toFixed(1)}m capacity remaining`}
                                  </div>
                                )}
                              </div>
                            </td>
                          );
                        }
                        if (f.maps === "life" && active.key === "chipoff") {
                          const rated = r.expectedLife && Number(r.expectedLife) > 0 ? Number(r.expectedLife) : null;
                          const failLife = Number(r.vals[f.key]) || 0;
                          const premature = rated && failLife > 0 && failLife < rated;
                          return (
                            <td key={f.key} style={{ minWidth: 150 }}>
                              <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                                {rated && (
                                  <div style={{ fontSize: 10, color: "#1e40af", fontWeight: 700 }}>
                                    Vendor Rated: <b>{rated}m</b>
                                  </div>
                                )}
                                <input
                                  className="input num"
                                  type="number"
                                  step="0.01"
                                  placeholder="Life at failure (e.g. 20m)"
                                  value={r.vals[f.key] ?? ""}
                                  onChange={(e) => setRVal(i, f.key, e.target.value)}
                                />
                                {premature && (
                                  <div style={{ fontSize: 10, color: "#dc2626", fontWeight: 700, lineHeight: 1.2 }}>
                                    ⚠️ Only {failLife}m of {rated}m ({Math.round((failLife / rated) * 100)}%) — premature vendor failure
                                  </div>
                                )}
                              </div>
                            </td>
                          );
                        }
                        if (f.maps === "life" && active.key === "return") {
                          const currentLife = Number(r.recordedLife) || 0;
                          const rated = r.expectedLife && Number(r.expectedLife) > 0 ? Number(r.expectedLife) : null;
                          const runVal = Number(r.vals[f.key]) || 0;
                          const newCumulative = runVal > 0 ? (currentLife + runVal).toFixed(2) : null;
                          return (
                            <td key={f.key} style={{ minWidth: 140 }}>
                              <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 10, color: "#1e4e5c" }}>
                                  <span>Recorded: <b>{currentLife}m</b></span>
                                  {rated && (
                                    <span style={{ color: "#1e40af", fontWeight: 700, background: "#dbeafe", padding: "1px 4px", borderRadius: 3 }}>
                                      Rated: {rated}m
                                    </span>
                                  )}
                                  {newCumulative && <span style={{ color: "#2e7d5b", fontWeight: 700 }}>↳ Total: {newCumulative}m</span>}
                                </div>
                                <input
                                  className="input num"
                                  type="number"
                                  step="0.01"
                                  placeholder={currentLife > 0 ? "+ run (e.g. 0.2m)" : "e.g. 0.5m"}
                                  value={r.vals[f.key] ?? ""}
                                  onChange={(e) => setRVal(i, f.key, e.target.value)}
                                />
                              </div>
                            </td>
                          );
                        }
                        return (
                          <td key={f.key}>
                            <Field f={f} value={r.vals[f.key] ?? ""} onChange={(v) => setRVal(i, f.key, v)} />
                          </td>
                        );
                      })}
                      <td style={{ fontSize: 12 }}>
                        {res ? (res.ok
                          ? <span className="chip chip-avail">{res.txn_id}</span>
                          : <span className="chip chip-wscrap" title={res.errors.join(" ")}>blocked</span>
                        ) : <span className="muted">—</span>}
                        {res && res.warnings.length > 0 &&
                          <span className="chip chip-wregr" style={{ marginLeft: 6 }} title={res.warnings.join(" ")}>flag</span>}
                      </td>
                      <td><button className="btn-ghost" style={{ padding: "4px 8px", cursor: "pointer" }} onClick={() => delRow(i)}>✕</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="toolbar" style={{ marginBottom: 0 }}>
            <label className="btn-ghost" style={{ border: "1px solid var(--line)", cursor: "pointer", display: "inline-flex", alignItems: "center" }}>
              ⬆ Upload log (.xlsx)
              <input type="file" accept=".xlsx,.xls" onChange={handleFileUpload} style={{ display: "none" }} />
            </label>
            <button className="btn-ghost" style={{ border: "1px solid var(--line)", cursor: "pointer" }} onClick={addRow}>+ Add row</button>
            <button
              type="button"
              className="btn-ghost"
              style={{ border: "1px solid var(--line)", cursor: "pointer" }}
              onClick={saveDraftManually}
              title="Save current changes as draft"
            >
              💾 Save Draft
            </button>
            <div className="spacer" />
            {draftSavedAt && (
              <span className="muted" style={{ fontSize: 12, display: "inline-flex", alignItems: "center", gap: 4 }}>
                <span style={{ color: "#16a34a" }}>✓</span> Draft saved {draftSavedAt}
              </span>
            )}
            {summary && <span className="muted" style={{ fontSize: 13 }}>{summary}</span>}
            <button
              className="btn"
              onClick={post}
              disabled={busy || isReadOnly}
              style={isReadOnly ? { opacity: 0.6, cursor: "not-allowed" } : undefined}
            >
              {isReadOnly ? "Post (Disabled for Viewer)" : busy ? "Posting…" : "Post all"}
            </button>
          </div>
        </div>
      </div>

      {results && results.some((r) => r.warnings.length > 0) && (
        <div className="panel" style={{ marginTop: 16, borderColor: "var(--warn)", background: "#fffdf5" }}>
          <div className="panel-head" style={{ color: "#8a5a12", fontWeight: 700 }}>
            ⚠️ AI-TMS Stock Intelligence &amp; Spare Alerts
          </div>
          <div className="panel-pad">
            {results.filter((r) => r.warnings.length > 0).map((r, i) => (
              <div key={i} style={{ fontSize: 13, marginBottom: 8, display: "flex", alignItems: "flex-start", gap: 8 }}>
                <span className="id" style={{ fontWeight: 700 }}>{r.id}:</span>
                <div style={{ color: "#68430a" }}>
                  {r.warnings.map((w, wi) => (
                    <div key={wi} style={{ marginBottom: 2 }}>{w}</div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {results && results.some((r) => !r.ok) && (
        <div className="panel" style={{ marginTop: 16 }}>
          <div className="panel-head">Blocked rows</div>
          <div className="panel-pad">
            {results.filter((r) => !r.ok).map((r, i) => (
              <div key={i} style={{ fontSize: 13, marginBottom: 6 }}>
                <span className="id">{r.id || "(new tool)"}</span> — <span style={{ color: "var(--danger)" }}>{r.errors.join("; ")}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}