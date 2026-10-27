import { NextResponse } from "next/server";
import { query } from "@/lib/db";

const ALLOWED_TABLES = new Set([
  "tool_master",
  "tool_inventory",
  "tool_ledger",
  "broken_tools_log",
  "regrind_dispatch_log",
  "scrap_history_log",
  "app_users",
]);

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { table, select = "*", filters = [], order, limit, offset } = body;

    if (!ALLOWED_TABLES.has(table)) {
      return NextResponse.json({ error: "Invalid table name", data: null }, { status: 400 });
    }

    // Sanitize select columns (alphanumeric, underscores, commas)
    const selectCols = select === "*"
      ? "*"
      : select.split(",")
          .map((c: string) => c.trim())
          .filter((c: string) => /^[a-zA-Z0-9_]+$/.test(c))
          .join(", ") || "*";

    let sql = `SELECT ${selectCols} FROM ${table}`;
    const params: any[] = [];
    const whereParts: string[] = [];

    if (Array.isArray(filters)) {
      for (const f of filters) {
        if (f.col === "__raw__") {
          whereParts.push(f.val);
          continue;
        }
        const col = String(f.col || "").trim();
        if (!/^[a-zA-Z0-9_]+$/.test(col)) continue;

        const op = String(f.op || "=").toUpperCase();
        if (["=", "!=", ">", "<", ">=", "<=", "LIKE", "ILIKE"].includes(op)) {
          params.push(f.val);
          whereParts.push(`${col} ${op} $${params.length}`);
        } else if (op === "IN" && Array.isArray(f.val)) {
          if (f.val.length === 0) {
            whereParts.push("1=0");
          } else {
            const placeholders = f.val.map((v: any) => {
              params.push(v);
              return `$${params.length}`;
            }).join(", ");
            whereParts.push(`${col} IN (${placeholders})`);
          }
        }
      }
    }

    if (whereParts.length > 0) {
      sql += " WHERE " + whereParts.join(" AND ");
    }

    if (order && typeof order === "string") {
      const [orderCol, dir] = order.trim().split(/\s+/);
      if (/^[a-zA-Z0-9_]+$/.test(orderCol)) {
        const direction = dir?.toUpperCase() === "DESC" ? "DESC" : "ASC";
        sql += ` ORDER BY ${orderCol} ${direction}`;
      }
    }

    if (typeof limit === "number" && limit > 0) {
      params.push(Math.min(limit, 5000));
      sql += ` LIMIT $${params.length}`;
    }

    if (typeof offset === "number" && offset > 0) {
      params.push(offset);
      sql += ` OFFSET $${params.length}`;
    }

    const data = await query(sql, params);
    return NextResponse.json({ data, error: null });
  } catch (err: any) {
    console.error("Query API error:", err);
    return NextResponse.json({ data: null, error: err.message }, { status: 500 });
  }
}
