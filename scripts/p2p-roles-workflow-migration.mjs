import pg from 'pg';
const pool = new pg.Pool({
  host: '34.93.139.131', port: 5432, database: 'ai_tms', user: 'postgres', password: 'ZdLh4BmHtp9CjG4n78Ecxvks', ssl: { rejectUnauthorized: false }
});

async function migrate() {
  console.log("Migrating P2P tables for multi-role approval & payments...");

  // 1. Update p2p_po status constraint and add CEO approval & order placement fields
  await pool.query(`
    ALTER TABLE p2p_po DROP CONSTRAINT IF EXISTS p2p_po_status_check;
    ALTER TABLE p2p_po ADD CONSTRAINT p2p_po_status_check 
      CHECK (status IN (
        'DRAFT', 
        'PENDING_CEO_APPROVAL', 
        'APPROVED_BY_CEO', 
        'REJECTED_BY_CEO', 
        'PLACED', 
        'PARTIAL_RECEIVED', 
        'RECEIVED', 
        'CANCELLED'
      ));

    ALTER TABLE p2p_po ADD COLUMN IF NOT EXISTS ceo_approved_by VARCHAR(100);
    ALTER TABLE p2p_po ADD COLUMN IF NOT EXISTS ceo_approved_at TIMESTAMPTZ;
    ALTER TABLE p2p_po ADD COLUMN IF NOT EXISTS ceo_remarks TEXT;
    ALTER TABLE p2p_po ADD COLUMN IF NOT EXISTS order_placed_by VARCHAR(100);
    ALTER TABLE p2p_po ADD COLUMN IF NOT EXISTS order_placed_at TIMESTAMPTZ;
  `);
  console.log("Updated p2p_po schema successfully.");

  // 2. Add Payment tracking columns to p2p_grn
  await pool.query(`
    ALTER TABLE p2p_grn ADD COLUMN IF NOT EXISTS payment_status VARCHAR(30) DEFAULT 'PENDING_PAYMENT';
    ALTER TABLE p2p_grn ADD COLUMN IF NOT EXISTS payment_ref VARCHAR(100);
    ALTER TABLE p2p_grn ADD COLUMN IF NOT EXISTS payment_date DATE;
    ALTER TABLE p2p_grn ADD COLUMN IF NOT EXISTS payment_done_by VARCHAR(100);
    ALTER TABLE p2p_grn ADD COLUMN IF NOT EXISTS payment_done_at TIMESTAMPTZ;
    ALTER TABLE p2p_grn ADD COLUMN IF NOT EXISTS payment_remarks TEXT;
  `);
  console.log("Updated p2p_grn schema successfully.");

  await pool.end();
  console.log("Migration complete!");
}

migrate().catch(console.error);
