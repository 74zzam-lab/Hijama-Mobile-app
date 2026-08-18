import argon2 from 'argon2';
import crypto from 'node:crypto';
import { config } from '../config.js';
import { pool, query } from './pool.js';

export async function seed() {
  const orgId = process.env.DEMO_ORG_ID || 'NJR-CLINIC-DEMO0001';
  const ownerUsername = process.env.DEMO_OWNER_USERNAME || 'demo.owner';
  const ownerPassword = process.env.DEMO_OWNER_PASSWORD || 'demo-owner-dev-only';

  await pool.query('DELETE FROM audit_log WHERE organization_id = $1', [orgId]);
  await pool.query('DELETE FROM owner_sessions WHERE organization_id = $1', [orgId]);
  await pool.query('DELETE FROM owner_notification_prefs WHERE owner_account_id IN (SELECT id FROM owner_accounts WHERE organization_id = $1)', [orgId]);
  await pool.query('DELETE FROM owner_accounts WHERE organization_id = $1', [orgId]);
  await pool.query('DELETE FROM publisher_credentials WHERE organization_id = $1', [orgId]);
  await pool.query('DELETE FROM report_snapshots WHERE organization_id = $1', [orgId]);
  await pool.query('DELETE FROM alerts WHERE organization_id = $1', [orgId]);
  await pool.query('DELETE FROM employee_summary WHERE organization_id = $1', [orgId]);
  await pool.query('DELETE FROM inventory_summary WHERE organization_id = $1', [orgId]);
  await pool.query('DELETE FROM daily_branch_summary WHERE organization_id = $1', [orgId]);
  await pool.query('DELETE FROM devices WHERE organization_id = $1', [orgId]);
  await pool.query('DELETE FROM branches WHERE organization_id = $1', [orgId]);
  await pool.query('DELETE FROM organizations WHERE id = $1', [orgId]);

  await query(
    `INSERT INTO organizations (id, name, license_id, package, subscription_status, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [orgId, 'Demo Organization', 'L-DEMO-001', 'professional', 'active', new Date(Date.now() + 365 * 86400000).toISOString()],
  );

  await query(
    `INSERT INTO branches (id, organization_id, name, active) VALUES ($1, $2, $3, true), ($4, $2, $5, true)`,
    ['BR-MAIN', orgId, 'Branch A — Main', 'BR02', 'Branch B'],
  );

  const passwordHash = await argon2.hash(ownerPassword);
  const ownerRes = await query<{ id: string }>(
    `INSERT INTO owner_accounts (organization_id, username, email, password_hash, status)
     VALUES ($1, $2, $3, $4, 'active') RETURNING id`,
    [orgId, ownerUsername, 'demo.owner@tadawi.dev', passwordHash],
  );
  const ownerId = ownerRes.rows[0].id;

  await query(
    `INSERT INTO owner_notification_prefs (owner_account_id) VALUES ($1)`,
    [ownerId],
  );

  const publisherKey = config.publisherApiKey;
  const keyHash = crypto.createHash('sha256').update(publisherKey).digest('hex');
  await query(
    `INSERT INTO publisher_credentials (organization_id, branch_id, key_hash, label, status)
     VALUES ($1, NULL, $2, 'Demo Windows Publisher', 'active')`,
    [orgId, keyHash],
  );

  const today = new Date().toISOString().slice(0, 10);
  const days = Array.from({ length: 30 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - i);
    return d.toISOString().slice(0, 10);
  });

  for (const branch of [
    { id: 'BR-MAIN', name: 'Branch A', base: 1200 },
    { id: 'BR02', name: 'Branch B', base: 800 },
  ]) {
    await query(
      `INSERT INTO devices (id, organization_id, branch_id, name, status, last_seen_at, last_sync_at, app_version)
       VALUES ($1, $2, $3, $4, 'healthy', NOW(), NOW(), '2.5.10')`,
      [`dev-${branch.id}`, orgId, branch.id, `Reception-${branch.id}`],
    );

    for (const day of days) {
      const factor = 0.7 + Math.random() * 0.6;
      const revenue = Math.round(branch.base * factor);
      const expenses = Math.round(revenue * 0.15);
      await query(
        `INSERT INTO daily_branch_summary (
          organization_id, branch_id, business_date, revenue, expenses, net_revenue,
          cases_count, appointments_count, customers_count, new_customers_count,
          cash_amount, card_amount, discount_amount, tax_amount,
          employees_present, employees_absent, generated_at, source_revision
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,NOW(),$17)`,
        [
          orgId, branch.id, day, revenue, expenses, revenue - expenses,
          Math.round(revenue / 80), Math.round(revenue / 120), 450, Math.round(2 + Math.random() * 5),
          Math.round(revenue * 0.4), Math.round(revenue * 0.6),
          Math.round(revenue * 0.02), Math.round(revenue * 0.05),
          8, 1, `rev-${day}`,
        ],
      );
    }

    await query(
      `INSERT INTO inventory_summary (organization_id, branch_id, total_items, low_stock_count, out_of_stock_count, inventory_value, critical_items)
       VALUES ($1, $2, 42, 3, 1, 18500, $3)`,
      [
        orgId, branch.id,
        JSON.stringify([
          { id: 'inv-1', name: 'كاسات حجامة', stock: 5, reorder: 100 },
          { id: 'inv-2', name: 'مشارط', stock: 0, reorder: 50 },
        ]),
      ],
    );

    await query(
      `UPDATE branches SET last_report_at = NOW(), last_sync_at = NOW() WHERE organization_id = $1 AND id = $2`,
      [orgId, branch.id],
    );
  }

  const dashboardPayload = {
    schemaVersion: 1,
    businessDate: today,
    revenue: 2000,
    expenses: 300,
    netRevenue: 1700,
    casesCount: 25,
    billableCasesCount: 24,
    appointmentsCount: 18,
    newCustomersCount: 4,
    cashAmount: 800,
    cardAmount: 1200,
    transferAmount: 0,
    otherPaymentAmount: 0,
    discountAmount: 40,
    taxAmount: 100,
    revenueLast7Days: days.slice(0, 7).reverse().map((date, i) => ({ date, revenue: 1500 + i * 50 })),
    revenueLast30Days: days.reverse().map((date, i) => ({ date, revenue: 1200 + (i % 7) * 80 })),
    branchRanking: [
      { branchId: 'BR-MAIN', name: 'Branch A — Main', revenue: 1200 },
      { branchId: 'BR02', name: 'Branch B', revenue: 800 },
    ],
    alerts: [],
    syncHealth: { status: 'healthy', lastReportAt: new Date().toISOString() },
  };

  await query(
    `INSERT INTO report_snapshots (organization_id, branch_id, report_type, period_start, period_end, payload)
     VALUES ($1, NULL, 'dashboard', $2, $2, $3)`,
    [orgId, today, JSON.stringify(dashboardPayload)],
  );

  const revenueReport = {
    schemaVersion: 1,
    period: { preset: 'last_30_days', startDate: days[days.length - 1], endDate: today },
    grossRevenue: 62000,
    revenue: 60000,
    discounts: 2000,
    returns: 500,
    taxAmount: 3000,
    commissions: 4500,
    bankFees: 480,
    expenses: 9000,
    netRevenue: 51000,
    netProfit: 42000,
    materialCost: 1200,
    cashAmount: 24000,
    cardAmount: 36000,
    transferAmount: 0,
    otherPaymentAmount: 0,
    byBranch: [
      { branchId: 'BR-MAIN', name: 'Branch A', revenue: 36000 },
      { branchId: 'BR02', name: 'Branch B', revenue: 24000 },
    ],
    byService: [{ service: 'حجامة', revenue: 45000 }, { service: 'باقة', revenue: 15000 }],
    byEmployee: [{ employeeId: 'doc-1', name: 'د. أحمد', revenue: 28000, cases: 120 }],
  };

  await query(
    `INSERT INTO report_snapshots (organization_id, report_type, period_start, period_end, payload)
     VALUES ($1, 'revenue', $2, $3, $4)`,
    [orgId, days[days.length - 1], today, JSON.stringify(revenueReport)],
  );

  console.log('Seed complete');
  console.log(`  Organization: ${orgId}`);
  console.log(`  Owner: ${ownerUsername} / ${ownerPassword}`);
  console.log(`  Publisher key: ${publisherKey}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  seed()
    .then(() => process.exit(0))
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
