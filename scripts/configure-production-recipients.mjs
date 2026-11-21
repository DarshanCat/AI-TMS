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
    console.log('=== CONFIGURING PRODUCTION P2P NOTIFICATION ROUTING ===');

    // 1. CEO/MD PO Approval -> aravind.gurudev@vijayspheroidals.com
    await client.query(`
      UPDATE p2p_notification_settings
      SET specific_recipients = ARRAY['aravind.gurudev@vijayspheroidals.com'::text],
          updated_by = 'admin_setup',
          updated_at = NOW()
      WHERE event_type = 'PO_SUBMITTED_FOR_APPROVAL';
    `);

    // 2. PR Submitted (Plant Head) -> rajesh.l@vijayspheroidals.com
    await client.query(`
      UPDATE p2p_notification_settings
      SET specific_recipients = ARRAY['rajesh.l@vijayspheroidals.com'::text],
          updated_by = 'admin_setup',
          updated_at = NOW()
      WHERE event_type = 'PR_SUBMITTED';
    `);

    // 3. PR Approved / PO Approved / PO Rejected / Inward -> accounts@vijayspheroidals.com
    await client.query(`
      UPDATE p2p_notification_settings
      SET specific_recipients = ARRAY['accounts@vijayspheroidals.com'::text],
          updated_by = 'admin_setup',
          updated_at = NOW()
      WHERE event_type IN ('PR_APPROVED', 'PO_APPROVED', 'PO_REJECTED', 'PAYMENT_COMPLETED', 'MASTER_INWARD_COMPLETED');
    `);

    // 4. Verify settings
    const res = await client.query(`
      SELECT event_type, enabled, primary_roles, specific_recipients, cc_recipients
      FROM p2p_notification_settings
      WHERE event_type IN ('PO_SUBMITTED_FOR_APPROVAL', 'PR_SUBMITTED', 'PR_APPROVED', 'PO_APPROVED')
      ORDER BY event_type;
    `);

    console.log('✓ Successfully configured production recipient routing:');
    console.log(JSON.stringify(res.rows, null, 2));

  } finally {
    client.release();
    await pool.end();
  }
}

main().catch(console.error);
