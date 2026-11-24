import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { query } from "@/lib/db";

async function requireAdmin() {
  const user = await getCurrentUser();
  const role = (user?.role || "").toLowerCase();
  if (!user || (role !== "admin" && role !== "super_admin" && role !== "engineer" && role !== "tool_engineer")) return null;
  return user;
}

// 1. ADD SCRAP ENTRY
export async function POST(req: Request) {
  try {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized: Admin access required." }, { status: 403 });
    }

    const body = await req.json();
    const tool_id = String(body.tool_id || "").trim();
    const event_date = body.event_date ? String(body.event_date).slice(0, 10) : new Date().toISOString().slice(0, 10);
    const qty = Math.max(1, Number(body.qty) || 1);
    const status = String(body.status || "Scrapped").trim();
    const condition_vendor = String(body.condition_vendor || "Scrap Store").trim();
    const dc_no = String(body.dc_no || "").trim();
    const person = String(body.person || admin.name || "Admin").trim();
    const remarks = String(body.remarks || "").trim();

    if (!tool_id) {
      return NextResponse.json({ error: "Tool ID is required." }, { status: 400 });
    }

    const rows = await query(`
      INSERT INTO scrap_history_log (tool_id, event_date, qty, status, condition_vendor, dc_no, person, remarks)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING id, tool_id, event_date, qty, status, condition_vendor, dc_no, person, remarks
    `, [tool_id, event_date, qty, status, condition_vendor, dc_no, person, remarks]);

    return NextResponse.json({ ok: true, entry: rows[0], message: "Scrap entry added." });
  } catch (err: any) {
    console.error("Add scrap error:", err);
    return NextResponse.json({ error: err.message || "Failed to add scrap entry." }, { status: 500 });
  }
}

// 2. DELETE SCRAP ENTRY
export async function DELETE(req: Request) {
  try {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized: Admin access required." }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Entry ID is required." }, { status: 400 });
    }

    await query("DELETE FROM scrap_history_log WHERE id = $1", [id]);
    return NextResponse.json({ ok: true, message: "Scrap entry deleted." });
  } catch (err: any) {
    console.error("Delete scrap error:", err);
    return NextResponse.json({ error: err.message || "Failed to delete scrap entry." }, { status: 500 });
  }
}
