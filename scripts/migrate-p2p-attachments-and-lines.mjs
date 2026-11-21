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
  console.log("Applying P2P attachments and multi-line PO schema migration...");

  // 1. p2p_attachments table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS p2p_attachments (
      id SERIAL PRIMARY KEY,
      entity_type VARCHAR(50) NOT NULL,
      entity_id VARCHAR(100) NOT NULL,
      file_name VARCHAR(255) NOT NULL,
      file_type VARCHAR(100) NOT NULL,
      file_size INTEGER NOT NULL,
      file_data TEXT NOT NULL,
      uploaded_by VARCHAR(255),
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_p2p_attachments_entity ON p2p_attachments(entity_type, entity_id);
  `);
  console.log("✓ p2p_attachments table created/verified.");

  // 2. Add description and attachments to p2p_pr
  await pool.query(`
    ALTER TABLE p2p_pr 
    ADD COLUMN IF NOT EXISTS description TEXT,
    ADD COLUMN IF NOT EXISTS attachments JSONB DEFAULT '[]'::jsonb;
  `);
  console.log("✓ p2p_pr columns (description, attachments) added.");

  // 3. Add description and attachments to p2p_po
  await pool.query(`
    ALTER TABLE p2p_po 
    ADD COLUMN IF NOT EXISTS description TEXT,
    ADD COLUMN IF NOT EXISTS attachments JSONB DEFAULT '[]'::jsonb;
  `);
  console.log("✓ p2p_po columns (description, attachments) added.");

  // 4. Create p2p_po_items table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS p2p_po_items (
      id SERIAL PRIMARY KEY,
      po_id INTEGER REFERENCES p2p_po(id) ON DELETE CASCADE,
      pr_id INTEGER REFERENCES p2p_pr(id) ON DELETE SET NULL,
      tool_id VARCHAR(50) NOT NULL,
      tool_name VARCHAR(255),
      qty INTEGER NOT NULL DEFAULT 1,
      unit_price NUMERIC NOT NULL DEFAULT 0,
      total_price NUMERIC NOT NULL DEFAULT 0,
      vendor_rated_life NUMERIC DEFAULT 0,
      life_uom VARCHAR(30) DEFAULT 'Meters',
      notes TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_p2p_po_items_po_id ON p2p_po_items(po_id);
  `);
  console.log("✓ p2p_po_items table created/verified.");

  await pool.end();
  console.log("All migrations applied successfully!");
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
