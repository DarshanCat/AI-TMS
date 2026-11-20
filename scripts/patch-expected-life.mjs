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
  console.log('--- 1. Adding columns to tool_inventory ---');
  await pool.query(`
    ALTER TABLE tool_inventory 
    ADD COLUMN IF NOT EXISTS expected_life NUMERIC DEFAULT 0;
  `);
  await pool.query(`
    ALTER TABLE tool_inventory 
    ADD COLUMN IF NOT EXISTS life_uom TEXT DEFAULT 'Meters';
  `);

  console.log('--- 2. Syncing existing expected_life from tool_master into tool_inventory ---');
  const syncRes = await pool.query(`
    UPDATE tool_inventory ti
    SET expected_life = COALESCE(tm.expected_life, 0),
        life_uom = COALESCE(tm.life_uom, 'Meters')
    FROM tool_master tm
    WHERE ti.tool_id = tm.tool_id;
  `);
  console.log(`Updated ${syncRes.rowCount} rows in tool_inventory with expected_life from tool_master.`);

  console.log('--- 3. Updating apply_transaction function ---');
  await pool.query(`
    CREATE OR REPLACE FUNCTION public.apply_transaction(
      p_tool_id text,
      p_txn_type text,
      p_qty integer,
      p_person text DEFAULT ''::text,
      p_machine text DEFAULT ''::text,
      p_tofrom text DEFAULT ''::text,
      p_dc text DEFAULT ''::text,
      p_condition text DEFAULT ''::text,
      p_life numeric DEFAULT NULL::numeric,
      p_remarks text DEFAULT ''::text,
      d_avail integer DEFAULT 0,
      d_inuse integer DEFAULT 0,
      d_wregr integer DEFAULT 0,
      d_atregr integer DEFAULT 0,
      d_wscrap integer DEFAULT 0,
      d_scrap integer DEFAULT 0,
      p_new_tool jsonb DEFAULT NULL::jsonb,
      p_part_no text DEFAULT NULL::text,
      p_work_order text DEFAULT NULL::text,
      p_po_no text DEFAULT NULL::text,
      p_brand text DEFAULT NULL::text,
      p_unit_price numeric DEFAULT NULL::numeric,
      p_regrind_cost numeric DEFAULT NULL::numeric,
      p_issued_by text DEFAULT NULL::text,
      p_ts timestamp with time zone DEFAULT NULL::timestamp with time zone
    )
    RETURNS jsonb
    LANGUAGE plpgsql
    AS $function$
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
                expected_life, life_uom, vendor, brand, unit_price, supplier_code,
                created_at, updated_at
            )
            VALUES (
                v_tool_id,
                COALESCE(p_new_tool->>'name', v_tool_id),
                COALESCE(p_new_tool->>'type', 'Solid Carbide'),
                COALESCE(p_new_tool->>'loc', 'VSPL store'),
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
                life_uom = COALESCE(EXCLUDED.life_uom, tool_master.life_uom),
                vendor = COALESCE(EXCLUDED.vendor, tool_master.vendor),
                brand = COALESCE(EXCLUDED.brand, tool_master.brand),
                unit_price = COALESCE(EXCLUDED.unit_price, tool_master.unit_price),
                supplier_code = COALESCE(EXCLUDED.supplier_code, tool_master.supplier_code),
                updated_at = NOW();

            INSERT INTO tool_inventory (
                tool_id, name, type, loc, status,
                avail, inuse, wregr, atregr, wscrap, scrap, owned, expected_life, life_uom, updated_at
            )
            VALUES (
                v_tool_id,
                COALESCE(p_new_tool->>'name', v_tool_id),
                COALESCE(p_new_tool->>'type', 'Solid Carbide'),
                COALESCE(p_new_tool->>'loc', 'VSPL store'),
                'Available',
                0, 0, 0, 0, 0, 0, 0,
                COALESCE(v_exp_life, 0),
                v_life_uom,
                v_ts
            )
            ON CONFLICT (tool_id) DO UPDATE
            SET expected_life = CASE WHEN EXCLUDED.expected_life > 0 THEN EXCLUDED.expected_life ELSE tool_inventory.expected_life END,
                life_uom = COALESCE(EXCLUDED.life_uom, tool_inventory.life_uom),
                updated_at = NOW();
        END IF;

        -- Ensure tool exists in tool_master
        SELECT EXISTS (SELECT 1 FROM tool_master WHERE tool_id = v_tool_id) INTO v_master_exists;
        IF NOT v_master_exists THEN
            INSERT INTO tool_master (tool_id, name, type, storage_location, expected_life, life_uom, created_at)
            VALUES (v_tool_id, v_tool_id, 'Solid Carbide', 'VSPL store', COALESCE(v_exp_life, 0), v_life_uom, v_ts)
            ON CONFLICT (tool_id) DO NOTHING;

            INSERT INTO tool_inventory (tool_id, name, type, loc, status, avail, inuse, wregr, atregr, wscrap, scrap, owned, expected_life, life_uom)
            VALUES (v_tool_id, v_tool_id, 'Solid Carbide', 'VSPL store', 'Available', 0, 0, 0, 0, 0, 0, 0, COALESCE(v_exp_life, 0), v_life_uom)
            ON CONFLICT (tool_id) DO NOTHING;
        END IF;

        -- If INWARD on an existing tool with expected_life provided
        IF p_txn_type = 'INWARD' AND v_exp_life IS NOT NULL AND v_exp_life > 0 THEN
            UPDATE tool_master
            SET expected_life = v_exp_life,
                life_uom = COALESCE(v_life_uom, life_uom),
                updated_at = NOW()
            WHERE tool_id = v_tool_id;

            UPDATE tool_inventory
            SET expected_life = v_exp_life,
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

        -- 3. Update tool_inventory with cumulative tool life on return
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
                WHEN p_life IS NOT NULL AND p_txn_type NOT IN ('INWARD') THEN p_life
                ELSE life
            END,
            updated_at = v_ts
        WHERE tool_id = v_tool_id;

        -- Also update tool_master cumulative life
        UPDATE tool_master
        SET
            current_life = CASE
                WHEN p_life IS NOT NULL AND p_txn_type IN ('RECEIVE', 'RECEIPT', 'RETURN') THEN COALESCE(current_life, 0) + p_life
                WHEN p_life IS NOT NULL AND p_txn_type NOT IN ('INWARD') THEN p_life
                ELSE current_life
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
    $function$
  `);
  console.log('apply_transaction updated successfully.');

  await pool.end();
  console.log('--- Migration completed successfully ---');
}

run().catch(console.error);
