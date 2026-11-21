import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  user: 'postgres',
  password: process.env.PGPASSWORD || 'ZdLh4BmHtp9CjG4n78Ecxvks',
  database: 'ai_tms',
  host: '34.93.139.131',
  port: 5432,
  ssl: { rejectUnauthorized: false }
});

async function main() {
  console.log("Applying PR vendor, quotation and multi-tool lines migration...");

  // 1. Add vendor_name, quotation_no, quotation_date, total_estimated_value to p2p_pr
  await pool.query(`
    ALTER TABLE p2p_pr 
    ADD COLUMN IF NOT EXISTS vendor_name VARCHAR(255),
    ADD COLUMN IF NOT EXISTS quotation_no VARCHAR(100),
    ADD COLUMN IF NOT EXISTS quotation_date DATE,
    ADD COLUMN IF NOT EXISTS total_estimated_value NUMERIC DEFAULT 0;
  `);
  console.log("✓ p2p_pr vendor and quotation columns added.");

  // 2. Create p2p_pr_items table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS p2p_pr_items (
      id SERIAL PRIMARY KEY,
      pr_id INTEGER REFERENCES p2p_pr(id) ON DELETE CASCADE,
      tool_id VARCHAR(50) NOT NULL,
      tool_name VARCHAR(255),
      qty INTEGER NOT NULL DEFAULT 1,
      unit_price NUMERIC NOT NULL DEFAULT 0,
      total_price NUMERIC NOT NULL DEFAULT 0,
      notes TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_p2p_pr_items_pr_id ON p2p_pr_items(pr_id);
  `);
  console.log("✓ p2p_pr_items table created/verified.");

  await pool.end();
  console.log("Migration finished successfully!");
}

main().catch(err => {
  console.error("Migration error:", err);
  process.exit(1);
});
