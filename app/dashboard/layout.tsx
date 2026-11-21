export const dynamic = "force-dynamic";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

const ADMIN_NAV: [string, string][] = [
  ["Dashboard", "/dashboard"],
  ["Procure-to-Pay (P2P) 🛒", "/dashboard/p2p"],
  ["Notifications 🔔", "/dashboard/notifications"],
  ["Tool Entries", "/dashboard/inbox"],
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
  ["User Access 👥", "/dashboard/users"],
  ["Tool Entries (Log)", "/dashboard/inbox"],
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

  const isSuperAdmin = user.role === "super_admin";
  const isAdmin = user.role === "admin" || isSuperAdmin;
  const isManagerial = [
    "admin",
    "super_admin",
    "plant_head",
    "accounts",
    "manager",
    "stores",
    "tms_manager",
    "engineer",
  ].includes(user.role || "");
  const isViewer = user.role === "viewer";
  const navItems = isManagerial ? ADMIN_NAV : isViewer ? VIEWER_NAV : OPERATOR_NAV;
  const who = user.email;

  return (
    <div style={{ display: "grid", gridTemplateColumns: "230px 1fr", minHeight: "100vh" }}>
      <aside style={{ background: "var(--steel-dark)", color: "#c9d6da", display: "flex", flexDirection: "column" }}>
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
              background: isSuperAdmin ? "linear-gradient(135deg, #7c3aed, #4f46e5)" : isAdmin ? "#2e7d5b" : isViewer ? "#0284c7" : "#245366",
              color: "#fff",
              boxShadow: isSuperAdmin ? "0 2px 6px rgba(124, 58, 237, 0.35)" : undefined,
            }}>
              {isSuperAdmin ? "Super Admin" : isAdmin ? "Admin" : isViewer ? "Viewer" : "Operator"}
            </span>
          </div>
          <div style={{ fontSize: 11, color: "#7fa0a9", marginTop: 2 }}>Vijay Spheroidals</div>
        </div>

        <nav style={{ padding: 10, flex: 1, overflowY: "auto" }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: "#5a7a83", padding: "6px 12px 4px", textTransform: "uppercase", letterSpacing: "0.05em" }}>
            {isAdmin ? "Navigation & Management" : isViewer ? "Full System Visibility (View-Only)" : "Daily Entry Operations"}
          </div>
          {navItems.map(([label, href]) => (
            <Link key={href} href={href}
              style={{
                display: "block",
                padding: "8px 12px",
                color: href === "/dashboard/users" ? "#6ee7b7" : "#aebfc4",
                borderRadius: 6,
                fontSize: 13,
                marginBottom: 2,
                fontWeight: href === "/dashboard/inbox" || href === "/dashboard/users" ? 600 : 400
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
        <header style={{ height: 52, borderBottom: "1px solid var(--line)", background: "var(--panel)", display: "flex", alignItems: "center", padding: "0 24px" }}>
          <div style={{ fontWeight: 600, fontSize: 13, color: "var(--ink-soft)" }}>
            Tool Management System · {isSuperAdmin ? "Super Administrator Console" : isAdmin ? "Administrator Console" : isViewer ? "Executive Viewer Workspace (Full Visibility)" : "Shop Floor Entry Workspace"}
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
