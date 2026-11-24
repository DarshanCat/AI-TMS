import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  user: 'postgres',
  password: 'ZdLh4BmHtp9CjG4n78Ecxvks',
  database: 'ai_tms',
  host: '34.93.139.131',
  port: 5432,
  ssl: { rejectUnauthorized: false },
});

async function run() {
  console.log("Adding columns to p2p_pr_items and p2p_po_items...");
  await pool.query(`
    ALTER TABLE p2p_pr_items 
    ADD COLUMN IF NOT EXISTS is_new_tool BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS category VARCHAR(10) DEFAULT 'B',
    ADD COLUMN IF NOT EXISTS tool_type VARCHAR(100),
    ADD COLUMN IF NOT EXISTS brand VARCHAR(100);

    ALTER TABLE p2p_po_items 
    ADD COLUMN IF NOT EXISTS is_new_tool BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS category VARCHAR(10) DEFAULT 'B',
    ADD COLUMN IF NOT EXISTS tool_type VARCHAR(100),
    ADD COLUMN IF NOT EXISTS brand VARCHAR(100);
  `);

  console.log("Successfully added columns to p2p_pr_items and p2p_po_items.");
  await pool.end();
}

run().catch((err) => {
  console.error("Migration error:", err);
  process.exit(1);
});
