"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { SessionUser } from "@/lib/auth";

// --- SVG Icons (Enterprise SAP Fiori Industrial Style) ---
function IconDashboard({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="7" height="9" x="3" y="3" rx="1" />
      <rect width="7" height="5" x="14" y="3" rx="1" />
      <rect width="7" height="9" x="14" y="12" rx="1" />
      <rect width="7" height="5" x="3" y="16" rx="1" />
    </svg>
  );
}

function IconMove({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 3 4 7l4 4" />
      <path d="M4 7h16" />
      <path d="m16 21 4-4-4-4" />
      <path d="M20 17H4" />
    </svg>
  );
}

function IconSearch({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}

function IconTool({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
    </svg>
  );
}

function IconClipboard({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <path d="m9 14 2 2 4-4" />
    </svg>
  );
}

function IconCart({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="8" cy="21" r="1" />
      <circle cx="19" cy="21" r="1" />
      <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
    </svg>
  );
}

function IconPackage({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m7.5 4.27 9 5.15" />
      <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
      <path d="m3.3 7 8.7 5 8.7-5" />
      <path d="M12 22V12" />
    </svg>
  );
}

function IconFactory({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 20a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8l-7 5V8l-7 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
      <path d="M18 18h.01" />
      <path d="M14 18h.01" />
      <path d="M10 18h.01" />
      <path d="M6 18h.01" />
    </svg>
  );
}

function IconDatabase({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="12" cy="5" rx="9" ry="3" />
      <path d="M3 5v14c0 1.66 4.03 3 9 3s9-1.34 9-3V5" />
      <path d="M3 12c0 1.66 4.03 3 9 3s9-1.34 9-3" />
    </svg>
  );
}

function IconLayers({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z" />
      <path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65" />
      <path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65" />
    </svg>
  );
}

function IconLedger({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z" />
      <path d="M6 6h10" />
      <path d="M6 10h10" />
      <path d="M6 14h6" />
    </svg>
  );
}

function IconTag({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z" />
      <path d="M7 7h.01" />
    </svg>
  );
}

function IconRefresh({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
      <path d="M16 21h5v-5" />
    </svg>
  );
}

function IconTrash({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 6h18" />
      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
      <line x1="10" x2="10" y1="11" y2="17" />
      <line x1="14" x2="14" y1="11" y2="17" />
    </svg>
  );
}

function IconTrending({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
      <polyline points="16 7 22 7 22 13" />
    </svg>
  );
}

function IconChart({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" x2="12" y1="20" y2="10" />
      <line x1="18" x2="18" y1="20" y2="4" />
      <line x1="6" x2="6" y1="20" y2="16" />
    </svg>
  );
}

function IconShield({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function IconUsers({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function IconBell({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}

function IconChevronDown({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function IconChevronRight({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

function IconMenu({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="4" x2="20" y1="12" y2="12" />
      <line x1="4" x2="20" y1="6" y2="6" />
      <line x1="4" x2="20" y1="18" y2="18" />
    </svg>
  );
}

function IconSignOut({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" x2="9" y1="12" y2="12" />
    </svg>
  );
}

export interface NavItemConfig {
  id: string;
  label: string;
  href: string;
  iconName: string;
  badge?: string;
  badgeBg?: string;
}

export interface NavSectionConfig {
  id: string;
  title: string;
  code: string; // SAP Module Code: MM-IM, MM-PUR, MM-MD, QM-PM, BI-GRC, BASIS
  items: NavItemConfig[];
}

// Icon Mapping
const ICON_MAP: Record<string, (props: { size?: number }) => React.JSX.Element> = {
  dashboard: IconDashboard,
  inbox: IconMove,
  "tool-desk": IconSearch,
  prepare: IconTool,
  daily: IconClipboard,
  p2p: IconCart,
  grn: IconPackage,
  vendors: IconFactory,
  master: IconDatabase,
  inventory: IconLayers,
  ledger: IconLedger,
  nomenclature: IconTag,
  regrind: IconRefresh,
  scrap: IconTrash,
  forecasting: IconTrending,
  reports: IconChart,
  audit: IconShield,
  users: IconUsers,
  notifications: IconBell,
};

export default function EnterpriseShell({
  user,
  roleBadge,
  badgeBg,
  navHeading,
  accessibleUrls,
  children,
}: {
  user: SessionUser;
  roleBadge: string;
  badgeBg: string;
  navHeading: string;
  accessibleUrls: string[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const [showCommandPalette, setShowCommandPalette] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [sidebarFilter, setSidebarFilter] = useState<string>("");
  const [profileDropdownOpen, setProfileDropdownOpen] = useState<boolean>(false);

  // Restore sidebar state from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem("ai_tms_sidebar_collapsed");
      if (saved !== null) {
        setIsCollapsed(saved === "true");
      }
    } catch {}
  }, []);

  // Keyboard shortcut Ctrl+K / Cmd+K for SAP T-Code Search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setShowCommandPalette((prev) => !prev);
      } else if (e.key === "Escape") {
        setShowCommandPalette(false);
        setProfileDropdownOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const toggleSidebar = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("ai_tms_sidebar_collapsed", String(next));
      } catch {}
      return next;
    });
  };

  const toggleSection = (sectionId: string) => {
    setCollapsedSections((prev) => ({
      ...prev,
      [sectionId]: !prev[sectionId],
    }));
  };

  // Full SAP Fiori Modular Architecture
  const ALL_SECTIONS: NavSectionConfig[] = useMemo(
    () => [
      {
        id: "core_ops",
        title: "Crib & Core Operations",
        code: "MM-IM",
        items: [
          { id: "dashboard", label: "Executive Dashboard", href: "/dashboard", iconName: "dashboard" },
          { id: "inbox", label: "Tool Issue & Move Log", href: "/dashboard/inbox", iconName: "inbox" },
          { id: "tool-desk", label: "Tool Desk Lookup", href: "/dashboard/tool-desk", iconName: "tool-desk" },
          { id: "prepare", label: "In Use Tools (Shop Floor)", href: "/dashboard/prepare", iconName: "prepare" },
          { id: "daily", label: "Daily Shift Register", href: "/dashboard/daily", iconName: "daily" },
        ],
      },
      {
        id: "p2p_module",
        title: "Procure-to-Pay (P2P)",
        code: "MM-PUR",
        items: [
          { id: "p2p", label: "Requisitions & Orders (P2P)", href: "/dashboard/p2p", iconName: "p2p", badge: "P2P", badgeBg: "#0284c7" },
          { id: "grn", label: "Goods Inward (GRN)", href: "/dashboard/p2p?tab=grn", iconName: "grn", badge: "STORES", badgeBg: "#059669" },
          { id: "vendors", label: "Vendor Master Registry", href: "/dashboard/vendors", iconName: "vendors" },
        ],
      },
      {
        id: "inventory_module",
        title: "Inventory & Master Data",
        code: "MM-MD",
        items: [
          { id: "master", label: "Master Tool Catalog", href: "/dashboard/master", iconName: "master" },
          { id: "inventory", label: "Plant Crib Inventory", href: "/dashboard/inventory", iconName: "inventory" },
          { id: "ledger", label: "Movement Ledger (Audit)", href: "/dashboard/ledger", iconName: "ledger" },
          { id: "nomenclature", label: "Nomenclature Standards", href: "/dashboard/nomenclature", iconName: "nomenclature" },
        ],
      },
      {
        id: "recondition_module",
        title: "Tool Reconditioning & QA",
        code: "QM-PM",
        items: [
          { id: "regrind", label: "Regrind & QA Inspection", href: "/dashboard/p2p?tab=qa", iconName: "regrind", badge: "QA", badgeBg: "#8b5cf6" },
          { id: "scrap", label: "Scrap & Salvage Register", href: "/dashboard/scrap", iconName: "scrap" },
        ],
      },
      {
        id: "analytics_module",
        title: "Analytics & Governance",
        code: "BI-GRC",
        items: [
          { id: "forecasting", label: "Demand Forecasting", href: "/dashboard/forecasting", iconName: "forecasting" },
          { id: "reports", label: "ERP Executive Reports", href: "/dashboard/reports", iconName: "reports" },
          { id: "audit", label: "Audit Records & Logs", href: "/dashboard/audit", iconName: "audit" },
        ],
      },
      {
        id: "admin_module",
        title: "System Administration",
        code: "BASIS",
        items: [
          { id: "users", label: "User Access & RBAC", href: "/dashboard/users", iconName: "users", badge: "RBAC", badgeBg: "#dc2626" },
          { id: "notifications", label: "Alerts & Notifications", href: "/dashboard/notifications", iconName: "notifications" },
        ],
      },
    ],
    []
  );

  // Filter sections based on user role accessible URLs
  const roleSections = useMemo(() => {
    const urlSet = new Set(accessibleUrls.map((u) => u.toLowerCase()));

    return ALL_SECTIONS.map((section) => {
      const allowedItems = section.items.filter((item) => {
        const pureHref = item.href.split("?")[0].toLowerCase();
        // Check exact match or query match
        return urlSet.has(item.href.toLowerCase()) || urlSet.has(pureHref);
      });
      return {
        ...section,
        items: allowedItems,
      };
    }).filter((section) => section.items.length > 0);
  }, [ALL_SECTIONS, accessibleUrls]);

  // Filter items if user typed in sidebar quick filter
  const displayedSections = useMemo(() => {
    if (!sidebarFilter.trim()) return roleSections;
    const q = sidebarFilter.toLowerCase();
    return roleSections
      .map((section) => ({
        ...section,
        items: section.items.filter((item) => item.label.toLowerCase().includes(q) || section.title.toLowerCase().includes(q)),
      }))
      .filter((section) => section.items.length > 0);
  }, [roleSections, sidebarFilter]);

  // Command palette searchable flat list
  const commandPaletteResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase();
    const results: Array<{ label: string; section: string; href: string; iconName: string }> = [];

    roleSections.forEach((section) => {
      section.items.forEach((item) => {
        if (item.label.toLowerCase().includes(q) || section.title.toLowerCase().includes(q) || section.code.toLowerCase().includes(q)) {
          results.push({
            label: item.label,
            section: `${section.code} · ${section.title}`,
            href: item.href,
            iconName: item.iconName,
          });
        }
      });
    });

    return results;
  }, [roleSections, searchQuery]);

  // Compute active item
  const isItemActive = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard";
    const [pathPart, queryPart] = href.split("?");
    if (queryPart) {
      return pathname === pathPart;
    }
    return pathname === pathPart || pathname.startsWith(pathPart + "/");
  };

  // User initials avatar
  const initials = useMemo(() => {
    if (user.name) {
      const parts = user.name.trim().split(" ");
      if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
      return parts[0].slice(0, 2).toUpperCase();
    }
    return (user.email || "US").slice(0, 2).toUpperCase();
  }, [user]);

  return (
    <div style={{ display: "flex", height: "100vh", width: "100vw", overflow: "hidden", background: "#f8fafc", fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" }}>
      {/* ================= SAP PINNED ENTERPRISE SIDEBAR ================= */}
      <aside
        style={{
          width: isCollapsed ? 68 : 260,
          minWidth: isCollapsed ? 68 : 260,
          height: "100vh",
          display: "flex",
          flexDirection: "column",
          background: "#091722", // Deep SAP Fiori Midnight Horizon
          color: "#cbd5e1",
          borderRight: "1px solid #162a3b",
          transition: "width 0.22s cubic-bezier(0.4, 0, 0.2, 1), min-width 0.22s cubic-bezier(0.4, 0, 0.2, 1)",
          position: "relative",
          zIndex: 45,
          flexShrink: 0,
          userSelect: "none",
        }}
      >
        {/* Brand Shell Header */}
        <div
          style={{
            height: 52,
            padding: "0 14px",
            display: "flex",
            alignItems: "center",
            justifyContent: isCollapsed ? "center" : "space-between",
            borderBottom: "1px solid #162a3b",
            background: "#061019",
            flexShrink: 0,
          }}
        >
          {isCollapsed ? (
            <button
              onClick={toggleSidebar}
              title="Expand SAP Navigation"
              style={{
                background: "transparent",
                border: "none",
                color: "#38bdf8",
                cursor: "pointer",
                padding: 4,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 6,
                  background: "linear-gradient(135deg, #0284c7, #0369a1)",
                  color: "#ffffff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: 900,
                  fontSize: 14,
                  boxShadow: "0 2px 8px rgba(2,132,199,0.35)",
                }}
              >
                TMS
              </div>
            </button>
          ) : (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 6,
                    background: "linear-gradient(135deg, #0284c7, #0f766e)",
                    color: "#ffffff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: 900,
                    fontSize: 13,
                    letterSpacing: "0.04em",
                    boxShadow: "0 2px 8px rgba(2,132,199,0.3)",
                  }}
                >
                  VS
                </div>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ fontWeight: 800, color: "#ffffff", fontSize: 14, letterSpacing: "0.02em" }}>AI-TMS ERP</span>
                    <span
                      style={{
                        fontSize: 9,
                        fontWeight: 800,
                        padding: "1px 5px",
                        borderRadius: 3,
                        background: "#0369a1",
                        color: "#e0f2fe",
                        letterSpacing: "0.06em",
                      }}
                    >
                      S/4
                    </span>
                  </div>
                  <div style={{ fontSize: 10, color: "#64748b", fontWeight: 500 }}>Vijay Spheroidals Pvt Ltd</div>
                </div>
              </div>

              <button
                onClick={toggleSidebar}
                title="Collapse Sidebar"
                style={{
                  background: "#162a3b",
                  border: "1px solid #233b50",
                  color: "#94a3b8",
                  borderRadius: 5,
                  padding: "4px 6px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <IconMenu size={16} />
              </button>
            </>
          )}
        </div>

        {/* User Context & Role Pill */}
        {!isCollapsed && (
          <div
            style={{
              padding: "10px 14px 8px",
              borderBottom: "1px solid #162a3b",
              background: "#08141f",
              flexShrink: 0,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 800,
                  padding: "2px 8px",
                  borderRadius: 4,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                  background: badgeBg,
                  color: "#ffffff",
                  boxShadow: "0 2px 6px rgba(0,0,0,0.3)",
                }}
              >
                {roleBadge}
              </span>
              <span style={{ fontSize: 10, color: "#64748b", fontFamily: "monospace" }}>PLANT 1001</span>
            </div>

            {/* Quick module filter input */}
            <div style={{ position: "relative" }}>
              <input
                type="text"
                placeholder="Filter menu items..."
                value={sidebarFilter}
                onChange={(e) => setSidebarFilter(e.target.value)}
                style={{
                  width: "100%",
                  background: "#0e1f2d",
                  border: "1px solid #1e3549",
                  borderRadius: 4,
                  padding: "4px 8px 4px 24px",
                  fontSize: 11,
                  color: "#e2e8f0",
                  outline: "none",
                }}
              />
              <span style={{ position: "absolute", left: 7, top: 5, color: "#64748b" }}>
                <IconSearch size={12} />
              </span>
              {sidebarFilter && (
                <button
                  onClick={() => setSidebarFilter("")}
                  style={{
                    position: "absolute",
                    right: 6,
                    top: 4,
                    background: "none",
                    border: "none",
                    color: "#94a3b8",
                    cursor: "pointer",
                    fontSize: 12,
                  }}
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        )}

        {/* Main Nav Scroll Container (Independent Smooth Scroll) */}
        <nav
          style={{
            flex: 1,
            overflowY: "auto",
            overflowX: "hidden",
            padding: isCollapsed ? "10px 6px" : "10px 8px",
            scrollbarWidth: "thin",
            scrollbarColor: "#1e3549 transparent",
          }}
        >
          {displayedSections.map((section) => {
            const isSectionCollapsed = collapsedSections[section.id] && !sidebarFilter;

            return (
              <div key={section.id} style={{ marginBottom: isCollapsed ? 12 : 14 }}>
                {/* Section Header */}
                {!isCollapsed && (
                  <div
                    onClick={() => toggleSection(section.id)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "6px 8px 4px",
                      cursor: "pointer",
                      borderRadius: 4,
                      transition: "background 0.15s ease",
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = "#0e1f2d")}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <span
                        style={{
                          fontSize: 9,
                          fontWeight: 800,
                          padding: "1px 4px",
                          borderRadius: 3,
                          background: "#162a3b",
                          color: "#7dd3fc",
                          fontFamily: "monospace",
                        }}
                      >
                        {section.code}
                      </span>
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 700,
                          color: "#64748b",
                          textTransform: "uppercase",
                          letterSpacing: "0.05em",
                        }}
                      >
                        {section.title}
                      </span>
                    </div>
                    <span style={{ color: "#475569" }}>
                      {isSectionCollapsed ? <IconChevronRight size={12} /> : <IconChevronDown size={12} />}
                    </span>
                  </div>
                )}

                {/* Items in section */}
                {!isSectionCollapsed && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 2, marginTop: 2 }}>
                    {section.items.map((item) => {
                      const active = isItemActive(item.href);
                      const IconComp = ICON_MAP[item.iconName] || IconDashboard;

                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          title={isCollapsed ? item.label : undefined}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 10,
                            padding: isCollapsed ? "8px 0" : "7px 10px",
                            justifyContent: isCollapsed ? "center" : "flex-start",
                            borderRadius: 6,
                            fontSize: 12.5,
                            fontWeight: active ? 700 : 500,
                            color: active ? "#ffffff" : "#94a3b8",
                            background: active ? "rgba(2, 132, 199, 0.18)" : "transparent",
                            borderLeft: active ? "3px solid #38bdf8" : "3px solid transparent",
                            textDecoration: "none",
                            transition: "all 0.15s ease",
                            position: "relative",
                          }}
                          onMouseEnter={(e) => {
                            if (!active) {
                              e.currentTarget.style.background = "#0e1f2d";
                              e.currentTarget.style.color = "#f1f5f9";
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (!active) {
                              e.currentTarget.style.background = "transparent";
                              e.currentTarget.style.color = "#94a3b8";
                            }
                          }}
                        >
                          <span style={{ color: active ? "#38bdf8" : "#64748b", display: "flex", alignItems: "center" }}>
                            <IconComp size={17} />
                          </span>

                          {!isCollapsed && (
                            <span style={{ flex: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                              {item.label}
                            </span>
                          )}

                          {!isCollapsed && item.badge && (
                            <span
                              style={{
                                fontSize: 9,
                                fontWeight: 800,
                                padding: "1px 5px",
                                borderRadius: 3,
                                background: item.badgeBg || "#0284c7",
                                color: "#ffffff",
                                letterSpacing: "0.04em",
                              }}
                            >
                              {item.badge}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Pinned Sidebar Footer (User Account & Sign Out) */}
        <div
          style={{
            padding: isCollapsed ? "12px 6px" : "12px 14px",
            borderTop: "1px solid #162a3b",
            background: "#061019",
            flexShrink: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: isCollapsed ? "center" : "space-between",
            gap: 10,
          }}
        >
          {isCollapsed ? (
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                title={`Sign out (${user.email})`}
                style={{
                  background: "#162a3b",
                  border: "none",
                  color: "#ef4444",
                  borderRadius: 6,
                  width: 36,
                  height: 36,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
              >
                <IconSignOut size={16} />
              </button>
            </form>
          ) : (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0, flex: 1 }}>
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: "50%",
                    background: "linear-gradient(135deg, #0369a1, #0f766e)",
                    color: "#ffffff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: 800,
                    fontSize: 12,
                    flexShrink: 0,
                    border: "1px solid #38bdf8",
                  }}
                >
                  {initials}
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#ffffff", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {user.name || "Authenticated"}
                  </div>
                  <div style={{ fontSize: 10, color: "#64748b", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {user.email}
                  </div>
                </div>
              </div>

              <form action="/auth/signout" method="post">
                <button
                  type="submit"
                  title="Sign out of AI-TMS ERP"
                  style={{
                    background: "#162a3b",
                    border: "1px solid #233b50",
                    color: "#f87171",
                    borderRadius: 5,
                    padding: "5px 8px",
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                    fontSize: 11,
                    fontWeight: 600,
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "#7f1d1d")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "#162a3b")}
                >
                  <IconSignOut size={13} />
                </button>
              </form>
            </>
          )}
        </div>
      </aside>

      {/* ================= MAIN RIGHT AREA (HEADER + SCROLLABLE WORKSPACE) ================= */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0, height: "100vh", overflow: "hidden" }}>
        {/* SAP Fiori Top Shell Bar */}
        <header
          style={{
            height: 52,
            background: "#ffffff",
            borderBottom: "1px solid #e2e8f0",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 20px",
            flexShrink: 0,
            zIndex: 35,
            boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
          }}
        >
          {/* Left: System Badge & Breadcrumbs */}
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button
              onClick={toggleSidebar}
              title="Toggle Sidebar Menu"
              style={{
                background: "#f1f5f9",
                border: "1px solid #cbd5e1",
                borderRadius: 5,
                padding: "5px 7px",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                color: "#334155",
              }}
            >
              <IconMenu size={16} />
            </button>

            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 800,
                  padding: "3px 8px",
                  borderRadius: 4,
                  background: "#e0f2fe",
                  color: "#0369a1",
                  border: "1px solid #bae6fd",
                  letterSpacing: "0.04em",
                }}
              >
                SAP S/4 TMS
              </span>
              <span style={{ fontSize: 13, fontWeight: 700, color: "#0f172a" }}>
                {navHeading}
              </span>
            </div>
          </div>

          {/* Center: Global Quick Search / T-Code Launcher */}
          <div style={{ flex: 1, maxWidth: 440, margin: "0 20px" }}>
            <button
              onClick={() => setShowCommandPalette(true)}
              style={{
                width: "100%",
                background: "#f8fafc",
                border: "1px solid #cbd5e1",
                borderRadius: 6,
                padding: "6px 12px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontSize: 12,
                color: "#64748b",
                cursor: "pointer",
                boxShadow: "inset 0 1px 2px rgba(0,0,0,0.03)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <IconSearch size={14} />
                <span>Search Tool ID, PR #, PO #, Vendors, Modules...</span>
              </div>
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  background: "#e2e8f0",
                  padding: "2px 6px",
                  borderRadius: 4,
                  color: "#475569",
                  fontFamily: "monospace",
                }}
              >
                Ctrl+K
              </span>
            </button>
          </div>

          {/* Right: Quick Launchers & User Profile */}
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {/* Quick Action Buttons */}
            <Link
              href="/dashboard/inbox"
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: "#1e4e5c",
                background: "#e8f2f5",
                border: "1px solid #c0d8de",
                borderRadius: 5,
                padding: "5px 10px",
                textDecoration: "none",
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
              }}
            >
              <span>⚡ Issue Tool</span>
            </Link>

            <Link
              href="/dashboard/p2p"
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: "#0f766e",
                background: "#ccfbf1",
                border: "1px solid #99f6e4",
                borderRadius: 5,
                padding: "5px 10px",
                textDecoration: "none",
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
              }}
            >
              <span>🛒 Raise PR</span>
            </Link>

            {/* Notification Bell */}
            <Link
              href="/dashboard/notifications"
              title="Notifications Center"
              style={{
                width: 32,
                height: 32,
                borderRadius: 6,
                background: "#f1f5f9",
                border: "1px solid #cbd5e1",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#475569",
                position: "relative",
                textDecoration: "none",
              }}
            >
              <IconBell size={16} />
              <span
                style={{
                  position: "absolute",
                  top: 5,
                  right: 5,
                  width: 7,
                  height: 7,
                  borderRadius: "50%",
                  background: "#ef4444",
                  boxShadow: "0 0 0 2px #ffffff",
                }}
              />
            </Link>

            {/* User Avatar & Dropdown Trigger */}
            <div style={{ position: "relative" }}>
              <button
                onClick={() => setProfileDropdownOpen((prev) => !prev)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  background: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  borderRadius: 6,
                  padding: "4px 8px 4px 6px",
                  cursor: "pointer",
                }}
              >
                <div
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: "50%",
                    background: "#0284c7",
                    color: "#ffffff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: 800,
                    fontSize: 11,
                  }}
                >
                  {initials}
                </div>
                <div style={{ textAlign: "left", display: "flex", flexDirection: "column" }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: "#0f172a", lineHeight: 1.2 }}>
                    {user.name || "Operator"}
                  </span>
                  <span style={{ fontSize: 9, color: "#64748b" }}>{roleBadge}</span>
                </div>
                <IconChevronDown size={12} />
              </button>

              {/* Profile Dropdown Popover */}
              {profileDropdownOpen && (
                <div
                  style={{
                    position: "absolute",
                    right: 0,
                    top: "100%",
                    marginTop: 6,
                    width: 240,
                    background: "#ffffff",
                    border: "1px solid #cbd5e1",
                    borderRadius: 8,
                    boxShadow: "0 10px 25px rgba(0,0,0,0.15)",
                    zIndex: 100,
                    overflow: "hidden",
                  }}
                >
                  <div style={{ padding: "12px 14px", background: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
                    <div style={{ fontWeight: 800, fontSize: 13, color: "#0f172a" }}>{user.name || "User"}</div>
                    <div style={{ fontSize: 11, color: "#64748b", wordBreak: "break-all" }}>{user.email}</div>
                    <div style={{ marginTop: 6, display: "flex", gap: 6 }}>
                      <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 6px", borderRadius: 4, background: badgeBg, color: "#ffffff" }}>
                        {roleBadge}
                      </span>
                      <span style={{ fontSize: 10, fontWeight: 600, padding: "2px 6px", borderRadius: 4, background: "#e2e8f0", color: "#334155" }}>
                        Plant 1001
                      </span>
                    </div>
                  </div>

                  <div style={{ padding: "6px 0" }}>
                    <Link
                      href="/dashboard/p2p"
                      onClick={() => setProfileDropdownOpen(false)}
                      style={{
                        display: "block",
                        padding: "8px 14px",
                        fontSize: 12,
                        color: "#334155",
                        textDecoration: "none",
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = "#f1f5f9")}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                    >
                      🛒 My P2P Requisitions
                    </Link>
                    <Link
                      href="/dashboard/notifications"
                      onClick={() => setProfileDropdownOpen(false)}
                      style={{
                        display: "block",
                        padding: "8px 14px",
                        fontSize: 12,
                        color: "#334155",
                        textDecoration: "none",
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = "#f1f5f9")}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                    >
                      🔔 Notification Settings
                    </Link>
                  </div>

                  <div style={{ padding: 8, borderTop: "1px solid #e2e8f0" }}>
                    <form action="/auth/signout" method="post">
                      <button
                        type="submit"
                        style={{
                          width: "100%",
                          background: "#fee2e2",
                          border: "1px solid #fecaca",
                          color: "#b91c1c",
                          borderRadius: 6,
                          padding: "6px 10px",
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 6,
                        }}
                      >
                        <IconSignOut size={14} />
                        <span>Sign Out of AI-TMS</span>
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* ================= SCROLLABLE ENTERPRISE WORKSPACE ================= */}
        <main
          style={{
            flex: 1,
            overflowY: "auto",
            overflowX: "hidden",
            padding: "20px 24px",
            background: "#f1f5f9",
          }}
        >
          {children}
        </main>
      </div>

      {/* ================= SAP GLOBAL T-CODE / QUICK FINDER MODAL ================= */}
      {showCommandPalette && (
        <div
          onClick={() => setShowCommandPalette(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.65)",
            backdropFilter: "blur(2px)",
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "center",
            paddingTop: "12vh",
            zIndex: 1000,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 580,
              maxWidth: "94%",
              background: "#ffffff",
              borderRadius: 10,
              boxShadow: "0 20px 40px rgba(0,0,0,0.3)",
              overflow: "hidden",
              border: "1px solid #cbd5e1",
            }}
          >
            {/* Modal Input */}
            <div style={{ display: "flex", alignItems: "center", padding: "12px 16px", borderBottom: "1px solid #e2e8f0", gap: 10 }}>
              <span style={{ color: "#0284c7" }}>
                <IconSearch size={18} />
              </span>
              <input
                autoFocus
                placeholder="Type SAP transaction, Tool ID, or feature name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  flex: 1,
                  border: "none",
                  outline: "none",
                  fontSize: 14,
                  fontWeight: 600,
                  color: "#0f172a",
                }}
              />
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  background: "#f1f5f9",
                  padding: "2px 6px",
                  borderRadius: 4,
                  color: "#64748b",
                }}
              >
                ESC to close
              </span>
            </div>

            {/* Modal Results */}
            <div style={{ maxHeight: 340, overflowY: "auto", padding: "8px 0" }}>
              {searchQuery.trim() ? (
                commandPaletteResults.length > 0 ? (
                  commandPaletteResults.map((item, idx) => {
                    const IconComp = ICON_MAP[item.iconName] || IconDashboard;
                    return (
                      <button
                        key={idx}
                        onClick={() => {
                          setShowCommandPalette(false);
                          router.push(item.href);
                        }}
                        style={{
                          width: "100%",
                          textAlign: "left",
                          padding: "10px 16px",
                          background: "transparent",
                          border: "none",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          transition: "background 0.1s ease",
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = "#f0f9ff")}
                        onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <span style={{ color: "#0284c7" }}>
                            <IconComp size={16} />
                          </span>
                          <span style={{ fontSize: 13, fontWeight: 700, color: "#0f172a" }}>{item.label}</span>
                        </div>
                        <span style={{ fontSize: 11, color: "#64748b", background: "#f1f5f9", padding: "2px 6px", borderRadius: 4 }}>
                          {item.section}
                        </span>
                      </button>
                    );
                  })
                ) : (
                  <div style={{ padding: "24px 16px", textAlign: "center", color: "#64748b", fontSize: 13 }}>
                    No modules or tools matched <strong>"{searchQuery}"</strong>.
                  </div>
                )
              ) : (
                <div style={{ padding: "10px 16px" }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", marginBottom: 6 }}>
                    Quick Actions
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                    <button
                      onClick={() => {
                        setShowCommandPalette(false);
                        router.push("/dashboard/p2p");
                      }}
                      style={{
                        padding: "8px 12px",
                        background: "#f0fdf4",
                        border: "1px solid #bbf7d0",
                        borderRadius: 6,
                        textAlign: "left",
                        cursor: "pointer",
                      }}
                    >
                      <div style={{ fontSize: 12, fontWeight: 700, color: "#166534" }}>🛒 Procure-to-Pay (P2P)</div>
                      <div style={{ fontSize: 10, color: "#15803d" }}>Raise PR, POs, Approvals</div>
                    </button>
                    <button
                      onClick={() => {
                        setShowCommandPalette(false);
                        router.push("/dashboard/inbox");
                      }}
                      style={{
                        padding: "8px 12px",
                        background: "#eff6ff",
                        border: "1px solid #bfdbfe",
                        borderRadius: 6,
                        textAlign: "left",
                        cursor: "pointer",
                      }}
                    >
                      <div style={{ fontSize: 12, fontWeight: 700, color: "#1e40af" }}>⚡ Tool Issue & Return</div>
                      <div style={{ fontSize: 10, color: "#2563eb" }}>Shop floor tool movement</div>
                    </button>
                    <button
                      onClick={() => {
                        setShowCommandPalette(false);
                        router.push("/dashboard/inventory");
                      }}
                      style={{
                        padding: "8px 12px",
                        background: "#f8fafc",
                        border: "1px solid #cbd5e1",
                        borderRadius: 6,
                        textAlign: "left",
                        cursor: "pointer",
                      }}
                    >
                      <div style={{ fontSize: 12, fontWeight: 700, color: "#334155" }}>📦 Inventory Stock</div>
                      <div style={{ fontSize: 10, color: "#64748b" }}>Live crib stock levels</div>
                    </button>
                    <button
                      onClick={() => {
                        setShowCommandPalette(false);
                        router.push("/dashboard/tool-desk");
                      }}
                      style={{
                        padding: "8px 12px",
                        background: "#fdf4ff",
                        border: "1px solid #f0abfc",
                        borderRadius: 6,
                        textAlign: "left",
                        cursor: "pointer",
                      }}
                    >
                      <div style={{ fontSize: 12, fontWeight: 700, color: "#86198f" }}>🔍 Tool Desk Finder</div>
                      <div style={{ fontSize: 10, color: "#a21caf" }}>Bin & location lookup</div>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
