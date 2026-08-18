import type { FastifyInstance } from 'fastify';
import crypto from 'node:crypto';
import { verifyPublisherKey } from '../auth/crypto.js';
import { query } from '../db/pool.js';
import { apiError, apiSuccess } from '../http/context.js';
import { evaluateAlerts } from '../services/alerts.js';

export async function publisherRoutes(app: FastifyInstance) {
  app.post('/api/v1/publisher/snapshot', async (req, reply) => {
    const apiKey = (req.headers['x-publisher-key'] as string) || '';
    if (!apiKey) {
      return reply.status(401).send(apiError('UNAUTHORIZED', 'Publisher key مطلوب'));
    }

    const credRes = await query<{ organization_id: string; key_hash: string; status: string }>(
      `SELECT organization_id, key_hash, status FROM publisher_credentials WHERE status = 'active'`,
    );
    const cred = credRes.rows.find((c) => verifyPublisherKey(apiKey, c.key_hash));
    if (!cred) {
      return reply.status(401).send(apiError('UNAUTHORIZED', 'Publisher key غير صالح'));
    }

    const body = req.body as {
      organizationId?: string;
      branchId?: string;
      reportType?: string;
      payload?: Record<string, unknown>;
      businessDate?: string;
    };

    const orgId = cred.organization_id;
    if (body.organizationId && body.organizationId !== orgId) {
      return reply.status(403).send(apiError('ORG_FORBIDDEN', 'organizationId لا يطابق المفتاح'));
    }

    const reportType = body.reportType || 'daily_summary';
    const payload = body.payload || {};
    const branchId = body.branchId || (payload.branchId as string);
    const businessDate = body.businessDate || (payload.businessDate as string) || new Date().toISOString().slice(0, 10);

    if (reportType === 'daily_summary' && branchId) {
      await query(
        `INSERT INTO daily_branch_summary (
          organization_id, branch_id, business_date, revenue, expenses, net_revenue,
          cases_count, appointments_count, customers_count, new_customers_count,
          cash_amount, card_amount, transfer_amount, other_payment_amount,
          discount_amount, tax_amount, employees_present, employees_absent,
          generated_at, source_revision, schema_version
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,NOW(),$19,1)
        ON CONFLICT (organization_id, branch_id, business_date) DO UPDATE SET
          revenue = EXCLUDED.revenue, expenses = EXCLUDED.expenses, net_revenue = EXCLUDED.net_revenue,
          cases_count = EXCLUDED.cases_count, appointments_count = EXCLUDED.appointments_count,
          customers_count = EXCLUDED.customers_count, new_customers_count = EXCLUDED.new_customers_count,
          cash_amount = EXCLUDED.cash_amount, card_amount = EXCLUDED.card_amount,
          transfer_amount = EXCLUDED.transfer_amount, other_payment_amount = EXCLUDED.other_payment_amount,
          discount_amount = EXCLUDED.discount_amount, tax_amount = EXCLUDED.tax_amount,
          employees_present = EXCLUDED.employees_present, employees_absent = EXCLUDED.employees_absent,
          generated_at = NOW(), source_revision = EXCLUDED.source_revision`,
        [
          orgId,
          branchId,
          businessDate,
          Number(payload.revenue || 0),
          Number(payload.expenses || 0),
          Number(payload.netRevenue || 0),
          Number(payload.casesCount || 0),
          Number(payload.appointmentsCount || 0),
          Number(payload.customersCount || 0),
          Number(payload.newCustomersCount || 0),
          Number(payload.cashAmount || 0),
          Number(payload.cardAmount || 0),
          Number(payload.transferAmount || 0),
          Number(payload.otherPaymentAmount || 0),
          Number(payload.discountAmount || 0),
          Number(payload.taxAmount || 0),
          Number(payload.employeesPresent || 0),
          Number(payload.employeesAbsent || 0),
          String(payload.sourceRevision || crypto.randomUUID()),
        ],
      );
      await query(
        `UPDATE branches SET last_report_at = NOW(), last_sync_at = NOW() WHERE organization_id = $1 AND id = $2`,
        [orgId, branchId],
      );
    }

    if (reportType === 'dashboard' || reportType === 'revenue' || reportType === 'customers') {
      await query(
        `INSERT INTO report_snapshots (organization_id, branch_id, report_type, period_start, period_end, payload, schema_version)
         VALUES ($1, $2, $3, $4, $4, $5, 1)`,
        [orgId, branchId || null, reportType, businessDate, JSON.stringify(payload)],
      );
    }

    if (reportType === 'inventory' && branchId) {
      await query(
        `INSERT INTO inventory_summary (organization_id, branch_id, total_items, low_stock_count, out_of_stock_count, inventory_value, critical_items, generated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,NOW())
         ON CONFLICT (organization_id, branch_id) DO UPDATE SET
           total_items = EXCLUDED.total_items, low_stock_count = EXCLUDED.low_stock_count,
           out_of_stock_count = EXCLUDED.out_of_stock_count, inventory_value = EXCLUDED.inventory_value,
           critical_items = EXCLUDED.critical_items, generated_at = NOW()`,
        [
          orgId,
          branchId,
          Number(payload.totalItems || 0),
          Number(payload.lowStockCount || 0),
          Number(payload.outOfStockCount || 0),
          Number(payload.inventoryValue || 0),
          JSON.stringify(payload.criticalItems || []),
        ],
      );
    }

    if (reportType === 'devices' && Array.isArray(payload.devices)) {
      for (const d of payload.devices as Array<Record<string, unknown>>) {
        await query(
          `INSERT INTO devices (id, organization_id, branch_id, name, status, last_seen_at, last_sync_at, app_version, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())
           ON CONFLICT (organization_id, id) DO UPDATE SET
             branch_id = EXCLUDED.branch_id, name = EXCLUDED.name, status = EXCLUDED.status,
             last_seen_at = EXCLUDED.last_seen_at, last_sync_at = EXCLUDED.last_sync_at,
             app_version = EXCLUDED.app_version, updated_at = NOW()`,
          [
            String(d.id),
            orgId,
            d.branchId || null,
            String(d.name || 'Device'),
            String(d.status || 'unknown'),
            d.lastSeenAt || new Date().toISOString(),
            d.lastSyncAt || new Date().toISOString(),
            String(d.appVersion || ''),
          ],
        );
      }
    }

    if (reportType === 'license') {
      await query(
        `UPDATE organizations SET license_id = COALESCE($2, license_id), package = COALESCE($3, package),
         subscription_status = COALESCE($4, subscription_status), expires_at = COALESCE($5, expires_at), updated_at = NOW()
         WHERE id = $1`,
        [
          orgId,
          payload.licenseId,
          payload.package,
          payload.subscriptionStatus,
          payload.expiresAt,
        ],
      );
    }

    try {
      await evaluateAlerts(orgId);
    } catch {
      /* non-blocking */
    }

    return apiSuccess({ accepted: true, reportType }, {
      schemaVersion: 1,
      organizationId: orgId,
      branchId: branchId || 'ALL',
      generatedAt: new Date().toISOString(),
    });
  });
}
