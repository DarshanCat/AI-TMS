export const dynamic = "force-dynamic";

import { query } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import MasterClient from "./MasterClient";

export interface MasterToolRow {
  tool_id: string;
  name: string;
  type: string;
  storage_location: string;
  vendor: string;
  brand: string;
  supplier_code: string;
  unit_price: number | null;
  po_price: number | null;
  expected_life: number | null;
  base_expected_life?: number | null;
  life_uom: string;
  current_life: number | null;
  max_regrind: number;
  category: string;
  regrind_count: number;
  status: string;
  avail: number;
  inuse: number;
  owned: number;
  life: number | null;
}

export interface RegrindRow {
  id: number;
  tool_id: string;
  event_date: string | null;
  qty: number | null;
  vendor: string | null;
  dc_no: string | null;
  sent_by: string | null;
  remarks: string | null;
}

export interface ScrapRow {
  id: number;
  tool_id: string;
  event_date: string | null;
  qty: number | null;
  status: string | null;
  condition_vendor: string | null;
  dc_no: string | null;
  person: string | null;
  remarks: string | null;
}

export default async function MasterPage() {
  const user = await getCurrentUser();
  const rawRole = (user?.role || "").toLowerCase();
  const isAdmin = rawRole === "admin" || rawRole === "super_admin" || rawRole === "engineer" || rawRole === "tool_engineer";

  // 1. Fetch active master tools (permanent storage location, supplier & life ratings)
  const masterTools = await query<MasterToolRow>(`
    SELECT
      m.tool_id,
      m.name,
      m.type,
      m.storage_location,
      COALESCE(m.vendor, '') AS vendor,
      COALESCE(m.brand, '') AS brand,
      COALESCE(m.supplier_code, '') AS supplier_code,
      m.unit_price,
      m.po_price,
      m.expected_life,
      COALESCE(m.base_expected_life, m.expected_life, 60) AS base_expected_life,
      COALESCE(m.life_uom, 'Meters') AS life_uom,
      COALESCE(m.current_life, 0) AS current_life,
      COALESCE(m.max_regrind, 0) AS max_regrind,
      COALESCE(m.category, 'B') AS category,
      COALESCE(m.regrind_count, 0) AS regrind_count,
      COALESCE(i.status, 'Available') AS status,
      COALESCE(i.avail, 0) AS avail,
      COALESCE(i.inuse, 0) AS inuse,
      COALESCE(i.owned, 0) AS owned,
      i.life
    FROM tool_master m
    LEFT JOIN tool_inventory i ON m.tool_id = i.tool_id
    WHERE i.tool_id IS NOT NULL
    ORDER BY m.tool_id ASC
  `);

  // 1b. Fetch distinct vendors and brands for suggestions
  const vendorRows = await query<{ vendor: string }>(`
    SELECT DISTINCT vendor
    FROM tool_master
    WHERE vendor IS NOT NULL AND vendor <> ''
    ORDER BY vendor ASC
  `);
  const vendorList = vendorRows.map((r) => r.vendor);

  const brandRows = await query<{ brand: string }>(`
    SELECT DISTINCT brand
    FROM tool_master
    WHERE brand IS NOT NULL AND brand <> ''
    ORDER BY brand ASC
  `);
  const brandList = brandRows.map((r) => r.brand);

  // 2. Fetch Sent to Regrinding log
  const regrindLogs = await query<RegrindRow>(`
    SELECT id, tool_id, event_date, qty, vendor, dc_no, sent_by, remarks
    FROM regrind_dispatch_log
    ORDER BY event_date DESC, id DESC
  `);

  // 3. Fetch Scrap History log
  const scrapLogs = await query<ScrapRow>(`
    SELECT id, tool_id, event_date, qty, status, condition_vendor, dc_no, person, remarks
    FROM scrap_history_log
    ORDER BY event_date DESC, id DESC
  `);

  return (
    <MasterClient
      initialTools={masterTools}
      initialRegrind={regrindLogs}
      initialScrap={scrapLogs}
      vendorSuggestions={vendorList}
      brandSuggestions={brandList}
      isAdmin={isAdmin}
    />
  );
}
