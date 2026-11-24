import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const user = await getCurrentUser();
    const role = (user?.role || "").toLowerCase();
    const isAllowed = ["admin", "super_admin", "engineer", "tool_engineer"].includes(role);

    if (!isAllowed) {
      return NextResponse.json({ error: "Unauthorized: Tool Engineer / Admin access required." }, { status: 403 });
    }

    // Run the system auto-calculation based on shop-floor issue frequency and active usage
    await query(`
      WITH stats AS (
        SELECT 
          m.tool_id,
          COALESCE(SUM(l.qty) FILTER (WHERE l.txn_type = 'ISSUE'), 0) AS issued_qty,
          COUNT(l.id) FILTER (WHERE l.txn_type = 'ISSUE') AS issue_txns,
          COALESCE(i.inuse, 0) AS inuse
        FROM tool_master m
        LEFT JOIN tool_ledger l ON m.tool_id = l.tool_id
        LEFT JOIN tool_inventory i ON m.tool_id = i.tool_id
        GROUP BY m.tool_id, i.inuse
      )
      UPDATE tool_master m
      SET category = CASE 
        WHEN s.issued_qty >= 8 OR s.issue_txns >= 4 OR s.inuse >= 4 THEN 'A'
        WHEN s.issued_qty >= 2 OR s.issue_txns >= 2 OR s.inuse >= 1 THEN 'B'
        ELSE 'C'
      END,
      updated_at = NOW()
      FROM stats s
      WHERE m.tool_id = s.tool_id;
    `);

    // Fetch refreshed tool categories and breakdown
    const tools = await query<{ tool_id: string; category: string }>(`
      SELECT tool_id, category FROM tool_master ORDER BY tool_id ASC
    `);

    const summary = await query<{ category: string; count: string }>(`
      SELECT category, COUNT(*) AS count
      FROM tool_master
      GROUP BY category
      ORDER BY category ASC;
    `);

    const counts = {
      A: Number(summary.find((s) => s.category === "A")?.count || 0),
      B: Number(summary.find((s) => s.category === "B")?.count || 0),
      C: Number(summary.find((s) => s.category === "C")?.count || 0),
    };

    return NextResponse.json({
      ok: true,
      message: `System ABC auto-calculation complete! Category A (High): ${counts.A}, Category B (Med): ${counts.B}, Category C (Rare): ${counts.C}`,
      counts,
      tools,
    });
  } catch (err: any) {
    console.error("Recalculate ABC error:", err);
    return NextResponse.json({ error: err.message || "Failed to recalculate ABC categories" }, { status: 500 });
  }
}
