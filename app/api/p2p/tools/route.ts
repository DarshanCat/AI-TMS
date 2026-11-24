import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { query } from "@/lib/db";

// GET /api/p2p/tools?q=... - Autocomplete from tool_master only
export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") ?? "").trim();

    let sql = `
      SELECT 
        tm.tool_id,
        tm.name,
        tm.type,
        tm.brand,
        tm.vendor AS default_vendor,
        tm.unit_price AS default_price,
        tm.storage_location,
        tm.expected_life,
        tm.life_uom,
        tm.category,
        COALESCE(ti.avail, 0)::int AS current_avail,
        COALESCE(ti.inuse, 0)::int AS current_inuse
      FROM tool_master tm
      LEFT JOIN tool_inventory ti ON tm.tool_id = ti.tool_id
    `;

    const params: any[] = [];
    if (q.length > 0) {
      params.push(`%${q}%`);
      sql += ` WHERE tm.tool_id ILIKE $1 OR tm.name ILIKE $1 OR tm.type ILIKE $1`;
    }

    sql += ` ORDER BY tm.tool_id ASC LIMIT 30`;

    const tools = await query(sql, params);
    return NextResponse.json({ tools });
  } catch (err: any) {
    console.error("GET /api/p2p/tools error:", err);
    return NextResponse.json({ error: err.message || "Failed to search tools in master" }, { status: 500 });
  }
}
