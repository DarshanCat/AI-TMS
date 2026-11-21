import pg from 'pg';

const pool = new pg.Pool({
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD || 'ZdLh4BmHtp9CjG4n78Ecxvks',
  database: process.env.PGDATABASE || 'ai_tms',
  host: process.env.PGHOST || '34.93.139.131',
  port: Number(process.env.PGPORT) || 5432,
  ssl: { rejectUnauthorized: false }
});

async function updateRaviSRoles() {
  const client = await pool.connect();
  try {
    console.log('=== UPDATING ROUTING FOR RAVI S (HEAD OF TOOL PR, INWARD & QA) ===');

    // 1. Goods Received -> Ravi S (for QA inspection) & Accounts
    await client.query(`
      UPDATE p2p_notification_settings
      SET specific_recipients = ARRAY['ravi.s@vijayspheroidals.onmicrosoft.com'::text, 'accounts@vijayspheroidals.com'::text],
          updated_by = 'admin_setup',
          updated_at = NOW()
      WHERE event_type = 'GOODS_RECEIVED';
    `);

    // 2. QA Completed & QA Rejected -> Ravi S
    await client.query(`
      UPDATE p2p_notification_settings
      SET specific_recipients = ARRAY['ravi.s@vijayspheroidals.onmicrosoft.com'::text],
          updated_by = 'admin_setup',
          updated_at = NOW()
      WHERE event_type = 'QA_COMPLETED';
    `);

    await client.query(`
      UPDATE p2p_notification_settings
      SET specific_recipients = ARRAY['ravi.s@vijayspheroidals.onmicrosoft.com'::text, 'accounts@vijayspheroidals.com'::text],
          updated_by = 'admin_setup',
          updated_at = NOW()
      WHERE event_type = 'QA_REJECTED';
    `);

    // 3. Engraving & Master Inward -> Ravi S & Accounts
    await client.query(`
      UPDATE p2p_notification_settings
      SET specific_recipients = ARRAY['ravi.s@vijayspheroidals.onmicrosoft.com'::text],
          updated_by = 'admin_setup',
          updated_at = NOW()
      WHERE event_type = 'ENGRAVING_COMPLETED';
    `);

    await client.query(`
      UPDATE p2p_notification_settings
      SET specific_recipients = ARRAY['ravi.s@vijayspheroidals.onmicrosoft.com'::text, 'accounts@vijayspheroidals.com'::text],
          updated_by = 'admin_setup',
          updated_at = NOW()
      WHERE event_type = 'MASTER_INWARD_COMPLETED';
    `);

    // 4. PR Approved -> CC Ravi S so he knows his raised PR was approved by Plant Head
    await client.query(`
      UPDATE p2p_notification_settings
      SET cc_recipients = ARRAY['ravi.s@vijayspheroidals.onmicrosoft.com'::text],
          updated_by = 'admin_setup',
          updated_at = NOW()
      WHERE event_type = 'PR_APPROVED';
    `);

    // Verify
    const res = await client.query(`
      SELECT event_type, enabled, specific_recipients, cc_recipients
      FROM p2p_notification_settings
      WHERE event_type IN ('GOODS_RECEIVED', 'QA_COMPLETED', 'QA_REJECTED', 'ENGRAVING_COMPLETED', 'MASTER_INWARD_COMPLETED', 'PR_APPROVED')
      ORDER BY event_type;
    `);

    console.log('✓ Successfully configured routing for Ravi S:');
    console.log(JSON.stringify(res.rows, null, 2));

  } finally {
    client.release();
    await pool.end();
  }
}

updateRaviSRoles().catch(console.error);
