import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") ?? "").trim();
    if (q.length < 2) {
      return NextResponse.json({ matches: [] });
    }

    const rows = await query(`
      SELECT tool_id, name, type, status
      FROM tool_inventory
      WHERE tool_id ILIKE $1
      ORDER BY tool_id ASC
      LIMIT 30
    `, [`%${q}%`]);

    return NextResponse.json({ matches: rows });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error searching tools";
    return NextResponse.json({ error: message, matches: [] }, { status: 500 });
  }
}
