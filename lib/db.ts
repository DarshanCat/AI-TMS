import pg from "pg";
const { Pool } = pg;

let pool: pg.Pool | null = null;

export function getPool(): pg.Pool {
  if (!pool) {
    const isCloudRun = !!process.env.CLOUD_SQL_CONNECTION_NAME;
    const dbName = process.env.PGDATABASE || "ai_tms";

    if (isCloudRun) {
      pool = new Pool({
        user: (process.env.PGUSER || "postgres").trim(),
        password: (process.env.PGPASSWORD || "ZdLh4BmHtp9CjG4n78Ecxvks").trim(),
        database: dbName.trim(),
        host: `/cloudsql/${process.env.CLOUD_SQL_CONNECTION_NAME}`,
        max: 15,
        idleTimeoutMillis: 60000,
        connectionTimeoutMillis: 10000,
        keepAlive: true,
      });
    } else {
      pool = new Pool({
        user: process.env.PGUSER || "postgres",
        password: process.env.PGPASSWORD || "ZdLh4BmHtp9CjG4n78Ecxvks",
        database: dbName,
        host: process.env.PGHOST || "34.93.139.131",
        port: Number(process.env.PGPORT) || 5432,
        ssl: { rejectUnauthorized: false },
        max: 15,
        idleTimeoutMillis: 60000,
        connectionTimeoutMillis: 10000,
        keepAlive: true,
      });
    }
  }
  return pool;
}

export async function query<T = any>(text: string, params?: any[]): Promise<T[]> {
  const p = getPool();
  const res = await p.query(text, params);
  return res.rows as T[];
}

export async function queryOne<T = any>(text: string, params?: any[]): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows.length > 0 ? rows[0] : null;
}
