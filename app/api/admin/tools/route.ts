import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";

// Helper: Ensure caller is an active admin or tool engineer
async function requireAdmin() {
  const user = await getCurrentUser();
  const role = (user?.role || "").toLowerCase();
  if (!user || (role !== "admin" && role !== "super_admin" && role !== "engineer" && role !== "tool_engineer")) {
    return null;
  }
  return user;
}

// 1. ADD NEW TOOL
export async function POST(req: Request) {
  try {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized: Admin access required." }, { status: 403 });
    }

    const body = await req.json();
    const tool_id = String(body.tool_id || "").trim();
    const name = String(body.name || "").trim() || tool_id;
    const type = String(body.type || "Solid Carbide").trim();
    const loc = String(body.loc || "VSPL store").trim();
    const vendor = String(body.vendor || "").trim();
    const brand = String(body.brand || "").trim();
    const supplier_code = String(body.supplier_code || "").trim();
    const unit_price = body.unit_price !== undefined && body.unit_price !== null && body.unit_price !== ""
      ? Number(body.unit_price)
      : null;
    const po_price = body.po_price !== undefined && body.po_price !== null && body.po_price !== ""
      ? Number(body.po_price)
      : null;
    const category = String(body.category || "B").trim().toUpperCase();
    const validCategory = ["A", "B", "C"].includes(category) ? category : "B";
    const expected_life = body.expected_life !== undefined && body.expected_life !== null && body.expected_life !== ""
      ? Number(body.expected_life)
      : null;
    const life_uom = String(body.life_uom || "Meters").trim();
    const current_life = body.current_life !== undefined && body.current_life !== null && body.current_life !== ""
      ? Number(body.current_life)
      : (body.life ? Number(body.life) : 0);
    const max_regrind = body.max_regrind !== undefined && body.max_regrind !== null && body.max_regrind !== ""
      ? Math.max(0, parseInt(body.max_regrind, 10))
      : 0;
    const regrind_count = body.regrind_count !== undefined && body.regrind_count !== null && body.regrind_count !== ""
      ? Math.max(0, parseInt(body.regrind_count, 10))
      : 0;
    const avail = Math.max(0, Number(body.avail) || 0);
    const life = current_life > 0 ? current_life : (body.life ? Number(body.life) : null);

    if (!tool_id) {
      return NextResponse.json({ error: "Tool ID is required." }, { status: 400 });
    }

    // Check if tool already exists
    const existing = await queryOne("SELECT tool_id FROM tool_master WHERE UPPER(tool_id) = UPPER($1)", [tool_id]);
    if (existing) {
      return NextResponse.json({ error: `Tool "${tool_id}" already exists.` }, { status: 409 });
    }

    // Insert into tool_master and tool_inventory
    await query("BEGIN");
    await query(`
      INSERT INTO tool_master (
        tool_id, name, type, storage_location, vendor, brand, supplier_code,
        unit_price, po_price, expected_life, life_uom, current_life, max_regrind, category, regrind_count,
        created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NOW(), NOW())
    `, [
      tool_id, name, type, loc, vendor, brand, supplier_code,
      unit_price, po_price, expected_life, life_uom, current_life, max_regrind, validCategory, regrind_count
    ]);

    await query(`
      INSERT INTO tool_inventory (
        tool_id, name, type, loc, status,
        avail, inuse, wregr, atregr, wscrap, scrap, owned, life, updated_at
      )
      VALUES ($1, $2, $3, $4, 'Available', $5, 0, 0, 0, 0, 0, $5, $6, NOW())
    `, [tool_id, name, type, loc, avail, life]);

    // Record creation in ledger
    await query(`
      INSERT INTO tool_ledger (ts, tool_id, txn_type, qty, tofrom, person, remarks, issued_by)
      VALUES (NOW(), $1, 'INWARD', $2, 'Admin Direct Entry', $3, 'Added via Admin Console', $3)
    `, [tool_id, avail, admin.email]);

    await query("COMMIT");

    return NextResponse.json({ ok: true, message: `Tool ${tool_id} created successfully.` });
  } catch (err: any) {
    await query("ROLLBACK").catch(() => {});
    console.error("Add tool error:", err);
    return NextResponse.json({ error: err.message || "Failed to create tool." }, { status: 500 });
  }
}

// 2. EDIT / CHANGE TOOL
export async function PATCH(req: Request) {
  try {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized: Admin access required." }, { status: 403 });
    }

    const body = await req.json();
    const tool_id = String(body.tool_id || "").trim();
    const new_tool_id = body.new_tool_id ? String(body.new_tool_id).trim() : tool_id;
    if (!tool_id) {
      return NextResponse.json({ error: "Tool ID is required." }, { status: 400 });
    }
    if (!new_tool_id) {
      return NextResponse.json({ error: "New Tool ID cannot be empty." }, { status: 400 });
    }

    const isRenaming = new_tool_id.toUpperCase() !== tool_id.toUpperCase();

    if (isRenaming) {
      const conflict = await queryOne("SELECT tool_id FROM tool_master WHERE UPPER(tool_id) = UPPER($1)", [new_tool_id]);
      if (conflict) {
        return NextResponse.json({ error: `Cannot rename: Tool ID "${new_tool_id}" already exists.` }, { status: 409 });
      }
    }

    const name = String(body.name || "").trim();
    const type = String(body.type || "").trim();
    const loc = String(body.loc || "").trim();
    const vendor = body.vendor !== undefined ? String(body.vendor).trim() : undefined;
    const brand = body.brand !== undefined ? String(body.brand).trim() : undefined;
    const supplier_code = body.supplier_code !== undefined ? String(body.supplier_code).trim() : undefined;
    const unit_price = body.unit_price !== undefined 
      ? (body.unit_price !== null && body.unit_price !== "" ? Number(body.unit_price) : null) 
      : undefined;
    const po_price = body.po_price !== undefined
      ? (body.po_price !== null && body.po_price !== "" ? Number(body.po_price) : null)
      : undefined;
    const expected_life = body.expected_life !== undefined
      ? (body.expected_life !== null && body.expected_life !== "" ? Number(body.expected_life) : null)
      : undefined;
    const life_uom = body.life_uom !== undefined ? String(body.life_uom).trim() : undefined;
    const current_life = body.current_life !== undefined
      ? (body.current_life !== null && body.current_life !== "" ? Number(body.current_life) : 0)
      : undefined;
    const max_regrind = body.max_regrind !== undefined
      ? (body.max_regrind !== null && body.max_regrind !== "" ? Math.max(0, parseInt(body.max_regrind, 10)) : 0)
      : undefined;
    const category = body.category !== undefined
      ? (["A", "B", "C"].includes(String(body.category).trim().toUpperCase()) ? String(body.category).trim().toUpperCase() : "B")
      : undefined;
    const regrind_count = body.regrind_count !== undefined
      ? (body.regrind_count !== null && body.regrind_count !== "" ? Math.max(0, parseInt(body.regrind_count, 10)) : 0)
      : undefined;
    const avail = body.avail !== undefined ? Math.max(0, Number(body.avail)) : null;
    const inuse = body.inuse !== undefined ? Math.max(0, Number(body.inuse)) : null;
    const wregr = body.wregr !== undefined ? Math.max(0, Number(body.wregr)) : null;
    const life = body.life !== undefined
      ? (body.life ? Number(body.life) : null)
      : (current_life !== undefined ? current_life : undefined);
    const status = body.status ? String(body.status).trim() : null;

    await query("BEGIN");

    // Update master (cascades to tool_inventory and tool_ledger automatically)
    await query(`
      UPDATE tool_master
      SET
        tool_id = $2,
        name = COALESCE(NULLIF($3, ''), name),
        type = COALESCE(NULLIF($4, ''), type),
        storage_location = COALESCE(NULLIF($5, ''), storage_location),
        vendor = CASE WHEN $6::boolean THEN $7 ELSE vendor END,
        brand = CASE WHEN $8::boolean THEN $9 ELSE brand END,
        supplier_code = CASE WHEN $10::boolean THEN $11 ELSE supplier_code END,
        unit_price = CASE WHEN $12::boolean THEN $13::numeric ELSE unit_price END,
        po_price = CASE WHEN $26::boolean THEN $27::numeric ELSE po_price END,
        expected_life = CASE WHEN $14::boolean THEN $15::numeric ELSE expected_life END,
        life_uom = CASE WHEN $16::boolean THEN $17 ELSE life_uom END,
        current_life = CASE WHEN $18::boolean THEN $19::numeric ELSE current_life END,
        max_regrind = CASE WHEN $20::boolean THEN $21::integer ELSE max_regrind END,
        category = CASE WHEN $22::boolean THEN $23 ELSE category END,
        regrind_count = CASE WHEN $24::boolean THEN $25::integer ELSE regrind_count END,
        updated_at = NOW()
      WHERE tool_id = $1
    `, [
      tool_id, new_tool_id, name, type, loc,
      vendor !== undefined, vendor ?? '',
      brand !== undefined, brand ?? '',
      supplier_code !== undefined, supplier_code ?? '',
      unit_price !== undefined, unit_price ?? null,
      expected_life !== undefined, expected_life ?? null,
      life_uom !== undefined, life_uom ?? 'Meters',
      current_life !== undefined, current_life ?? 0,
      max_regrind !== undefined, max_regrind ?? 0,
      category !== undefined, category ?? 'B',
      regrind_count !== undefined, regrind_count ?? 0,
      po_price !== undefined, po_price ?? null
    ]);

    // If renamed, also update audit logs where FK isn't strict
    if (isRenaming) {
      await query("UPDATE regrind_dispatch_log SET tool_id = $1 WHERE tool_id = $2", [new_tool_id, tool_id]);
      await query("UPDATE scrap_history_log SET tool_id = $1 WHERE tool_id = $2", [new_tool_id, tool_id]);
    }

    // Update inventory (now keyed by new_tool_id thanks to cascade)
    const currentInv = await queryOne<{
      avail: number; inuse: number; wregr: number; atregr: number; wscrap: number; scrap: number;
    }>("SELECT avail, inuse, wregr, atregr, wscrap, scrap FROM tool_inventory WHERE tool_id = $1", [new_tool_id]);

    if (!currentInv) {
      await query("ROLLBACK");
      return NextResponse.json({ error: "Tool inventory record not found." }, { status: 404 });
    }

    const newAvail = avail !== null ? avail : currentInv.avail;
    const newInuse = inuse !== null ? inuse : currentInv.inuse;
    const newWregr = wregr !== null ? wregr : currentInv.wregr;
    const newOwned = newAvail + newInuse + newWregr + currentInv.atregr + currentInv.wscrap;
    const newStatus = status || (newAvail > 0 ? "Available" : newInuse > 0 ? "In Use" : newWregr > 0 ? "Waiting Regrind" : "Available");

    await query(`
      UPDATE tool_inventory
      SET
        name = COALESCE(NULLIF($2, ''), name),
        type = COALESCE(NULLIF($3, ''), type),
        loc = COALESCE(NULLIF($4, ''), loc),
        avail = $5,
        inuse = $6,
        wregr = $7,
        owned = $8,
        status = $9,
        life = CASE WHEN $10::boolean THEN $11 ELSE life END,
        updated_at = NOW()
      WHERE tool_id = $1
    `, [
      new_tool_id, name, type, loc,
      newAvail, newInuse, newWregr, newOwned, newStatus,
      life !== undefined, life ?? null
    ]);

    await query("COMMIT");

    return NextResponse.json({
      ok: true,
      tool_id: new_tool_id,
      old_tool_id: tool_id,
      message: isRenaming
        ? `Tool ID renamed from "${tool_id}" to "${new_tool_id}" and updated successfully.`
        : `Tool ${tool_id} updated successfully.`
    });
  } catch (err: any) {
    await query("ROLLBACK").catch(() => {});
    console.error("Edit tool error:", err);
    return NextResponse.json({ error: err.message || "Failed to update tool." }, { status: 500 });
  }
}

// 3. DELETE TOOL
export async function DELETE(req: Request) {
  try {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized: Admin access required." }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const tool_id = String(searchParams.get("tool_id") || "").trim();

    if (!tool_id) {
      return NextResponse.json({ error: "Tool ID is required." }, { status: 400 });
    }

    await query("BEGIN");

    // Clear dependent audit & ledger rows first to satisfy FK constraints
    await query("DELETE FROM tool_ledger WHERE tool_id = $1", [tool_id]);
    await query("DELETE FROM broken_tools_log WHERE tool_id = $1", [tool_id]);
    await query("DELETE FROM regrind_dispatch_log WHERE tool_id = $1", [tool_id]);
    await query("DELETE FROM scrap_history_log WHERE tool_id = $1", [tool_id]);

    // Delete inventory and master
    await query("DELETE FROM tool_inventory WHERE tool_id = $1", [tool_id]);
    const res = await query("DELETE FROM tool_master WHERE tool_id = $1 RETURNING tool_id", [tool_id]);

    await query("COMMIT");

    if (res.length === 0) {
      return NextResponse.json({ error: `Tool ${tool_id} not found.` }, { status: 404 });
    }

    return NextResponse.json({ ok: true, message: `Tool ${tool_id} permanently deleted.` });
  } catch (err: any) {
    await query("ROLLBACK").catch(() => {});
    console.error("Delete tool error:", err);
    return NextResponse.json({ error: err.message || "Failed to delete tool." }, { status: 500 });
  }
}
