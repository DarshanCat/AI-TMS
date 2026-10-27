import { readFileSync, writeFileSync } from "node:fs";

// 1. Patch ToolIdAutocomplete.tsx
let ac = readFileSync("app/dashboard/inbox/ToolIdAutocomplete.tsx", "utf8").replace(/\r\n/g, "\n");
ac = ac.replace(
  `export interface ToolMatch {
  tool_id: string;
  name: string | null;
  type: string | null;
  status: string;
}`,
  `export interface ToolMatch {
  tool_id: string;
  name: string | null;
  type: string | null;
  status: string;
  life?: number | null;
}`
);
ac = ac.replaceAll(
  `.select("tool_id,name,type,status")`,
  `.select("tool_id,name,type,status,life")`
);
writeFileSync("app/dashboard/inbox/ToolIdAutocomplete.tsx", ac, "utf8");
console.log("Patched ToolIdAutocomplete.tsx successfully.");

// 2. Patch InboxForms.tsx
let forms = readFileSync("app/dashboard/inbox/InboxForms.tsx", "utf8").replace(/\r\n/g, "\n");

// Add recordedLife to RowDraft
forms = forms.replace(
  `interface RowDraft {
  rowKey: string;
  tool_id: string;
  qty: string;
  vals: Record<string, string>;
  resolvedName?: string;
}`,
  `interface RowDraft {
  rowKey: string;
  tool_id: string;
  qty: string;
  vals: Record<string, string>;
  resolvedName?: string;
  recordedLife?: number | null;
}`
);

// Update addReturnRow to receive recordedLife
forms = forms.replace(
  `function addReturnRow(toolId: string, machine: string, person: string, qty: number) {
    setRows((rs) => {
      const base = rs.length === 1 && !rs[0].tool_id.trim() ? [] : rs;
      const row = initRow(active);
      row.tool_id = toolId;
      row.qty = String(qty);
      return [...base, row];
    });`,
  `function addReturnRow(toolId: string, machine: string, person: string, qty: number, recordedLife?: number | null) {
    setRows((rs) => {
      const base = rs.length === 1 && !rs[0].tool_id.trim() ? [] : rs;
      const row = initRow(active);
      row.tool_id = toolId;
      row.qty = String(qty);
      row.recordedLife = recordedLife ?? null;
      return [...base, row];
    });`
);

// Update ToolIdAutocomplete onResolved in table
forms = forms.replace(
  `onResolved={(m) => setRows((rs) => rs.map((row, j) =>
                            j === i ? { ...row, resolvedName: m?.name ?? undefined } : row))}`,
  `onResolved={(m) => setRows((rs) => rs.map((row, j) =>
                            j === i ? { ...row, resolvedName: m?.name ?? undefined, recordedLife: m?.life ?? null } : row))}`
);

writeFileSync("app/dashboard/inbox/InboxForms.tsx", forms, "utf8");
console.log("Patched InboxForms.tsx successfully.");
