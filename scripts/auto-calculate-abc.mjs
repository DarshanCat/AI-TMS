import pg from "pg";
const { Pool } = pg;

const pool = new Pool({
  user: process.env.PGUSER || "postgres",
  password: process.env.PGPASSWORD || "ZdLh4BmHtp9CjG4n78Ecxvks",
  database: process.env.PGDATABASE || "ai_tms",
  host: process.env.PGHOST || "34.93.139.131",
  port: Number(process.env.PGPORT) || 5432,
  ssl: { rejectUnauthorized: false },
});

export async function recalculateToolCategories() {
  const client = await pool.connect();
  try {
    const res = await client.query(`
      WITH stats AS (
        SELECT 
          m.tool_id,
          COALESCE(SUM(l.qty) FILTER (WHERE l.txn_type = 'ISSUE'), 0) AS issued_qty,
          COUNT(l.id) FILTER (WHERE l.txn_type = 'ISSUE') AS issue_txns,
          COALESCE(i.inuse, 0) AS inuse
        FROM tool_master m
        LEFT JOIN tool_ledger l ON m.tool_id = l.tool_id
        LEFT JOIN tool_inventory i ON m.tool_id = i.tool_id
        GROUP BY m.tool_id, i.inuse
      )
      UPDATE tool_master m
      SET category = CASE 
        WHEN s.issued_qty >= 8 OR s.issue_txns >= 4 OR s.inuse >= 4 THEN 'A'
        WHEN s.issued_qty >= 2 OR s.issue_txns >= 2 OR s.inuse >= 1 THEN 'B'
        ELSE 'C'
      END
      FROM stats s
      WHERE m.tool_id = s.tool_id;
    `);

    const summary = await client.query(`
      SELECT category, COUNT(*) AS count
      FROM tool_master
      GROUP BY category
      ORDER BY category ASC;
    `);

    return summary.rows;
  } finally {
    client.release();
  }
}

if (process.argv[1] && process.argv[1].endsWith("auto-calculate-abc.mjs")) {
  recalculateToolCategories()
    .then((rows) => {
      console.log("ABC Calculation Results:", rows);
      pool.end();
    })
    .catch((err) => {
      console.error(err);
      pool.end();
      process.exit(1);
    });
}
