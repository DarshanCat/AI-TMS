export const dynamic = "force-dynamic";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import EnterpriseShell from "./EnterpriseShell";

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

  const accessibleUrls = navItems.map(([, href]) => href);

  return (
    <EnterpriseShell
      user={user}
      roleBadge={roleBadge}
      badgeBg={badgeBg}
      navHeading={navHeading}
      accessibleUrls={accessibleUrls}
    >
      {children}
    </EnterpriseShell>
  );
}
