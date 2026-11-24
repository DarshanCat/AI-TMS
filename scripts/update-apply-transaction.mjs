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
  console.log("Adding base_expected_life column to tool_master and tool_inventory...");
  await pool.query(`
    ALTER TABLE tool_master ADD COLUMN IF NOT EXISTS base_expected_life NUMERIC;
    ALTER TABLE tool_inventory ADD COLUMN IF NOT EXISTS base_expected_life NUMERIC;

    -- Backfill base_expected_life for existing tools
    UPDATE tool_master
    SET base_expected_life = CASE 
      WHEN COALESCE(regrind_count, 0) > 0 AND COALESCE(expected_life, 0) > 0 
        THEN ROUND(expected_life / (regrind_count + 1), 2)
      WHEN COALESCE(expected_life, 0) > 0 THEN expected_life
      ELSE 60
    END
    WHERE base_expected_life IS NULL OR base_expected_life = 0;

    UPDATE tool_inventory ti
    SET base_expected_life = tm.base_expected_life
    FROM tool_master tm
    WHERE ti.tool_id = tm.tool_id;
  `);

  console.log("Updating apply_transaction function to handle Regrind returns...");

  await pool.query(`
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
    v_exp_life NUMERIC := NULL;
    v_life_uom TEXT := 'Meters';
    v_curr_base_life NUMERIC := NULL;
    v_curr_exp_life NUMERIC := NULL;
    v_added_life NUMERIC := NULL;
BEGIN
    -- Extract expected_life from p_new_tool if provided
    IF p_new_tool IS NOT NULL AND p_new_tool ? 'expected_life' THEN
        v_exp_life := NULLIF(p_new_tool->>'expected_life', '')::NUMERIC;
    END IF;
    IF p_new_tool IS NOT NULL AND p_new_tool ? 'life_uom' AND p_new_tool->>'life_uom' <> '' THEN
        v_life_uom := p_new_tool->>'life_uom';
    END IF;

    -- 1. If this is a new tool being registered via INWARD, insert into tool_master
    IF p_new_tool IS NOT NULL THEN
        INSERT INTO tool_master (
            tool_id, name, type, storage_location,
            expected_life, base_expected_life, life_uom, vendor, brand, unit_price, supplier_code,
            created_at, updated_at
        )
        VALUES (
            v_tool_id,
            COALESCE(p_new_tool->>'name', v_tool_id),
            COALESCE(p_new_tool->>'type', 'Solid Carbide'),
            COALESCE(p_new_tool->>'loc', 'VSPL store'),
            COALESCE(v_exp_life, 0),
            COALESCE(v_exp_life, 0),
            v_life_uom,
            NULLIF(p_tofrom, ''),
            NULLIF(p_brand, ''),
            p_unit_price,
            p_new_tool->>'supplierCode',
            v_ts,
            v_ts
        )
        ON CONFLICT (tool_id) DO UPDATE
        SET name = EXCLUDED.name,
            type = EXCLUDED.type,
            expected_life = CASE WHEN EXCLUDED.expected_life > 0 THEN EXCLUDED.expected_life ELSE tool_master.expected_life END,
            base_expected_life = CASE WHEN EXCLUDED.expected_life > 0 THEN EXCLUDED.expected_life ELSE tool_master.base_expected_life END,
            life_uom = COALESCE(EXCLUDED.life_uom, tool_master.life_uom),
            vendor = COALESCE(EXCLUDED.vendor, tool_master.vendor),
            brand = COALESCE(EXCLUDED.brand, tool_master.brand),
            unit_price = COALESCE(EXCLUDED.unit_price, tool_master.unit_price),
            supplier_code = COALESCE(EXCLUDED.supplier_code, tool_master.supplier_code),
            updated_at = NOW();

        INSERT INTO tool_inventory (
            tool_id, name, type, loc, status,
            avail, inuse, wregr, atregr, wscrap, scrap, owned, expected_life, base_expected_life, life_uom, updated_at
        )
        VALUES (
            v_tool_id,
            COALESCE(p_new_tool->>'name', v_tool_id),
            COALESCE(p_new_tool->>'type', 'Solid Carbide'),
            COALESCE(p_new_tool->>'loc', 'VSPL store'),
            'Available',
            0, 0, 0, 0, 0, 0, 0,
            COALESCE(v_exp_life, 0),
            COALESCE(v_exp_life, 0),
            v_life_uom,
            v_ts
        )
        ON CONFLICT (tool_id) DO UPDATE
        SET expected_life = CASE WHEN EXCLUDED.expected_life > 0 THEN EXCLUDED.expected_life ELSE tool_inventory.expected_life END,
            base_expected_life = CASE WHEN EXCLUDED.expected_life > 0 THEN EXCLUDED.expected_life ELSE tool_inventory.base_expected_life END,
            life_uom = COALESCE(EXCLUDED.life_uom, tool_inventory.life_uom),
            updated_at = NOW();
    END IF;

    -- Ensure tool exists in tool_master
    SELECT EXISTS (SELECT 1 FROM tool_master WHERE tool_id = v_tool_id) INTO v_master_exists;
    IF NOT v_master_exists THEN
        INSERT INTO tool_master (tool_id, name, type, storage_location, expected_life, base_expected_life, life_uom, created_at)
        VALUES (v_tool_id, v_tool_id, 'Solid Carbide', 'VSPL store', COALESCE(v_exp_life, 0), COALESCE(v_exp_life, 0), v_life_uom, v_ts)
        ON CONFLICT (tool_id) DO NOTHING;

        INSERT INTO tool_inventory (tool_id, name, type, loc, status, avail, inuse, wregr, atregr, wscrap, scrap, owned, expected_life, base_expected_life, life_uom)
        VALUES (v_tool_id, v_tool_id, 'Solid Carbide', 'VSPL store', 'Available', 0, 0, 0, 0, 0, 0, 0, COALESCE(v_exp_life, 0), COALESCE(v_exp_life, 0), v_life_uom)
        ON CONFLICT (tool_id) DO NOTHING;
    END IF;

    -- If INWARD on an existing tool with expected_life provided
    IF p_txn_type = 'INWARD' AND v_exp_life IS NOT NULL AND v_exp_life > 0 THEN
        UPDATE tool_master
        SET expected_life = v_exp_life,
            base_expected_life = v_exp_life,
            life_uom = COALESCE(v_life_uom, life_uom),
            updated_at = NOW()
        WHERE tool_id = v_tool_id;

        UPDATE tool_inventory
        SET expected_life = v_exp_life,
            base_expected_life = v_exp_life,
            life_uom = COALESCE(v_life_uom, life_uom),
            updated_at = NOW()
        WHERE tool_id = v_tool_id;
    END IF;

    -- 2. Lock inventory row for update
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

    -- Compute total owned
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
    ELSIF p_txn_type IN ('RECEIVE', 'RECEIPT', 'RETURN') THEN
        v_new_loc := 'VSPL store';
    ELSIF p_txn_type = 'SCRAP' THEN
        v_new_loc := 'Scrapped / disposal';
    END IF;

    -- 3. Life & Regrind Logic:
    -- On RECEIPT (Return from regrind vendor):
    -- Regrind count increments by p_qty.
    -- Total rated expected_life expands by base_expected_life (e.g. 60m + 60m = 120m).
    -- current_life (accumulated cutting life, e.g. 40m) remains intact so future usage continues from 40m!
    IF p_txn_type = 'RECEIPT' THEN
        SELECT base_expected_life, expected_life
        INTO v_curr_base_life, v_curr_exp_life
        FROM tool_master
        WHERE tool_id = v_tool_id;

        v_added_life := COALESCE(NULLIF(p_life, 0), NULLIF(v_curr_base_life, 0), NULLIF(v_curr_exp_life, 0), 60);

        UPDATE tool_master
        SET
            regrind_count = COALESCE(regrind_count, 0) + p_qty,
            base_expected_life = COALESCE(base_expected_life, v_added_life),
            expected_life = COALESCE(expected_life, 0) + v_added_life,
            updated_at = v_ts
        WHERE tool_id = v_tool_id;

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
            base_expected_life = COALESCE(base_expected_life, v_added_life),
            expected_life = COALESCE(expected_life, 0) + v_added_life,
            updated_at = v_ts
        WHERE tool_id = v_tool_id;
    ELSE
        -- Standard update for RECEIVE (cutting life return from machine) and other movements:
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
                WHEN p_life IS NOT NULL AND p_txn_type IN ('RECEIVE', 'RETURN') THEN COALESCE(life, 0) + p_life
                WHEN p_life IS NOT NULL AND p_txn_type NOT IN ('INWARD') THEN p_life
                ELSE life
            END,
            updated_at = v_ts
        WHERE tool_id = v_tool_id;

        UPDATE tool_master
        SET
            current_life = CASE
                WHEN p_life IS NOT NULL AND p_txn_type IN ('RECEIVE', 'RETURN') THEN COALESCE(current_life, 0) + p_life
                WHEN p_life IS NOT NULL AND p_txn_type NOT IN ('INWARD') THEN p_life
                ELSE current_life
            END,
            updated_at = v_ts
        WHERE tool_id = v_tool_id;
    END IF;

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
  `);

  console.log("apply_transaction updated successfully!");
  await pool.end();
}

run().catch((err) => {
  console.error("Migration error:", err);
  process.exit(1);
});
