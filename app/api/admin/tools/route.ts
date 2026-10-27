import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";

// Helper: Ensure caller is an active admin
async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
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
    const unit_price = body.unit_price !== undefined && body.unit_price !== null && body.unit_price !== ""
      ? Number(body.unit_price)
      : null;
    const avail = Math.max(0, Number(body.avail) || 0);
    const life = body.life ? Number(body.life) : null;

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
      INSERT INTO tool_master (tool_id, name, type, storage_location, vendor, unit_price, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
    `, [tool_id, name, type, loc, vendor, unit_price]);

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
    if (!tool_id) {
      return NextResponse.json({ error: "Tool ID is required." }, { status: 400 });
    }

    const name = String(body.name || "").trim();
    const type = String(body.type || "").trim();
    const loc = String(body.loc || "").trim();
    const vendor = body.vendor !== undefined ? String(body.vendor).trim() : undefined;
    const unit_price = body.unit_price !== undefined 
      ? (body.unit_price !== null && body.unit_price !== "" ? Number(body.unit_price) : null) 
      : undefined;
    const avail = body.avail !== undefined ? Math.max(0, Number(body.avail)) : null;
    const inuse = body.inuse !== undefined ? Math.max(0, Number(body.inuse)) : null;
    const wregr = body.wregr !== undefined ? Math.max(0, Number(body.wregr)) : null;
    const life = body.life !== undefined ? (body.life ? Number(body.life) : null) : undefined;
    const status = body.status ? String(body.status).trim() : null;

    await query("BEGIN");

    // Update master
    await query(`
      UPDATE tool_master
      SET
        name = COALESCE(NULLIF($2, ''), name),
        type = COALESCE(NULLIF($3, ''), type),
        storage_location = COALESCE(NULLIF($4, ''), storage_location),
        vendor = CASE WHEN $5::boolean THEN $6 ELSE vendor END,
        unit_price = CASE WHEN $7::boolean THEN $8::numeric ELSE unit_price END,
        updated_at = NOW()
      WHERE tool_id = $1
    `, [
      tool_id, name, type, loc,
      vendor !== undefined, vendor ?? '',
      unit_price !== undefined, unit_price ?? null
    ]);

    // Update inventory
    const currentInv = await queryOne<{
      avail: number; inuse: number; wregr: number; atregr: number; wscrap: number; scrap: number;
    }>("SELECT avail, inuse, wregr, atregr, wscrap, scrap FROM tool_inventory WHERE tool_id = $1", [tool_id]);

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
      tool_id, name, type, loc,
      newAvail, newInuse, newWregr, newOwned, newStatus,
      life !== undefined, life ?? null
    ]);

    await query("COMMIT");

    return NextResponse.json({ ok: true, message: `Tool ${tool_id} updated successfully.` });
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
