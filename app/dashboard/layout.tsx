export const dynamic = "force-dynamic";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

const SUPER_ADMIN_NAV: [string, string][] = [
  ["Dashboard", "/dashboard"],
  ["Tool Entries (Log)", "/dashboard/inbox"],
  ["Procure-to-Pay (P2P) 🛒", "/dashboard/p2p"],
  ["Notifications 🔔", "/dashboard/notifications"],
  ["Tool Master 📋", "/dashboard/master"],
  ["Tool Inventory", "/dashboard/inventory"],
  ["Movement Ledger", "/dashboard/ledger"],
  ["Tool Desk", "/dashboard/tool-desk"],
  ["In Use Tools", "/dashboard/prepare"],
  ["Scrap Register", "/dashboard/scrap"],
  ["Vendors", "/dashboard/vendors"],
  ["Forecasting", "/dashboard/forecasting"],
  ["Reports", "/dashboard/reports"],
  ["Daily Register", "/dashboard/daily"],
  ["Nomenclature", "/dashboard/nomenclature"],
  ["Audit Records", "/dashboard/audit"],
  ["User Access 👥", "/dashboard/users"],
];

const ADMIN_NAV: [string, string][] = [
  ["Dashboard", "/dashboard"],
  ["Tool Entries (Log)", "/dashboard/inbox"],
  ["Procure-to-Pay (P2P) 🛒", "/dashboard/p2p"],
  ["Notifications 🔔", "/dashboard/notifications"],
  ["Tool Master 📋", "/dashboard/master"],
  ["Tool Inventory", "/dashboard/inventory"],
  ["Movement Ledger", "/dashboard/ledger"],
  ["Tool Desk", "/dashboard/tool-desk"],
  ["In Use Tools", "/dashboard/prepare"],
  ["Scrap Register", "/dashboard/scrap"],
  ["Vendors", "/dashboard/vendors"],
  ["Forecasting", "/dashboard/forecasting"],
  ["Reports", "/dashboard/reports"],
  ["Daily Register", "/dashboard/daily"],
  ["Nomenclature", "/dashboard/nomenclature"],
  ["Audit Records", "/dashboard/audit"],
];

const PLANT_HEAD_NAV: [string, string][] = [
  ["Dashboard", "/dashboard"],
  ["Procure-to-Pay (P2P) 🛒", "/dashboard/p2p"],
  ["Notifications 🔔", "/dashboard/notifications"],
  ["Tool Inventory", "/dashboard/inventory"],
  ["Reports", "/dashboard/reports"],
  ["Forecasting", "/dashboard/forecasting"],
];

const CEO_NAV: [string, string][] = [
  ["Dashboard", "/dashboard"],
  ["Procure-to-Pay (P2P) 🛒", "/dashboard/p2p"],
  ["Notifications 🔔", "/dashboard/notifications"],
  ["Tool Master 📋 (View)", "/dashboard/master"],
  ["Tool Inventory", "/dashboard/inventory"],
  ["Reports", "/dashboard/reports"],
  ["Forecasting", "/dashboard/forecasting"],
  ["Audit Records", "/dashboard/audit"],
];

const ACCOUNTS_NAV: [string, string][] = [
  ["Dashboard", "/dashboard"],
  ["Procure-to-Pay (P2P) 🛒", "/dashboard/p2p"],
  ["Tool Master 📋 (View)", "/dashboard/master"],
  ["Vendors 🏢", "/dashboard/vendors"],
  ["Tool Inventory", "/dashboard/inventory"],
  ["Movement Ledger", "/dashboard/ledger"],
  ["Reports", "/dashboard/reports"],
  ["Notifications 🔔", "/dashboard/notifications"],
];

const STORES_NAV: [string, string][] = [
  ["Dashboard", "/dashboard"],
  ["Goods Inward (GRN) 📦", "/dashboard/p2p?tab=grn"],
  ["Notifications 🔔", "/dashboard/notifications"],
];

const TMS_QA_NAV: [string, string][] = [
  ["Dashboard", "/dashboard"],
  ["Tool Entries (Log)", "/dashboard/inbox"],
  ["Procure-to-Pay (P2P) 🛒", "/dashboard/p2p"],
  ["Notifications 🔔", "/dashboard/notifications"],
  ["Tool Master 📋", "/dashboard/master"],
  ["Tool Inventory", "/dashboard/inventory"],
  ["Movement Ledger", "/dashboard/ledger"],
  ["Tool Desk Lookup", "/dashboard/tool-desk"],
  ["In Use Tools", "/dashboard/prepare"],
  ["Scrap Register", "/dashboard/scrap"],
  ["Daily Register", "/dashboard/daily"],
];

const ENGINEER_NAV: [string, string][] = [
  ["Dashboard", "/dashboard"],
  ["Tool Entries (Log)", "/dashboard/inbox"],
  ["Procure-to-Pay (P2P) 🛒", "/dashboard/p2p"],
  ["Tool Master 📋", "/dashboard/master"],
  ["Tool Inventory", "/dashboard/inventory"],
  ["Movement Ledger", "/dashboard/ledger"],
  ["In Use Tools", "/dashboard/prepare"],
  ["Tool Desk Lookup", "/dashboard/tool-desk"],
];

const VIEWER_NAV: [string, string][] = [
  ["Dashboard", "/dashboard"],
  ["Procure-to-Pay (P2P) 🛒", "/dashboard/p2p"],
  ["Tool Master 📋", "/dashboard/master"],
  ["Tool Inventory", "/dashboard/inventory"],
  ["Movement Ledger", "/dashboard/ledger"],
  ["Tool Desk", "/dashboard/tool-desk"],
  ["In Use Tools", "/dashboard/prepare"],
  ["Scrap Register", "/dashboard/scrap"],
  ["Vendors", "/dashboard/vendors"],
  ["Forecasting", "/dashboard/forecasting"],
  ["Reports", "/dashboard/reports"],
  ["Daily Register", "/dashboard/daily"],
  ["Nomenclature", "/dashboard/nomenclature"],
  ["Audit Records", "/dashboard/audit"],
];

const OPERATOR_NAV: [string, string][] = [
  ["Procure-to-Pay (P2P) 🛒", "/dashboard/p2p"],
  ["Tool Entries (Issue/Inward/Scrap)", "/dashboard/inbox"],
  ["Daily Register", "/dashboard/daily"],
  ["Tool Master 📋", "/dashboard/master"],
  ["Tool Desk Lookup", "/dashboard/tool-desk"],
  ["In Use Tools", "/dashboard/prepare"],
  ["Inventory Stock", "/dashboard/inventory"],
  ["Movement Ledger", "/dashboard/ledger"],
];

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const email = (user.email || "").toLowerCase();
  const rawRole = (user.role || "operator").toLowerCase();

  const isSuperAdmin = rawRole === "super_admin";
  const isToolEngineer = rawRole === "admin" || rawRole === "tool_engineer" || rawRole === "engineer";
  const isAdmin = isToolEngineer || isSuperAdmin;
  const isCEO = (rawRole === "ceo" || rawRole === "md" || email.includes("aravind") || email.startsWith("hrd@")) && !isSuperAdmin;
  const isPlantHead = (rawRole === "plant_head" || email.includes("rajesh.l")) && !isAdmin && !isCEO;
  const isAccounts = (rawRole === "accounts" || email.includes("accounts@")) && !isAdmin && !isCEO;
  const isStores = (rawRole === "stores" || rawRole === "store_keeper") && !isAdmin && !isCEO;
  const isTMS = (rawRole === "tms_manager" || rawRole === "qa_inspector") && !isAdmin && !isCEO;
  const isViewer = rawRole === "viewer" && !isAdmin && !isCEO;

  let roleBadge = "Operator";
  let badgeBg = "#245366";
  let navItems = OPERATOR_NAV;
  let navHeading = "Daily Entry Operations";

  if (isSuperAdmin) {
    roleBadge = "Super Admin 👑";
    badgeBg = "linear-gradient(135deg, #7c3aed, #4f46e5)";
    navItems = SUPER_ADMIN_NAV;
    navHeading = "Super Administration";
  } else if (isAdmin) {
    roleBadge = "Tool Engineer 🛠️";
    badgeBg = "#2e7d5b";
    navItems = ADMIN_NAV;
    navHeading = "Tool Engineering & Ops";
  } else if (isCEO) {
    roleBadge = "CEO / MD 👔";
    badgeBg = "linear-gradient(135deg, #4c1d95, #6d28d9)";
    navItems = CEO_NAV;
    navHeading = "Executive Management";
  } else if (isPlantHead) {
    roleBadge = "Plant Head 🏭";
    badgeBg = "#b45309";
    navItems = PLANT_HEAD_NAV;
    navHeading = "Plant Operations & Approvals";
  } else if (isAccounts) {
    roleBadge = "Accounts 💳";
    badgeBg = "#1e4e5c";
    navItems = ACCOUNTS_NAV;
    navHeading = "Commercial & Payments";
  } else if (isStores) {
    roleBadge = "Stores 📦";
    badgeBg = "#8a5a12";
    navItems = STORES_NAV;
    navHeading = "Stores Goods Inward (GRN)";
  } else if (isTMS) {
    roleBadge = "Inward & QA Head 🔬";
    badgeBg = "#047857";
    navItems = TMS_QA_NAV;
    navHeading = "Tool PR, Inward & QA";
  } else if (isViewer) {
    roleBadge = "Viewer 👁️";
    badgeBg = "#0284c7";
    navItems = VIEWER_NAV;
    navHeading = "Full System (View Only)";
  }

  const who = user.email;

  return (
    <div style={{ display: "grid", gridTemplateColumns: "230px 1fr", minHeight: "100vh" }}>
      <aside style={{ background: "var(--steel-dark)", color: "#c9d6da", display: "flex", flexDirection: "column", position: "sticky", top: 0, height: "100vh", overflow: "hidden" }}>
        <div style={{ padding: "18px 18px 14px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ fontWeight: 800, color: "#fff", fontSize: 16, letterSpacing: "0.02em" }}>AI-TMS</div>
            <span style={{
              fontSize: 10,
              fontWeight: 800,
              padding: "2px 7px",
              borderRadius: 4,
              letterSpacing: "0.05em",
              textTransform: "uppercase",
              background: badgeBg,
              color: "#fff",
              boxShadow: "0 2px 6px rgba(0,0,0,0.25)",
            }}>
              {roleBadge}
            </span>
          </div>
          <div style={{ fontSize: 11, color: "#7fa0a9", marginTop: 2 }}>Vijay Spheroidals</div>
        </div>

        <nav style={{ padding: 10, flex: 1, overflowY: "auto" }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: "#5a7a83", padding: "6px 12px 4px", textTransform: "uppercase", letterSpacing: "0.05em" }}>
            {navHeading}
          </div>
          {navItems.map(([label, href]) => (
            <Link key={href} href={href}
              style={{
                display: "block",
                padding: "8px 12px",
                color: href === "/dashboard/users" ? "#6ee7b7" : href === "/dashboard/p2p" ? "#7dd3fc" : "#aebfc4",
                borderRadius: 6,
                fontSize: 13,
                marginBottom: 2,
                fontWeight: href === "/dashboard/p2p" || href === "/dashboard/users" ? 600 : 400
              }}>
              {label}
            </Link>
          ))}
        </nav>

        <div style={{ padding: 14, borderTop: "1px solid rgba(255,255,255,0.08)", fontSize: 12 }}>
          <div style={{ fontWeight: 600, color: "#fff", fontSize: 12 }}>{user.name || "Logged In"}</div>
          <div style={{ color: "#7fa0a9", marginBottom: 8, fontSize: 11, wordBreak: "break-all" }}>{who}</div>
          <form action="/auth/signout" method="post">
            <button className="btn-ghost" style={{ border: "1px solid #2c6b7c", color: "#c9d6da", borderRadius: 6, padding: "5px 12px", background: "transparent", cursor: "pointer", fontSize: 11, width: "100%" }}>
              Sign out
            </button>
          </form>
        </div>
      </aside>

      <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
        <header style={{ height: 52, borderBottom: "1px solid var(--line)", background: "var(--panel)", display: "flex", alignItems: "center", padding: "0 24px", position: "sticky", top: 0, zIndex: 30 }}>
          <div style={{ fontWeight: 600, fontSize: 13, color: "var(--ink-soft)" }}>
            Tool Management System · {isSuperAdmin ? "Super Administrator Console" : isAdmin ? "Tool Engineering & Ops Console" : isCEO ? "Executive Management Console" : isPlantHead ? "Plant Operations & Approvals Console" : isAccounts ? "Accounts & Commercial Console" : isStores ? "Stores Goods Receipt (GRN) Console" : isViewer ? "Executive Viewer Workspace (Full Visibility)" : "Shop Floor Entry Workspace"}
          </div>
          <div style={{ flex: 1 }} />
          <div style={{ fontSize: 12, color: "var(--ink-soft)" }}>
            Store · Operations · Regrind
          </div>
        </header>
        <main style={{ padding: 24, overflow: "auto" }}>{children}</main>
      </div>
    </div>
  );
}
