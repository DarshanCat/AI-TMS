import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  host: '34.93.139.131',
  port: 5432,
  database: 'ai_tms',
  user: 'postgres',
  password: 'ZdLh4BmHtp9CjG4n78Ecxvks',
  ssl: { rejectUnauthorized: false }
});

async function run() {
  console.log("Checking tables...");
  const res = await pool.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name"
  );
  console.table(res.rows);

  console.log("Creating P2P tables...");
  
  // 1. Purchase Requisition (PR)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS p2p_pr (
      id SERIAL PRIMARY KEY,
      pr_no VARCHAR(50) UNIQUE NOT NULL,
      tool_id VARCHAR(100) NOT NULL REFERENCES tool_master(tool_id) ON DELETE RESTRICT,
      qty INT NOT NULL CHECK (qty > 0),
      required_date DATE,
      reason TEXT,
      priority VARCHAR(20) DEFAULT 'Normal' CHECK (priority IN ('Normal', 'High', 'Urgent')),
      requested_by VARCHAR(100) NOT NULL,
      status VARCHAR(30) DEFAULT 'PENDING_APPROVAL' CHECK (status IN ('PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'ORDERED')),
      approved_by VARCHAR(100),
      approved_at TIMESTAMPTZ,
      approval_remarks TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  // 2. Purchase Order (PO)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS p2p_po (
      id SERIAL PRIMARY KEY,
      po_no VARCHAR(50) UNIQUE NOT NULL,
      pr_id INT REFERENCES p2p_pr(id) ON DELETE SET NULL,
      tool_id VARCHAR(100) NOT NULL REFERENCES tool_master(tool_id) ON DELETE RESTRICT,
      qty INT NOT NULL CHECK (qty > 0),
      unit_price NUMERIC(12, 2) NOT NULL DEFAULT 0,
      total_price NUMERIC(12, 2) NOT NULL DEFAULT 0,
      vendor_name VARCHAR(150) NOT NULL,
      vendor_code VARCHAR(50),
      vendor_rated_life NUMERIC(10, 2) DEFAULT 0, -- vendor guaranteed life in meters
      life_uom VARCHAR(20) DEFAULT 'Meters',
      delivery_terms TEXT,
      expected_delivery DATE,
      status VARCHAR(30) DEFAULT 'PLACED' CHECK (status IN ('DRAFT', 'PLACED', 'PARTIAL_RECEIVED', 'RECEIVED', 'CANCELLED')),
      placed_by VARCHAR(100) NOT NULL,
      placed_at TIMESTAMPTZ DEFAULT NOW(),
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  // 3. Goods Receipt Note (GRN)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS p2p_grn (
      id SERIAL PRIMARY KEY,
      grn_no VARCHAR(50) UNIQUE NOT NULL,
      po_id INT NOT NULL REFERENCES p2p_po(id) ON DELETE RESTRICT,
      tool_id VARCHAR(100) NOT NULL REFERENCES tool_master(tool_id) ON DELETE RESTRICT,
      dc_no VARCHAR(100),
      invoice_no VARCHAR(100),
      ordered_qty INT NOT NULL,
      received_qty INT NOT NULL CHECK (received_qty > 0),
      received_by VARCHAR(100) NOT NULL,
      received_date DATE DEFAULT CURRENT_DATE,
      status VARCHAR(30) DEFAULT 'PENDING_QA' CHECK (status IN ('PENDING_QA', 'QA_COMPLETED', 'CANCELLED')),
      remarks TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  // 4. QA Inspection
  await pool.query(`
    CREATE TABLE IF NOT EXISTS p2p_qa (
      id SERIAL PRIMARY KEY,
      qa_no VARCHAR(50) UNIQUE NOT NULL,
      grn_id INT NOT NULL REFERENCES p2p_grn(id) ON DELETE RESTRICT,
      po_id INT NOT NULL REFERENCES p2p_po(id) ON DELETE RESTRICT,
      tool_id VARCHAR(100) NOT NULL REFERENCES tool_master(tool_id) ON DELETE RESTRICT,
      received_qty INT NOT NULL,
      accepted_qty INT NOT NULL CHECK (accepted_qty >= 0),
      rejected_qty INT NOT NULL DEFAULT 0 CHECK (rejected_qty >= 0),
      dia_measured NUMERIC(8, 3),
      length_measured NUMERIC(8, 3),
      coating_check VARCHAR(50) DEFAULT 'Pass',
      visual_check VARCHAR(50) DEFAULT 'Pass',
      qa_remarks TEXT,
      inspected_by VARCHAR(100) NOT NULL,
      status VARCHAR(30) DEFAULT 'COMPLETED' CHECK (status IN ('PENDING', 'COMPLETED', 'REJECTED')),
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  // 5. Engraving & Inward Staging Queue
  await pool.query(`
    CREATE TABLE IF NOT EXISTS p2p_engraving (
      id SERIAL PRIMARY KEY,
      engraving_no VARCHAR(50) UNIQUE NOT NULL,
      qa_id INT NOT NULL REFERENCES p2p_qa(id) ON DELETE RESTRICT,
      po_id INT NOT NULL REFERENCES p2p_po(id) ON DELETE RESTRICT,
      tool_id VARCHAR(100) NOT NULL REFERENCES tool_master(tool_id) ON DELETE RESTRICT,
      qty INT NOT NULL CHECK (qty > 0),
      vendor_rated_life NUMERIC(10, 2) DEFAULT 0,
      unit_price NUMERIC(12, 2) DEFAULT 0,
      engraving_text VARCHAR(150),
      engraved_by VARCHAR(100),
      engraved_at TIMESTAMPTZ,
      is_engraved BOOLEAN DEFAULT FALSE,
      is_added_to_inventory BOOLEAN DEFAULT FALSE,
      added_at TIMESTAMPTZ,
      status VARCHAR(30) DEFAULT 'PENDING_ENGRAVING' CHECK (status IN ('PENDING_ENGRAVING', 'ENGRAVED', 'ADDED_TO_MASTER', 'CANCELLED')),
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  // Indexes for performance
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_p2p_pr_status ON p2p_pr(status);
    CREATE INDEX IF NOT EXISTS idx_p2p_po_status ON p2p_po(status);
    CREATE INDEX IF NOT EXISTS idx_p2p_grn_status ON p2p_grn(status);
    CREATE INDEX IF NOT EXISTS idx_p2p_engraving_status ON p2p_engraving(status);
  `);

  console.log("All P2P tables created successfully!");

  const p2pTables = await pool.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name LIKE 'p2p_%' ORDER BY table_name"
  );
  console.table(p2pTables.rows);

  await pool.end();
}

run().catch(console.error);
