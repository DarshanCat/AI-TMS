import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const toolId = (searchParams.get("tool_id") ?? "").trim();
    if (!toolId) {
      return NextResponse.json({ history: [] });
    }

    const rows = await query(`
      SELECT txn_type, ts, person, tofrom, machine
      FROM tool_ledger
      WHERE tool_id = $1
      ORDER BY ts DESC
      LIMIT 5
    `, [toolId]);

    return NextResponse.json({ history: rows });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error fetching history";
    return NextResponse.json({ error: message, history: [] }, { status: 500 });
  }
}
