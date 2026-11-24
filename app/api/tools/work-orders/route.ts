import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    // 1. Fetch distinct work orders already recorded in tool_ledger
    const ledgerWOs = await query<{ work_order: string }>(`
      SELECT DISTINCT TRIM(work_order) AS work_order
      FROM tool_ledger
      WHERE work_order IS NOT NULL AND TRIM(work_order) <> ''
      ORDER BY work_order ASC
      LIMIT 200
    `);

    // 2. Fetch distinct work orders from recent ISSUE events along with tool_id
    const recentIssues = await query<{
      tool_id: string;
      work_order: string;
      machine: string | null;
      person: string | null;
    }>(`
      SELECT DISTINCT ON (tool_id)
        tool_id,
        TRIM(work_order) AS work_order,
        machine,
        person
      FROM tool_ledger
      WHERE txn_type = 'ISSUE' AND work_order IS NOT NULL AND TRIM(work_order) <> ''
      ORDER BY tool_id, ts DESC
      LIMIT 100
    `);

    // 3. Fallback standard suggestions if database has few work orders
    const existingList = ledgerWOs.map((r) => r.work_order);
    const standardSuggestions = [
      "WO-202611-001",
      "WO-202611-002",
      "WO-OP10-MAIN",
      "WO-OP20-FINISH",
      "WO-CRIB-RETURN",
    ];

    const merged = Array.from(new Set([...existingList, ...standardSuggestions])).sort();

    return NextResponse.json({
      workOrders: merged,
      recentIssues,
    });
  } catch (err: any) {
    console.error("Error fetching work orders:", err);
    return NextResponse.json(
      { error: err.message || "Failed to load work orders" },
      { status: 500 }
    );
  }
}
