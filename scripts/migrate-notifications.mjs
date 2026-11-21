import pg from 'pg';

const pool = new pg.Pool({
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD || 'ZdLh4BmHtp9CjG4n78Ecxvks',
  database: process.env.PGDATABASE || 'ai_tms',
  host: process.env.PGHOST || '34.93.139.131',
  port: Number(process.env.PGPORT) || 5432,
  ssl: { rejectUnauthorized: false }
});

async function migrate() {
  const client = await pool.connect();
  try {
    console.log('--- Starting P2P Notification Schema Migration ---');
    await client.query('BEGIN');

    // 1. Notification Events (Outbox)
    await client.query(`
      CREATE TABLE IF NOT EXISTS p2p_notification_events (
        id SERIAL PRIMARY KEY,
        event_type VARCHAR(50) NOT NULL,
        entity_type VARCHAR(30) NOT NULL,
        entity_id VARCHAR(50) NOT NULL,
        idempotency_key VARCHAR(120) UNIQUE NOT NULL,
        payload JSONB NOT NULL DEFAULT '{}'::jsonb,
        status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        processed_at TIMESTAMPTZ
      );
      CREATE INDEX IF NOT EXISTS idx_p2p_notif_events_status ON p2p_notification_events (status);
      CREATE INDEX IF NOT EXISTS idx_p2p_notif_events_type_entity ON p2p_notification_events (event_type, entity_id);
    `);
    console.log('✓ Created table p2p_notification_events');

    // 2. Notification Deliveries (Individual Delivery Log & Audit)
    await client.query(`
      CREATE TABLE IF NOT EXISTS p2p_notification_deliveries (
        id SERIAL PRIMARY KEY,
        event_id INTEGER REFERENCES p2p_notification_events(id) ON DELETE CASCADE,
        idempotency_key VARCHAR(160) UNIQUE NOT NULL,
        recipient_email VARCHAR(150) NOT NULL,
        recipient_role VARCHAR(50),
        cc_emails TEXT[] DEFAULT ARRAY[]::TEXT[],
        subject VARCHAR(250) NOT NULL,
        status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
        attempt_count INTEGER NOT NULL DEFAULT 0,
        max_attempts INTEGER NOT NULL DEFAULT 4,
        next_attempt_at TIMESTAMPTZ DEFAULT NOW(),
        last_attempt_at TIMESTAMPTZ,
        sent_at TIMESTAMPTZ,
        provider_message_id VARCHAR(150),
        last_error TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_p2p_notif_deliv_status ON p2p_notification_deliveries (status, next_attempt_at);
      CREATE INDEX IF NOT EXISTS idx_p2p_notif_deliv_event ON p2p_notification_deliveries (event_id);
    `);
    console.log('✓ Created table p2p_notification_deliveries');

    // 3. Notification Settings (Configurable routing per event)
    await client.query(`
      CREATE TABLE IF NOT EXISTS p2p_notification_settings (
        event_type VARCHAR(50) PRIMARY KEY,
        enabled BOOLEAN NOT NULL DEFAULT TRUE,
        primary_roles TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
        specific_recipients TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
        cc_recipients TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
        description TEXT,
        updated_by VARCHAR(150),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    console.log('✓ Created table p2p_notification_settings');

    // 4. Seed default notification settings for all P2P events
    const defaults = [
      {
        event_type: 'PR_SUBMITTED',
        enabled: true,
        primary_roles: ['plant_head'],
        specific_recipients: [],
        cc_recipients: [],
        description: 'Sent to Plant Head when a new Purchase Requisition is raised.'
      },
      {
        event_type: 'PR_APPROVED',
        enabled: true,
        primary_roles: ['accounts'],
        specific_recipients: [],
        cc_recipients: [],
        description: 'Sent to Accounts team when a PR is approved by Plant Head to initiate PO creation.'
      },
      {
        event_type: 'PR_REJECTED',
        enabled: true,
        primary_roles: [],
        specific_recipients: [],
        cc_recipients: [],
        description: 'Sent to original PR requester when PR is rejected.'
      },
      {
        event_type: 'PO_SUBMITTED_FOR_APPROVAL',
        enabled: true,
        primary_roles: ['ceo', 'md', 'super_admin'],
        specific_recipients: [],
        cc_recipients: [],
        description: 'CRITICAL: Sent to CEO & MD when Accounts submits a PO for executive financial approval.'
      },
      {
        event_type: 'PO_APPROVED',
        enabled: true,
        primary_roles: ['accounts'],
        specific_recipients: [],
        cc_recipients: [],
        description: 'Sent to Accounts team and PO creator when PO is approved by CEO & MD to place order.'
      },
      {
        event_type: 'PO_REJECTED',
        enabled: true,
        primary_roles: ['accounts'],
        specific_recipients: [],
        cc_recipients: [],
        description: 'Sent to Accounts team and PO creator when PO is rejected or returned for revision.'
      },
      {
        event_type: 'ORDER_PLACED',
        enabled: true,
        primary_roles: ['stores'],
        specific_recipients: [],
        cc_recipients: [],
        description: 'Sent when Accounts confirms order has been officially placed with the vendor.'
      },
      {
        event_type: 'GOODS_RECEIVED',
        enabled: true,
        primary_roles: ['tms_manager', 'accounts'],
        specific_recipients: [],
        cc_recipients: [],
        description: 'Sent to TMS Manager for QA inspection when Stores inwards goods against PO.'
      },
      {
        event_type: 'PAYMENT_COMPLETED',
        enabled: true,
        primary_roles: ['accounts'],
        specific_recipients: [],
        cc_recipients: [],
        description: 'Sent when Accounts confirms invoice payment reference (UTR/cheque).'
      },
      {
        event_type: 'QA_COMPLETED',
        enabled: true,
        primary_roles: ['engineer', 'manager'],
        specific_recipients: [],
        cc_recipients: [],
        description: 'Sent to Engineers for Shank Laser Engraving upon successful QA pass.'
      },
      {
        event_type: 'QA_REJECTED',
        enabled: true,
        primary_roles: ['accounts', 'stores'],
        specific_recipients: [],
        cc_recipients: [],
        description: 'Sent to Accounts and Stores if technical QA rejects tools.'
      },
      {
        event_type: 'ENGRAVING_COMPLETED',
        enabled: true,
        primary_roles: ['manager', 'admin'],
        specific_recipients: [],
        cc_recipients: [],
        description: 'Sent when tools are physically shank marked and ready for final Master Inward.'
      },
      {
        event_type: 'MASTER_INWARD_COMPLETED',
        enabled: true,
        primary_roles: ['accounts', 'manager'],
        specific_recipients: [],
        cc_recipients: [],
        description: 'Sent when P2P lifecycle completes and tools are committed into Tool Master & Inventory.'
      }
    ];

    for (const d of defaults) {
      await client.query(`
        INSERT INTO p2p_notification_settings (event_type, enabled, primary_roles, specific_recipients, cc_recipients, description)
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (event_type) DO UPDATE SET
          description = EXCLUDED.description
      `, [d.event_type, d.enabled, d.primary_roles, d.specific_recipients, d.cc_recipients, d.description]);
    }
    console.log(`✓ Seeded ${defaults.length} default notification event settings`);

    await client.query('COMMIT');
    console.log('--- Migration Completed Successfully ---');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Migration failed:', err);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

migrate();
