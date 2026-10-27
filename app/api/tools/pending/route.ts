import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export async function GET() {
  try {
    const inv = await query<{ tool_id: string; name: string; inuse: number; loc: string }>(`
      SELECT tool_id, name, inuse, loc
      FROM tool_inventory
      WHERE inuse > 0
      ORDER BY tool_id ASC
      LIMIT 500
    `);

    if (inv.length === 0) {
      return NextResponse.json({ tools: [] });
    }

    const ids = inv.map((t) => t.tool_id);
    const ledger = await query<{ tool_id: string; machine: string; person: string; issued_by: string; ts: string }>(`
      SELECT tool_id, machine, person, issued_by, ts
      FROM tool_ledger
      WHERE tool_id = ANY($1) AND txn_type = 'ISSUE'
      ORDER BY ts DESC
    `, [ids]);

    const latestIssue = new Map<string, { machine: string; person: string; issued_by: string; ts: string }>();
    for (const row of ledger) {
      if (!latestIssue.has(row.tool_id)) {
        latestIssue.set(row.tool_id, row);
      }
    }

    const tools = inv.map((t) => {
      const issue = latestIssue.get(t.tool_id);
      return {
        tool_id: t.tool_id,
        name: t.name,
        inuse: t.inuse,
        machine: issue?.machine ?? null,
        person: issue?.person ?? null,
        issued_by: issue?.issued_by ?? null,
        ts: issue?.ts ?? null,
      };
    });

    return NextResponse.json({ tools });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error fetching pending returns";
    return NextResponse.json({ error: message, tools: [] }, { status: 500 });
  }
}
