/**
 * Supabase server-side compatibility layer backed directly by Cloud SQL PostgreSQL.
 */
import { query } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

class ServerQueryBuilder<T = Record<string, any>> implements PromiseLike<{ data: T[] | any; error: any }> {
  private _table: string;
  private _select: string = "*";
  private _filters: { col: string; op: string; val: any }[] = [];
  private _order?: string;
  private _limit?: number;
  private _offset?: number;
  private _single: boolean = false;

  constructor(table: string) {
    this._table = table;
  }

  select(columns: string = "*") {
    this._select = columns;
    return this;
  }

  eq(col: string, val: any) {
    this._filters.push({ col, op: "=", val });
    return this;
  }

  neq(col: string, val: any) {
    this._filters.push({ col, op: "!=", val });
    return this;
  }

  gt(col: string, val: any) {
    this._filters.push({ col, op: ">", val });
    return this;
  }

  gte(col: string, val: any) {
    this._filters.push({ col, op: ">=", val });
    return this;
  }

  lt(col: string, val: any) {
    this._filters.push({ col, op: "<", val });
    return this;
  }

  lte(col: string, val: any) {
    this._filters.push({ col, op: "<=", val });
    return this;
  }

  or(filters: string) {
    const parts = filters.split(",").map((part) => {
      const [col, op, val] = part.trim().split(".");
      if (!/^[a-zA-Z0-9_]+$/.test(col)) return "";
      let sqlOp = "=";
      if (op === "gt") sqlOp = ">";
      else if (op === "gte") sqlOp = ">=";
      else if (op === "lt") sqlOp = "<";
      else if (op === "lte") sqlOp = "<=";
      else if (op === "neq") sqlOp = "!=";
      const num = Number(val);
      const safeVal = isNaN(num) ? `'${String(val).replace(/'/g, "''")}'` : num;
      return `${col} ${sqlOp} ${safeVal}`;
    }).filter(Boolean);

    if (parts.length > 0) {
      this._filters.push({ col: "__raw__", op: "__raw__", val: `(${parts.join(" OR ")})` });
    }
    return this;
  }

  like(col: string, val: any) {
    this._filters.push({ col, op: "LIKE", val });
    return this;
  }

  ilike(col: string, val: any) {
    this._filters.push({ col, op: "ILIKE", val });
    return this;
  }

  in(col: string, arr: any[]) {
    this._filters.push({ col, op: "IN", val: arr });
    return this;
  }

  order(col: string, opts?: { ascending?: boolean }) {
    this._order = `${col} ${opts?.ascending === false ? "DESC" : "ASC"}`;
    return this;
  }

  limit(count: number) {
    this._limit = count;
    return this;
  }

  range(from: number, to: number) {
    this._offset = from;
    this._limit = to - from + 1;
    return this;
  }

  single() {
    this._single = true;
    this._limit = 1;
    return this;
  }

  maybeSingle() {
    this._single = true;
    this._limit = 1;
    return this;
  }

  async then<TResult1 = { data: T[] | null; error: any }, TResult2 = never>(
    onfulfilled?: ((value: { data: any; error: any }) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    try {
      // Sanitize select columns
      const selectCols = this._select === "*"
        ? "*"
        : this._select.split(",")
            .map((c) => c.trim())
            .filter((c) => /^[a-zA-Z0-9_]+$/.test(c))
            .join(", ") || "*";

      let sql = `SELECT ${selectCols} FROM ${this._table}`;
      const params: any[] = [];
      const whereParts: string[] = [];

      for (const f of this._filters) {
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

      if (whereParts.length > 0) {
        sql += " WHERE " + whereParts.join(" AND ");
      }

      if (this._order) {
        const [orderCol, dir] = this._order.trim().split(/\s+/);
        if (/^[a-zA-Z0-9_]+$/.test(orderCol)) {
          const direction = dir?.toUpperCase() === "DESC" ? "DESC" : "ASC";
          sql += ` ORDER BY ${orderCol} ${direction}`;
        }
      }

      if (typeof this._limit === "number" && this._limit > 0) {
        params.push(this._limit);
        sql += ` LIMIT $${params.length}`;
      }

      if (typeof this._offset === "number" && this._offset > 0) {
        params.push(this._offset);
        sql += ` OFFSET $${params.length}`;
      }

      const rows = await query(sql, params);
      const normalized = rows.map((r) => {
        const out: any = {};
        for (const [k, v] of Object.entries(r)) {
          out[k] = v instanceof Date ? v.toISOString() : v;
        }
        return out;
      });
      let result = { data: normalized, error: null };

      if (this._single) {
        result = { data: normalized[0] ?? null, error: null };
      }

      if (onfulfilled) return onfulfilled(result);
      return result as any;
    } catch (err: any) {
      console.error(`ServerQueryBuilder error on ${this._table}:`, err);
      const errRes = { data: null, error: err };
      if (onfulfilled) return onfulfilled(errRes);
      if (onrejected) return onrejected(err);
      return errRes as any;
    }
  }
}

export async function createClient() {
  const user = await getCurrentUser();

  return {
    from(table: string) {
      return new ServerQueryBuilder(table);
    },
    async rpc(funcName: string, args: Record<string, any>) {
      if (funcName === "apply_transaction") {
        try {
          const res = await query<{ result: any }>(
            `SELECT apply_transaction(
              $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
              $11, $12, $13, $14, $15, $16, $17, $18, $19, $20,
              $21, $22, $23, $24, $25
            ) as result`,
            [
              args.p_tool_id,
              args.p_txn_type,
              args.p_qty,
              args.p_person || "",
              args.p_machine || "",
              args.p_tofrom || "",
              args.p_dc || "",
              args.p_condition || "",
              args.p_life || null,
              args.p_remarks || "",
              args.d_avail || 0,
              args.d_inuse || 0,
              args.d_wregr || 0,
              args.d_atregr || 0,
              args.d_wscrap || 0,
              args.d_scrap || 0,
              args.p_new_tool ? JSON.stringify(args.p_new_tool) : null,
              args.p_part_no || null,
              args.p_work_order || null,
              args.p_po_no || null,
              args.p_brand || null,
              args.p_unit_price || null,
              args.p_regrind_cost || null,
              args.p_issued_by || null,
              args.p_ts || null,
            ]
          );
          return { data: res[0]?.result ?? null, error: null };
        } catch (err: any) {
          return { data: null, error: err };
        }
      }
      return { data: null, error: new Error(`Unknown RPC ${funcName}`) };
    },
    auth: {
      async getUser() {
        return { data: { user: user ? { ...user, id: user.id || user.email } : null }, error: null };
      },
      async signOut() {
        return { error: null };
      },
    },
  };
}
