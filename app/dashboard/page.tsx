import { createClient } from "@/lib/supabase/server";
import { query } from "@/lib/db";
import Link from "next/link";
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

  // Live KPI totals computed from tool_inventory with SAP ERP semantic themes
  const kpis = [
    {
      k: "Tools Tracked",
      v: rows.length,
      sub: "Total registered in master",
      color: "#0284c7",
      bg: "#f0f9ff",
      href: "/dashboard/master",
      icon: "📑",
    },
    {
      k: "Available (Crib)",
      v: sum("avail"),
      sub: "Ready for floor issuance",
      color: "#16a34a",
      bg: "#f0fdf4",
      href: "/dashboard/inventory",
      icon: "✅",
    },
    {
      k: "In Use (Spindles)",
      v: sum("inuse"),
      sub: "Active on machines",
      color: "#2563eb",
      bg: "#eff6ff",
      href: "/dashboard/prepare",
      icon: "⚙️",
    },
    {
      k: "Waiting Regrind",
      v: sum("wregr"),
      sub: "Pending re-sharpening",
      color: "#d97706",
      bg: "#fffbeb",
      href: "/dashboard/p2p?tab=qa",
      icon: "🔄",
    },
    {
      k: "Waiting Scrap",
      v: sum("wscrap"),
      sub: "QA scrap inspection",
      color: "#dc2626",
      bg: "#fef2f2",
      href: "/dashboard/scrap",
      icon: "⚠️",
    },
    {
      k: "At Vendor",
      v: sum("atregr"),
      sub: "Sent for external regrind",
      color: "#9333ea",
      bg: "#faf5ff",
      href: "/dashboard/ledger",
      icon: "🚚",
    },
    {
      k: "Scrapped Total",
      v: sum("scrap"),
      sub: "Decommissioned tools",
      color: "#64748b",
      bg: "#f8fafc",
      href: "/dashboard/scrap",
      icon: "🗑️",
    },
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
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 18, flexWrap: "wrap", gap: 12 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 2 }}>
            <span style={{ fontSize: 11, fontWeight: 800, padding: "2px 6px", borderRadius: 4, background: "#0284c7", color: "#ffffff" }}>
              SAP S/4 TMS
            </span>
            <span style={{ fontSize: 11, color: "#64748b", fontWeight: 600 }}>PLANT 1001 · FOUNDRY &amp; CNC</span>
          </div>
          <h1 style={{ fontSize: 20, fontWeight: 800, margin: 0, color: "#0f172a", letterSpacing: "-0.01em" }}>
            Crib Executive Cockpit
          </h1>
          <p style={{ margin: "2px 0 0", fontSize: 12.5, color: "#64748b" }}>
            {has ? "Live crib inventory, tool spindle tracking, and P2P lifecycle across Vijay Spheroidals." : "Live tool inventory across the crib. (0 tools currently registered)"}
          </p>
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <Link
            href="/dashboard/inbox"
            style={{
              fontSize: 12,
              fontWeight: 700,
              padding: "6px 12px",
              borderRadius: 6,
              background: "#0284c7",
              color: "#ffffff",
              textDecoration: "none",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              boxShadow: "0 1px 3px rgba(2,132,199,0.25)",
            }}
          >
            <span>+ Quick Issue / Move</span>
          </Link>
          <Link
            href="/dashboard/p2p"
            style={{
              fontSize: 12,
              fontWeight: 700,
              padding: "6px 12px",
              borderRadius: 6,
              background: "#ffffff",
              color: "#0f766e",
              border: "1px solid #99f6e4",
              textDecoration: "none",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <span>🛒 Procure (P2P)</span>
          </Link>
        </div>
      </div>

      {/* SAP Fiori Industrial Analytical Tiles */}
      <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", marginBottom: 20 }}>
        {kpis.map((t) => (
          <Link
            key={t.k}
            href={t.href}
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderTop: `3px solid ${t.color}`,
              borderRadius: 8,
              padding: "12px 14px",
              textDecoration: "none",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
              transition: "transform 0.15s ease, box-shadow 0.15s ease",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = "translateY(-2px)";
              e.currentTarget.style.boxShadow = "0 6px 15px rgba(0,0,0,0.08)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = "translateY(0)";
              e.currentTarget.style.boxShadow = "0 1px 3px rgba(0,0,0,0.04)";
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                {t.k}
              </span>
              <span style={{ fontSize: 16 }}>{t.icon}</span>
            </div>
            <div style={{ fontSize: 26, fontWeight: 800, color: "#0f172a", fontFamily: "var(--mono)", lineHeight: 1.1 }}>
              {t.v.toLocaleString()}
            </div>
            <div style={{ fontSize: 10, color: "#94a3b8", marginTop: 4, fontWeight: 500 }}>
              {t.sub}
            </div>
          </Link>
        ))}
      </div>

      {/* Live Recent Activity Feed */}
      <RecentActivity ledgerRows={recentLedger} p2pRows={recentP2p} />
    </div>
  );
}
