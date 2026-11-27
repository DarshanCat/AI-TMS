import pg from 'pg';
const pool = new pg.Pool({
  user: 'postgres',
  password: 'ZdLh4BmHtp9CjG4n78Ecxvks',
  database: 'ai_tms',
  host: '34.93.139.131',
  port: 5432,
  ssl: { rejectUnauthorized: false },
});

async function run() {
  console.log('Adding PO tax and discount columns...');

  // 1. Columns for p2p_po
  await pool.query(`
    ALTER TABLE p2p_po
    ADD COLUMN IF NOT EXISTS subtotal_amount NUMERIC,
    ADD COLUMN IF NOT EXISTS discount_amount NUMERIC DEFAULT 0,
    ADD COLUMN IF NOT EXISTS tax_type VARCHAR(30) DEFAULT 'INTRA_CGST_SGST',
    ADD COLUMN IF NOT EXISTS gst_rate NUMERIC DEFAULT 18,
    ADD COLUMN IF NOT EXISTS cgst_pct NUMERIC DEFAULT 9,
    ADD COLUMN IF NOT EXISTS cgst_amount NUMERIC DEFAULT 0,
    ADD COLUMN IF NOT EXISTS sgst_pct NUMERIC DEFAULT 9,
    ADD COLUMN IF NOT EXISTS sgst_amount NUMERIC DEFAULT 0,
    ADD COLUMN IF NOT EXISTS igst_pct NUMERIC DEFAULT 0,
    ADD COLUMN IF NOT EXISTS igst_amount NUMERIC DEFAULT 0,
    ADD COLUMN IF NOT EXISTS tax_amount NUMERIC DEFAULT 0
  `);
  console.log('p2p_po updated.');

  // 2. Columns for p2p_po_items
  await pool.query(`
    ALTER TABLE p2p_po_items
    ADD COLUMN IF NOT EXISTS uom VARCHAR(20) DEFAULT 'PCS',
    ADD COLUMN IF NOT EXISTS list_price NUMERIC,
    ADD COLUMN IF NOT EXISTS discount_pct NUMERIC DEFAULT 0,
    ADD COLUMN IF NOT EXISTS discounted_price NUMERIC,
    ADD COLUMN IF NOT EXISTS taxable_amount NUMERIC
  `);
  console.log('p2p_po_items updated.');

  // 3. Columns for p2p_pr_items
  await pool.query(`
    ALTER TABLE p2p_pr_items
    ADD COLUMN IF NOT EXISTS uom VARCHAR(20) DEFAULT 'PCS'
  `);
  console.log('p2p_pr_items updated.');

  await pool.end();
  console.log('All migrations applied successfully!');
}

run().catch(console.error);
