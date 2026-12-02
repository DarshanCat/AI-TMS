import { createClient } from "@/lib/supabase/server";
import { query } from "@/lib/db";
import RecentActivity, { RecentLedgerItem, RecentP2pItem } from "./RecentActivity";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: inv } = await supabase
    .from("tool_inventory")
    .select("avail,inuse,wregr,atregr,wscrap,scrap")
    .limit(5000);

  const rows = inv ?? [];
  const has = rows.length > 0;
  const sum = (k: "avail" | "inuse" | "wregr" | "atregr" | "wscrap" | "scrap") =>
    rows.reduce((a: number, r: any) => a + (Number(r[k]) || 0), 0);

  // Live KPI totals computed from tool_inventory
  const kpis = [
    { k: "Tools tracked", v: rows.length, accent: true },
    { k: "Available", v: sum("avail") },
    { k: "In use", v: sum("inuse") },
    { k: "Waiting regrind", v: sum("wregr") },
    { k: "Waiting scrap", v: sum("wscrap") },
    { k: "At vendor", v: sum("atregr") },
    { k: "Scrapped", v: sum("scrap") },
  ];

  // Fetch recent tool ledger transactions joined with master descriptions
  let recentLedger: RecentLedgerItem[] = [];
  try {
    const ledgerSql = `
      SELECT 
        l.id, 
        l.ts, 
        l.tool_id, 
        l.txn_type, 
        l.qty, 
        l.person, 
        l.machine, 
        l.tofrom, 
        l.dc, 
        l.condition, 
        l.life, 
        l.remarks, 
        l.part_no, 
        l.issued_by,
        m.name as tool_name,
        m.type as tool_type
      FROM tool_ledger l
      LEFT JOIN tool_master m ON l.tool_id = m.tool_id
      ORDER BY l.id DESC
      LIMIT 25;
    `;
    const res = await query<any>(ledgerSql);
    recentLedger = res.map((r) => ({
      id: r.id,
      ts: r.ts instanceof Date ? r.ts.toISOString() : String(r.ts || ""),
      tool_id: r.tool_id,
      txn_type: r.txn_type || "ISSUE",
      qty: Number(r.qty) || 1,
      person: r.person || null,
      machine: r.machine || null,
      tofrom: r.tofrom || null,
      dc: r.dc || null,
      condition: r.condition || null,
      life: r.life || null,
      remarks: r.remarks || null,
      part_no: r.part_no || null,
      issued_by: r.issued_by || null,
      tool_name: r.tool_name || null,
      tool_type: r.tool_type || null,
    }));
  } catch (err) {
    console.error("Failed to load recent ledger for dashboard:", err);
  }

  // Fetch recent P2P activities
  let recentP2p: RecentP2pItem[] = [];
  try {
    const p2pSql = `
      SELECT 
        id, 
        pr_no as doc_no, 
        'PR' as doc_type, 
        COALESCE(vendor_name, 'Purchase Requisition') as title, 
        status, 
        vendor_name, 
        created_at, 
        total_estimated_value as amount, 
        requested_by as creator
      FROM p2p_pr
      ORDER BY id DESC
      LIMIT 10;
    `;
    const res = await query<any>(p2pSql);
    recentP2p = res.map((r) => ({
      id: String(r.id),
      doc_no: r.doc_no || `PR-${r.id}`,
      doc_type: "PR",
      title: r.title || "Purchase Requisition",
      status: r.status || "DRAFT",
      vendor_name: r.vendor_name || null,
      created_at: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at || ""),
      amount: Number(r.amount) || null,
      creator: r.creator || null,
    }));
  } catch (e) {
    // If table not present or columns vary, keep empty
  }

  return (
    <div>
      <h1 className="page-title">Dashboard</h1>
      <p className="page-sub">
        {has ? "Live tool inventory across the crib." : "Live tool inventory across the crib. (0 tools currently registered)"}
      </p>

      <div className="grid-kpi">
        {kpis.map((t) => (
          <div key={t.k} className={"kpi" + (t.accent ? " accent" : "")}>
            <div className="k">{t.k}</div>
            <div className="v">{t.v.toLocaleString()}</div>
          </div>
        ))}
      </div>

      {/* Live Recent Activity Feed */}
      <RecentActivity ledgerRows={recentLedger} p2pRows={recentP2p} />
    </div>
  );
}
