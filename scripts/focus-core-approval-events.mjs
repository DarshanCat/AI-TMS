import pg from 'pg';

const pool = new pg.Pool({
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD || 'ZdLh4BmHtp9CjG4n78Ecxvks',
  database: process.env.PGDATABASE || 'ai_tms',
  host: process.env.PGHOST || '34.93.139.131',
  port: Number(process.env.PGPORT) || 5432,
  ssl: { rejectUnauthorized: false }
});

async function main() {
  const client = await pool.connect();
  try {
    console.log('=== FOCUSING ON 4 CRITICAL CORE APPROVAL GATES ONLY ===');

    // 1. Disable all downstream events to keep notifications completely noise-free
    await client.query(`
      UPDATE p2p_notification_settings
      SET enabled = FALSE
      WHERE event_type NOT IN ('PR_SUBMITTED', 'PR_APPROVED', 'PO_SUBMITTED_FOR_APPROVAL', 'PO_APPROVED');
    `);

    // 2. Gate 1: PR Created -> Notify Plant Head (rajesh.l@vijayspheroidals.com)
    await client.query(`
      UPDATE p2p_notification_settings
      SET enabled = TRUE,
          specific_recipients = ARRAY['rajesh.l@vijayspheroidals.com'::text],
          cc_recipients = ARRAY[]::text[],
          updated_at = NOW()
      WHERE event_type = 'PR_SUBMITTED';
    `);

    // 3. Gate 2: PR Approved -> Notify Accounts (accounts@vijayspheroidals.com) to create PO
    await client.query(`
      UPDATE p2p_notification_settings
      SET enabled = TRUE,
          specific_recipients = ARRAY['accounts@vijayspheroidals.com'::text],
          cc_recipients = ARRAY[]::text[],
          updated_at = NOW()
      WHERE event_type = 'PR_APPROVED';
    `);

    // 4. Gate 3: PO Created -> Notify CEO (aravind.gurudev@vijayspheroidals.com) for approval
    await client.query(`
      UPDATE p2p_notification_settings
      SET enabled = TRUE,
          specific_recipients = ARRAY['aravind.gurudev@vijayspheroidals.com'::text],
          cc_recipients = ARRAY[]::text[],
          updated_at = NOW()
      WHERE event_type = 'PO_SUBMITTED_FOR_APPROVAL';
    `);

    // 5. Gate 4: PO Approved -> Notify Accounts (accounts@vijayspheroidals.com) to place order
    await client.query(`
      UPDATE p2p_notification_settings
      SET enabled = TRUE,
          specific_recipients = ARRAY['accounts@vijayspheroidals.com'::text],
          cc_recipients = ARRAY[]::text[],
          updated_at = NOW()
      WHERE event_type = 'PO_APPROVED';
    `);

    // Fetch and display active configuration
    const res = await client.query(`
      SELECT event_type, enabled, specific_recipients, description
      FROM p2p_notification_settings
      WHERE enabled = TRUE
      ORDER BY event_type;
    `);

    console.log('✓ Successfully locked down to the 4 essential approval gates:');
    console.log(JSON.stringify(res.rows, null, 2));

  } finally {
    client.release();
    await pool.end();
  }
}

main().catch(console.error);
