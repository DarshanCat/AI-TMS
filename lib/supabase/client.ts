/**
 * Supabase client-side compatibility layer backed by Cloud SQL API routes.
 */

class ClientQueryBuilder<T = Record<string, any>> implements PromiseLike<{ data: T[] | any; error: any }> {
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
      const res = await fetch("/api/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          table: this._table,
          select: this._select,
          filters: this._filters,
          order: this._order,
          limit: this._limit,
          offset: this._offset,
        }),
      });

      const json = await res.json();
      let result = { data: json.data, error: json.error };

      if (this._single && Array.isArray(result.data)) {
        result = { data: result.data[0] ?? null, error: result.error };
      }

      if (onfulfilled) return onfulfilled(result);
      return result as any;
    } catch (err: any) {
      const errRes = { data: null, error: err };
      if (onfulfilled) return onfulfilled(errRes);
      if (onrejected) return onrejected(err);
      return errRes as any;
    }
  }
}

export function createClient() {
  return {
    from(table: string) {
      return new ClientQueryBuilder(table);
    },
    auth: {
      async signInWithPassword({ email, password }: { email: string; password: string }) {
        try {
          const res = await fetch("/api/auth/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password }),
          });
          const json = await res.json();
          if (!res.ok) return { data: null, error: { message: json.error || "Login failed" } };
          return { data: { user: json.user }, error: null };
        } catch (e: any) {
          return { data: null, error: { message: e.message } };
        }
      },
      async signUp({ email, password, options }: { email: string; password: string; options?: any }) {
        try {
          const res = await fetch("/api/auth/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email,
              password,
              name: options?.data?.full_name || "",
            }),
          });
          const json = await res.json();
          if (!res.ok) return { data: null, error: { message: json.error || "Registration failed" } };
          return { data: { user: json.user, pendingApproval: json.pendingApproval, message: json.message }, error: null };
        } catch (e: any) {
          return { data: null, error: { message: e.message } };
        }
      },
      async signOut() {
        await fetch("/api/auth/signout", { method: "POST" });
        return { error: null };
      },
      async getUser() {
        try {
          const res = await fetch("/api/auth/session");
          const json = await res.json();
          return { data: { user: json.user || null }, error: null };
        } catch {
          return { data: { user: null }, error: null };
        }
      },
    },
  };
}
