import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { getCurrentUser } from "@/lib/auth";
import { query } from "@/lib/db";

/**
 * GET /api/reports/broken-tools?month=YYYY-MM
 *
 * Management report (Excel) with ONLY the tools that were broken in the chosen month.
 *
 * "Broken" follows the same rule as the Broken / Scrapped (Month) card on the Reports screen: a ledger entry of type
 * CHIPOFF whose condition contains "broken" (any case). The month is the month on the plant's clock (Indian Standard
 * Time), the same way the Reports screen groups its months. This route reads the ledger directly, so it is not limited
 * to the latest 5,000 ledger rows.
 *
 * Read-only: it never writes to the database.
 */

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const COMPANY = "Vijay Spheroidals Pvt. Ltd.";
const SYSTEM = "Tool Management System (AI-TMS)";
const IST = "Asia/Kolkata";
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

// Palette (matches the application's steel / teal theme)
const C = {
  dark: "FF1E4E5C",
  darkText: "FF1E4E5C",
  band: "FFF2F6F7",
  total: "FFE3ECEF",
  border: "FFBFC9CE",
  muted: "FF5B636E",
  red: "FFC53030",
  white: "FFFFFFFF",
};

interface BrokenEventRow {
  id: string | number;
  ts: Date | string;
  tool_id: string;
  tool_name: string | null;
  tool_type: string | null;
  qty: number | string;
  machine: string | null;
  person: string | null;
  condition: string | null;
  remarks: string | null;
  part_no: string | null;
  work_order: string | null;
  avail_now: number | null;
}

/** A Date whose UTC clock reads the Indian wall-clock time, so Excel shows IST exactly (Excel dates have no time zone). */
const istWall = (d: Date) => new Date(d.getTime() + IST_OFFSET_MS);

const fmtDate = (d: Date) => new Intl.DateTimeFormat("en-GB", { timeZone: IST, day: "2-digit", month: "short", year: "numeric" }).format(d);
const fmtTime = (d: Date) => new Intl.DateTimeFormat("en-GB", { timeZone: IST, hour: "2-digit", minute: "2-digit", hour12: false }).format(d);

function monthInfo(month: string) {
  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const last = new Date(Date.UTC(y, m, 0));
  const f = (d: Date) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "2-digit", month: "short", year: "numeric" }).format(d);
  return {
    label: new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", month: "long", year: "numeric" }).format(first),
    period: `${f(first)} to ${f(last)}`,
  };
}

const thin = { style: "thin" as const, color: { argb: C.border } };
const allBorders = { top: thin, left: thin, bottom: thin, right: thin };

function addTitleBlock(ws: ExcelJS.Worksheet, lastCol: number, title: string, subtitle: string) {
  ws.mergeCells(1, 1, 1, lastCol);
  const c1 = ws.getCell(1, 1);
  c1.value = title;
  c1.font = { name: "Calibri", size: 16, bold: true, color: { argb: C.darkText } };
  c1.alignment = { vertical: "middle" };
  ws.getRow(1).height = 26;
  ws.mergeCells(2, 1, 2, lastCol);
  const c2 = ws.getCell(2, 1);
  c2.value = subtitle;
  c2.font = { name: "Calibri", size: 10, color: { argb: C.muted } };
  c2.alignment = { vertical: "middle" };
  ws.getRow(2).height = 16;
  ws.getRow(3).height = 6;
}

function styleHeaderRow(row: ExcelJS.Row, firstCol: number, lastCol: number) {
  row.height = 30;
  for (let c = firstCol; c <= lastCol; c++) {
    const cell = row.getCell(c);
    cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: C.white } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: C.dark } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = allBorders;
  }
}

function styleBodyRow(row: ExcelJS.Row, lastCol: number, index: number, align: Record<number, "left" | "center" | "right">) {
  for (let c = 1; c <= lastCol; c++) {
    const cell = row.getCell(c);
    cell.font = { name: "Calibri", size: 10 };
    cell.border = allBorders;
    cell.alignment = { vertical: "middle", horizontal: align[c] ?? "left", wrapText: true };
    if (index % 2 === 1) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: C.band } };
  }
}

function styleTotalRow(row: ExcelJS.Row, lastCol: number) {
  row.height = 22;
  for (let c = 1; c <= lastCol; c++) {
    const cell = row.getCell(c);
    cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: C.darkText } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: C.total } };
    cell.border = { top: { style: "medium", color: { argb: C.dark } }, left: thin, bottom: thin, right: thin };
    cell.alignment = { vertical: "middle", horizontal: c === 1 ? "left" : "center" };
  }
}

function printSetup(ws: ExcelJS.Worksheet, orientation: "portrait" | "landscape", titleRow?: number) {
  ws.pageSetup = {
    paperSize: 9, // A4
    orientation,
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: { left: 0.5, right: 0.5, top: 0.6, bottom: 0.7, header: 0.3, footer: 0.3 },
    horizontalCentered: true,
    ...(titleRow ? { printTitlesRow: `${titleRow}:${titleRow}` } : {}),
  };
  ws.headerFooter = {
    oddFooter: `&L&8${COMPANY} - AI-TMS Broken Tools Report&C&8Confidential - for internal management use&R&8Page &P of &N`,
  };
}

function emptyMessage(ws: ExcelJS.Worksheet, rowNo: number, lastCol: number, text: string) {
  ws.mergeCells(rowNo, 1, rowNo, lastCol);
  const cell = ws.getCell(rowNo, 1);
  cell.value = text;
  cell.font = { name: "Calibri", size: 11, italic: true, color: { argb: C.muted } };
  cell.alignment = { vertical: "middle", horizontal: "center" };
  cell.border = allBorders;
  ws.getRow(rowNo).height = 40;
}

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized: Please sign in." }, { status: 401 });
    }

    const month = (new URL(req.url).searchParams.get("month") ?? "").trim();
    if (!MONTH_RE.test(month)) {
      return NextResponse.json({ error: "Invalid month. Use the format YYYY-MM, for example 2026-11." }, { status: 400 });
    }

    const rows = await query<BrokenEventRow>(
      `SELECT l.id, l.ts, l.tool_id,
              i.name AS tool_name, i.type AS tool_type, i.avail AS avail_now,
              l.qty, l.machine, l.person, l.condition, l.remarks, l.part_no, l.work_order
         FROM tool_ledger l
         LEFT JOIN tool_inventory i ON i.tool_id = l.tool_id
        WHERE l.txn_type = 'CHIPOFF'
          AND LOWER(COALESCE(l.condition, '')) LIKE '%broken%'
          AND to_char(l.ts AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM') = $1
        ORDER BY l.ts ASC, l.id ASC`,
      [month],
    );

    const events = rows.map((r) => ({ ...r, when: r.ts instanceof Date ? r.ts : new Date(r.ts), qty: Number(r.qty) || 0 }));
    const totalPieces = events.reduce((s, e) => s + e.qty, 0);
    const info = monthInfo(month);
    const now = new Date();
    const subtitle = `${COMPANY}  |  ${SYSTEM}  |  ${info.label}`;

    // ---- aggregates
    const byTool = new Map<string, { id: string; name: string; type: string; qty: number; entries: number; first: Date; last: Date; machines: Set<string>; avail: number | null }>();
    const byMachine = new Map<string, { machine: string; qty: number; entries: number; tools: Map<string, number> }>();
    for (const e of events) {
      const t = byTool.get(e.tool_id) ?? { id: e.tool_id, name: e.tool_name ?? "", type: e.tool_type ?? "", qty: 0, entries: 0, first: e.when, last: e.when, machines: new Set<string>(), avail: e.avail_now };
      t.qty += e.qty;
      t.entries += 1;
      if (e.when < t.first) t.first = e.when;
      if (e.when > t.last) t.last = e.when;
      if (e.machine) t.machines.add(e.machine);
      byTool.set(e.tool_id, t);

      const mk = (e.machine ?? "").trim() || "Not recorded";
      const m = byMachine.get(mk) ?? { machine: mk, qty: 0, entries: 0, tools: new Map<string, number>() };
      m.qty += e.qty;
      m.entries += 1;
      m.tools.set(e.tool_id, (m.tools.get(e.tool_id) ?? 0) + e.qty);
      byMachine.set(mk, m);
    }
    const toolList = Array.from(byTool.values()).sort((a, b) => b.qty - a.qty || a.id.localeCompare(b.id));
    const machineList = Array.from(byMachine.values()).sort((a, b) => b.qty - a.qty || a.machine.localeCompare(b.machine));
    const realMachines = machineList.filter((m) => m.machine !== "Not recorded");
    const topTool = toolList[0];
    const topMachine = realMachines[0];

    const wb = new ExcelJS.Workbook();
    wb.creator = `${COMPANY} - AI-TMS`;
    wb.title = `Broken Tools Report - ${info.label}`;
    wb.subject = "Tools broken during the month";
    wb.company = COMPANY;
    wb.created = now;
    wb.modified = now;

    // =============================== Sheet 1: Summary
    const s = wb.addWorksheet("Summary", { views: [{ showGridLines: false }], properties: { tabColor: { argb: C.dark } } });
    s.columns = [{ width: 36 }, { width: 58 }];
    s.mergeCells("A1:B1");
    s.getCell("A1").value = COMPANY.toUpperCase();
    s.getCell("A1").font = { name: "Calibri", size: 18, bold: true, color: { argb: C.white } };
    s.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: C.dark } };
    s.getCell("A1").alignment = { vertical: "middle", horizontal: "left", indent: 1 };
    s.getRow(1).height = 34;
    s.mergeCells("A2:B2");
    s.getCell("A2").value = SYSTEM;
    s.getCell("A2").font = { name: "Calibri", size: 11, color: { argb: C.white } };
    s.getCell("A2").fill = { type: "pattern", pattern: "solid", fgColor: { argb: C.dark } };
    s.getCell("A2").alignment = { vertical: "middle", horizontal: "left", indent: 1 };
    s.getRow(2).height = 22;
    s.getRow(3).height = 14;

    s.mergeCells("A4:B4");
    s.getCell("A4").value = "BROKEN TOOLS REPORT";
    s.getCell("A4").font = { name: "Calibri", size: 15, bold: true, color: { argb: C.darkText } };
    s.getRow(4).height = 24;
    s.mergeCells("A5:B5");
    s.getCell("A5").value = `Month: ${info.label}     |     Period: ${info.period} (Indian Standard Time)`;
    s.getCell("A5").font = { name: "Calibri", size: 11, color: { argb: C.muted } };
    s.getRow(5).height = 20;
    s.getRow(6).height = 10;

    const section = (rowNo: number, text: string) => {
      s.mergeCells(rowNo, 1, rowNo, 2);
      const cell = s.getCell(rowNo, 1);
      cell.value = text;
      cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: C.white } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: C.dark } };
      cell.alignment = { vertical: "middle", indent: 1 };
      s.getRow(rowNo).height = 22;
    };
    const kv = (rowNo: number, label: string, value: string | number, emphasis = false) => {
      const a = s.getCell(rowNo, 1);
      const b = s.getCell(rowNo, 2);
      a.value = label;
      b.value = value;
      a.font = { name: "Calibri", size: 11, bold: true, color: { argb: C.darkText } };
      a.fill = { type: "pattern", pattern: "solid", fgColor: { argb: C.band } };
      b.font = { name: "Calibri", size: emphasis ? 13 : 11, bold: emphasis, color: { argb: emphasis ? C.red : "FF000000" } };
      a.alignment = { vertical: "middle", indent: 1 };
      b.alignment = { vertical: "middle", horizontal: typeof value === "number" ? "left" : "left", indent: 1, wrapText: true };
      a.border = allBorders;
      b.border = allBorders;
      s.getRow(rowNo).height = 22;
    };

    section(7, "KEY FIGURES");
    kv(8, "Total pieces broken", totalPieces, true);
    kv(9, "Broken entries", events.length);
    kv(10, "Different tools affected", byTool.size);
    kv(11, "Machines involved", realMachines.length);
    kv(12, "Most broken tool", topTool ? `${topTool.id}  -  ${topTool.name}  (${topTool.qty} pcs)` : "-");
    kv(13, "Machine with most breakages", topMachine ? `${topMachine.machine}  (${topMachine.qty} pcs)` : "-");
    s.getRow(14).height = 10;
    section(15, "REPORT DETAILS");
    kv(16, "Generated on", `${fmtDate(now)}, ${fmtTime(now)} IST`);
    kv(17, "Generated by", user.email);
    kv(18, "Source", "AI-TMS movement ledger (live data at the time of download)");
    kv(19, "Basis", "Ledger entries of type CHIPOFF with condition Broken. Each entry is counted in the month it happened on the plant's clock (IST).");
    s.getRow(19).height = 36;
    s.getRow(20).height = 12;
    s.mergeCells("A21:B21");
    s.getCell("A21").value = "System-generated report. Confidential - for internal management use only.";
    s.getCell("A21").font = { name: "Calibri", size: 9, italic: true, color: { argb: C.muted } };
    printSetup(s, "portrait");

    // =============================== Sheet 2: By Tool
    const t = wb.addWorksheet("By Tool", { properties: { tabColor: { argb: C.red } }, views: [{ state: "frozen", ySplit: 4, showGridLines: false }] });
    const toolCols = [
      { h: "S.No", w: 7 }, { h: "Tool ID", w: 24 }, { h: "Tool Name", w: 36 }, { h: "Category / Type", w: 18 },
      { h: "Qty Broken", w: 12 }, { h: "No. of Entries", w: 12 }, { h: "First Broken", w: 14 }, { h: "Last Broken", w: 14 },
      { h: "Machines", w: 30 }, { h: "Available in Store Now", w: 16 },
    ];
    t.columns = toolCols.map((c) => ({ width: c.w }));
    addTitleBlock(t, toolCols.length, `Broken Tools by Tool - ${info.label}`, subtitle);
    toolCols.forEach((c, i) => (t.getCell(4, i + 1).value = c.h));
    styleHeaderRow(t.getRow(4), 1, toolCols.length);
    const toolAlign: Record<number, "left" | "center" | "right"> = { 1: "center", 5: "center", 6: "center", 7: "center", 8: "center", 10: "center" };
    toolList.forEach((x, i) => {
      const r = t.getRow(5 + i);
      r.values = [i + 1, x.id, x.name, x.type, x.qty, x.entries, istWall(x.first), istWall(x.last), Array.from(x.machines).sort().join(", "), x.avail ?? ""];
      styleBodyRow(r, toolCols.length, i, toolAlign);
      r.getCell(7).numFmt = "dd-mmm-yyyy";
      r.getCell(8).numFmt = "dd-mmm-yyyy";
      r.getCell(5).font = { name: "Calibri", size: 10, bold: true, color: { argb: C.red } };
    });
    if (toolList.length) {
      const first = 5, last = 4 + toolList.length, tot = last + 1;
      const r = t.getRow(tot);
      r.getCell(1).value = "Total";
      r.getCell(5).value = { formula: `SUM(E${first}:E${last})`, result: totalPieces };
      r.getCell(6).value = { formula: `SUM(F${first}:F${last})`, result: events.length };
      styleTotalRow(r, toolCols.length);
      t.autoFilter = { from: { row: 4, column: 1 }, to: { row: last, column: toolCols.length } };
    } else {
      emptyMessage(t, 5, toolCols.length, `No broken tools were recorded in ${info.label}.`);
    }
    printSetup(t, "landscape", 4);

    // =============================== Sheet 3: By Machine
    const m = wb.addWorksheet("By Machine", { properties: { tabColor: { argb: "FF8A5A12" } }, views: [{ state: "frozen", ySplit: 4, showGridLines: false }] });
    const machCols = [{ h: "S.No", w: 7 }, { h: "Machine", w: 24 }, { h: "Qty Broken", w: 14 }, { h: "No. of Entries", w: 14 }, { h: "Different Tools", w: 14 }, { h: "Most Broken Tool", w: 44 }];
    m.columns = machCols.map((c) => ({ width: c.w }));
    addTitleBlock(m, machCols.length, `Broken Tools by Machine - ${info.label}`, subtitle);
    machCols.forEach((c, i) => (m.getCell(4, i + 1).value = c.h));
    styleHeaderRow(m.getRow(4), 1, machCols.length);
    const machAlign: Record<number, "left" | "center" | "right"> = { 1: "center", 3: "center", 4: "center", 5: "center" };
    machineList.forEach((x, i) => {
      const top = Array.from(x.tools.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
      const r = m.getRow(5 + i);
      r.values = [i + 1, x.machine, x.qty, x.entries, x.tools.size, top ? `${top[0]}  (${top[1]} pcs)` : ""];
      styleBodyRow(r, machCols.length, i, machAlign);
      r.getCell(3).font = { name: "Calibri", size: 10, bold: true, color: { argb: C.red } };
    });
    if (machineList.length) {
      const first = 5, last = 4 + machineList.length, tot = last + 1;
      const r = m.getRow(tot);
      r.getCell(1).value = "Total";
      r.getCell(3).value = { formula: `SUM(C${first}:C${last})`, result: totalPieces };
      r.getCell(4).value = { formula: `SUM(D${first}:D${last})`, result: events.length };
      styleTotalRow(r, machCols.length);
      m.autoFilter = { from: { row: 4, column: 1 }, to: { row: last, column: machCols.length } };
    } else {
      emptyMessage(m, 5, machCols.length, `No broken tools were recorded in ${info.label}.`);
    }
    printSetup(m, "landscape", 4);

    // =============================== Sheet 4: Broken Entries
    const d = wb.addWorksheet("Broken Entries", { properties: { tabColor: { argb: "FF5B636E" } }, views: [{ state: "frozen", ySplit: 4, showGridLines: false }] });
    const detCols = [
      { h: "S.No", w: 7 }, { h: "Entry No.", w: 13 }, { h: "Date", w: 13 }, { h: "Time (IST)", w: 10 }, { h: "Tool ID", w: 24 },
      { h: "Tool Name", w: 34 }, { h: "Category / Type", w: 17 }, { h: "Qty Broken", w: 11 }, { h: "Machine", w: 12 },
      { h: "Reported By", w: 16 }, { h: "Condition", w: 13 }, { h: "Remarks", w: 42 }, { h: "Part No.", w: 13 }, { h: "Work Order", w: 14 },
    ];
    d.columns = detCols.map((c) => ({ width: c.w }));
    addTitleBlock(d, detCols.length, `Broken Tool Entries - ${info.label}`, subtitle);
    detCols.forEach((c, i) => (d.getCell(4, i + 1).value = c.h));
    styleHeaderRow(d.getRow(4), 1, detCols.length);
    const detAlign: Record<number, "left" | "center" | "right"> = { 1: "center", 2: "center", 3: "center", 4: "center", 8: "center", 9: "center" };
    events.forEach((e, i) => {
      const r = d.getRow(5 + i);
      const wall = istWall(e.when);
      r.values = [i + 1, `TXN-${String(e.id).padStart(6, "0")}`, wall, wall, e.tool_id, e.tool_name ?? "", e.tool_type ?? "", e.qty, e.machine ?? "", e.person ?? "", e.condition ?? "", e.remarks ?? "", e.part_no ?? "", e.work_order ?? ""];
      styleBodyRow(r, detCols.length, i, detAlign);
      r.getCell(3).numFmt = "dd-mmm-yyyy";
      r.getCell(4).numFmt = "hh:mm";
      r.getCell(8).font = { name: "Calibri", size: 10, bold: true, color: { argb: C.red } };
    });
    if (events.length) {
      const first = 5, last = 4 + events.length, tot = last + 1;
      const r = d.getRow(tot);
      r.getCell(1).value = "Total";
      r.getCell(8).value = { formula: `SUM(H${first}:H${last})`, result: totalPieces };
      styleTotalRow(r, detCols.length);
      d.autoFilter = { from: { row: 4, column: 1 }, to: { row: last, column: detCols.length } };
    } else {
      emptyMessage(d, 5, detCols.length, `No broken tools were recorded in ${info.label}.`);
    }
    printSetup(d, "landscape", 4);

    const out = await wb.xlsx.writeBuffer();
    const filename = `AI_TMS_Broken_Tools_${month}.xlsx`;

    return new NextResponse(new Uint8Array(out as ArrayBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
        "X-Broken-Pieces": String(totalPieces),
        "X-Broken-Events": String(events.length),
      },
    });
  } catch (err: unknown) {
    console.error("Broken tools export error:", err);
    return NextResponse.json({ error: "Could not create the broken tools report. Please try again." }, { status: 500 });
  }
}
