-- =============================================================================
-- AI-TMS — Google Cloud SQL (PostgreSQL) Production Schema & Stored Procedures
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Tool Master Table
CREATE TABLE IF NOT EXISTS tool_master (
    tool_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT DEFAULT '',
    storage_location TEXT DEFAULT 'VSPL store',
    vendor TEXT DEFAULT '',
    unit_price NUMERIC DEFAULT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Tool Inventory Table (Live State Counters)
CREATE TABLE IF NOT EXISTS tool_inventory (
    tool_id TEXT PRIMARY KEY REFERENCES tool_master(tool_id) ON UPDATE CASCADE ON DELETE CASCADE,
    name TEXT NOT NULL,
    type TEXT DEFAULT '',
    status TEXT DEFAULT 'Available',
    loc TEXT DEFAULT 'VSPL store',
    avail INTEGER NOT NULL DEFAULT 0,
    inuse INTEGER NOT NULL DEFAULT 0,
    wregr INTEGER NOT NULL DEFAULT 0,
    atregr INTEGER NOT NULL DEFAULT 0,
    wscrap INTEGER NOT NULL DEFAULT 0,
    scrap INTEGER NOT NULL DEFAULT 0,
    owned INTEGER NOT NULL DEFAULT 0,
    life NUMERIC DEFAULT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Tool Ledger Table (Append-Only Transaction History)
CREATE TABLE IF NOT EXISTS tool_ledger (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ts TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    tool_id TEXT NOT NULL REFERENCES tool_master(tool_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    txn_type TEXT NOT NULL,
    qty INTEGER NOT NULL,
    person TEXT DEFAULT '',
    machine TEXT DEFAULT '',
    tofrom TEXT DEFAULT '',
    dc TEXT DEFAULT '',
    condition TEXT DEFAULT '',
    life NUMERIC DEFAULT NULL,
    remarks TEXT DEFAULT '',
    part_no TEXT DEFAULT '',
    work_order TEXT DEFAULT '',
    po_no TEXT DEFAULT '',
    brand TEXT DEFAULT '',
    unit_price NUMERIC DEFAULT NULL,
    regrind_cost NUMERIC DEFAULT NULL,
    issued_by TEXT DEFAULT '',
    created_by TEXT DEFAULT NULL
);

-- 4. Audit Snapshot Tables
CREATE TABLE IF NOT EXISTS broken_tools_log (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tool_id TEXT NOT NULL,
    event_date DATE,
    qty NUMERIC,
    condition TEXT,
    machine TEXT,
    reported_by TEXT,
    received_by TEXT,
    remarks TEXT
);

CREATE TABLE IF NOT EXISTS regrind_dispatch_log (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tool_id TEXT NOT NULL,
    event_date DATE,
    qty NUMERIC,
    vendor TEXT,
    dc_no TEXT,
    sent_by TEXT,
    remarks TEXT
);

CREATE TABLE IF NOT EXISTS scrap_history_log (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tool_id TEXT NOT NULL,
    event_date DATE,
    qty NUMERIC,
    status TEXT,
    condition_vendor TEXT,
    dc_no TEXT,
    person TEXT,
    remarks TEXT
);

-- 5. User Authentication Table
CREATE TABLE IF NOT EXISTS app_users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email TEXT UNIQUE NOT NULL,
    name TEXT DEFAULT '',
    password_hash TEXT DEFAULT NULL,
    role TEXT DEFAULT 'operator',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    last_sign_in TIMESTAMPTZ DEFAULT NULL
);

-- 6. Performance Indexes
CREATE INDEX IF NOT EXISTS idx_tool_inventory_status ON tool_inventory(status);
CREATE INDEX IF NOT EXISTS idx_tool_inventory_loc ON tool_inventory(loc);
CREATE INDEX IF NOT EXISTS idx_tool_ledger_tool_id ON tool_ledger(tool_id);
CREATE INDEX IF NOT EXISTS idx_tool_ledger_ts ON tool_ledger(ts DESC);
CREATE INDEX IF NOT EXISTS idx_tool_ledger_txn_type ON tool_ledger(txn_type);
CREATE INDEX IF NOT EXISTS idx_tool_master_name ON tool_master(name);

-- =============================================================================
-- 7. Atomic Transaction Engine Stored Procedure: apply_transaction()
-- =============================================================================
CREATE OR REPLACE FUNCTION apply_transaction(
    p_tool_id TEXT,
    p_txn_type TEXT,
    p_qty INTEGER,
    p_person TEXT DEFAULT '',
    p_machine TEXT DEFAULT '',
    p_tofrom TEXT DEFAULT '',
    p_dc TEXT DEFAULT '',
    p_condition TEXT DEFAULT '',
    p_life NUMERIC DEFAULT NULL,
    p_remarks TEXT DEFAULT '',
    d_avail INTEGER DEFAULT 0,
    d_inuse INTEGER DEFAULT 0,
    d_wregr INTEGER DEFAULT 0,
    d_atregr INTEGER DEFAULT 0,
    d_wscrap INTEGER DEFAULT 0,
    d_scrap INTEGER DEFAULT 0,
    p_new_tool JSONB DEFAULT NULL,
    p_part_no TEXT DEFAULT NULL,
    p_work_order TEXT DEFAULT NULL,
    p_po_no TEXT DEFAULT NULL,
    p_brand TEXT DEFAULT NULL,
    p_unit_price NUMERIC DEFAULT NULL,
    p_regrind_cost NUMERIC DEFAULT NULL,
    p_issued_by TEXT DEFAULT NULL,
    p_ts TIMESTAMPTZ DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
    v_tool_id TEXT := TRIM(p_tool_id);
    v_ts TIMESTAMPTZ := COALESCE(p_ts, NOW());
    v_new_avail INTEGER;
    v_new_inuse INTEGER;
    v_new_wregr INTEGER;
    v_new_atregr INTEGER;
    v_new_wscrap INTEGER;
    v_new_scrap INTEGER;
    v_new_owned INTEGER;
    v_new_status TEXT;
    v_new_loc TEXT;
    v_txn_id BIGINT;
    v_master_exists BOOLEAN;
BEGIN
    -- 1. If this is a new tool being registered via INWARD, insert into tool_master
    IF p_new_tool IS NOT NULL THEN
        INSERT INTO tool_master (tool_id, name, type, storage_location, created_at, updated_at)
        VALUES (
            v_tool_id,
            COALESCE(p_new_tool->>'name', v_tool_id),
            COALESCE(p_new_tool->>'type', 'Solid Carbide'),
            COALESCE(p_new_tool->>'loc', 'VSPL store'),
            v_ts,
            v_ts
        )
        ON CONFLICT (tool_id) DO UPDATE
        SET name = EXCLUDED.name,
            type = EXCLUDED.type,
            updated_at = NOW();

        INSERT INTO tool_inventory (
            tool_id, name, type, loc, status,
            avail, inuse, wregr, atregr, wscrap, scrap, owned, updated_at
        )
        VALUES (
            v_tool_id,
            COALESCE(p_new_tool->>'name', v_tool_id),
            COALESCE(p_new_tool->>'type', 'Solid Carbide'),
            COALESCE(p_new_tool->>'loc', 'VSPL store'),
            'Available',
            0, 0, 0, 0, 0, 0, 0, v_ts
        )
        ON CONFLICT (tool_id) DO NOTHING;
    END IF;

    -- Ensure tool exists in tool_master
    SELECT EXISTS (SELECT 1 FROM tool_master WHERE tool_id = v_tool_id) INTO v_master_exists;
    IF NOT v_master_exists THEN
        -- Fallback insert if not exists
        INSERT INTO tool_master (tool_id, name, type, storage_location, created_at)
        VALUES (v_tool_id, v_tool_id, 'Solid Carbide', 'VSPL store', v_ts)
        ON CONFLICT (tool_id) DO NOTHING;

        INSERT INTO tool_inventory (tool_id, name, type, loc, status, avail, inuse, wregr, atregr, wscrap, scrap, owned)
        VALUES (v_tool_id, v_tool_id, 'Solid Carbide', 'VSPL store', 'Available', 0, 0, 0, 0, 0, 0, 0)
        ON CONFLICT (tool_id) DO NOTHING;
    END IF;

    -- 2. Lock inventory row for update (prevents race conditions)
    SELECT
        avail + d_avail,
        inuse + d_inuse,
        wregr + d_wregr,
        atregr + d_atregr,
        wscrap + d_wscrap,
        scrap + d_scrap,
        loc
    INTO
        v_new_avail,
        v_new_inuse,
        v_new_wregr,
        v_new_atregr,
        v_new_wscrap,
        v_new_scrap,
        v_new_loc
    FROM tool_inventory
    WHERE tool_id = v_tool_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Tool ID % not found in inventory', v_tool_id;
    END IF;

    -- Enforce non-negative counters
    IF v_new_avail < 0 THEN v_new_avail := 0; END IF;
    IF v_new_inuse < 0 THEN v_new_inuse := 0; END IF;
    IF v_new_wregr < 0 THEN v_new_wregr := 0; END IF;
    IF v_new_atregr < 0 THEN v_new_atregr := 0; END IF;
    IF v_new_wscrap < 0 THEN v_new_wscrap := 0; END IF;
    IF v_new_scrap < 0 THEN v_new_scrap := 0; END IF;

    -- Compute total owned (all non-scrapped tools)
    v_new_owned := v_new_avail + v_new_inuse + v_new_wregr + v_new_atregr + v_new_wscrap;

    -- Derive status
    IF v_new_atregr > 0 THEN
        v_new_status := 'At Regrind';
    ELSIF v_new_wregr > 0 THEN
        v_new_status := 'Waiting Regrind';
    ELSIF v_new_wscrap > 0 THEN
        v_new_status := 'Waiting Scrap';
    ELSIF v_new_inuse > 0 AND v_new_avail = 0 THEN
        v_new_status := 'In Use';
    ELSIF v_new_avail > 0 THEN
        v_new_status := 'Available';
    ELSIF v_new_scrap > 0 AND v_new_owned = 0 THEN
        v_new_status := 'None/Scrapped';
    ELSE
        v_new_status := 'Available';
    END IF;

    -- Update location on movement
    IF p_txn_type = 'ISSUE' AND p_machine <> '' THEN
        v_new_loc := 'VSPL (' || p_machine || ')';
    ELSIF p_txn_type = 'DISPATCH' AND p_tofrom <> '' THEN
        v_new_loc := p_tofrom;
    ELSIF p_txn_type IN ('RECEIVE', 'RECEIPT', 'INWARD') THEN
        v_new_loc := 'VSPL store';
    ELSIF p_txn_type = 'SCRAP' THEN
        v_new_loc := 'Scrapped / disposal';
    END IF;

    -- 3. Update tool_inventory with CUMULATIVE tool life on return
    UPDATE tool_inventory
    SET
        avail = v_new_avail,
        inuse = v_new_inuse,
        wregr = v_new_wregr,
        atregr = v_new_atregr,
        wscrap = v_new_wscrap,
        scrap = v_new_scrap,
        owned = v_new_owned,
        status = v_new_status,
        loc = v_new_loc,
        life = CASE
            WHEN p_life IS NOT NULL AND p_txn_type IN ('RECEIVE', 'RECEIPT', 'RETURN') THEN COALESCE(life, 0) + p_life
            WHEN p_life IS NOT NULL THEN p_life
            ELSE life
        END,
        updated_at = v_ts
    WHERE tool_id = v_tool_id;

    -- 4. Insert into tool_ledger
    INSERT INTO tool_ledger (
        ts, tool_id, txn_type, qty, person, machine, tofrom, dc,
        condition, life, remarks, part_no, work_order, po_no,
        brand, unit_price, regrind_cost, issued_by
    )
    VALUES (
        v_ts, v_tool_id, p_txn_type, p_qty, p_person, p_machine, p_tofrom, p_dc,
        p_condition, p_life, p_remarks, p_part_no, p_work_order, p_po_no,
        p_brand, p_unit_price, p_regrind_cost, p_issued_by
    )
    RETURNING id INTO v_txn_id;

    RETURN jsonb_build_object(
        'ok', TRUE,
        'txn_id', ('TXN-' || LPAD(v_txn_id::TEXT, 6, '0')),
        'tool_id', v_tool_id,
        'status', v_new_status
    );
END;
$$;
