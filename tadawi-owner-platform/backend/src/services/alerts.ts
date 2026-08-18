import { query } from '../db/pool.js';

export async function evaluateAlerts(organizationId: string) {
  const org = await query(
    `SELECT subscription_status, expires_at FROM organizations WHERE id = $1`,
    [organizationId],
  );
  const row = org.rows[0];
  if (!row) return;

  if (row.expires_at) {
    const days = (new Date(row.expires_at).getTime() - Date.now()) / 86400000;
    if (days <= 30 && days > 0) {
      await query(
        `INSERT INTO alerts (organization_id, alert_type, severity, message)
         VALUES ($1, 'license_expiring', 'warning', $2)`,
        [organizationId, `الترخيص يقترب من الانتهاء خلال ${Math.ceil(days)} يوم`],
      );
    }
  }

  const inv = await query(
    `SELECT branch_id, low_stock_count, out_of_stock_count FROM inventory_summary WHERE organization_id = $1`,
    [organizationId],
  );
  for (const r of inv.rows) {
    if (Number(r.out_of_stock_count) > 0) {
      await query(
        `INSERT INTO alerts (organization_id, branch_id, alert_type, severity, message)
         VALUES ($1, $2, 'low_stock', 'critical', $3)`,
        [organizationId, r.branch_id, `مخزون نفد في فرع ${r.branch_id}`],
      );
    } else if (Number(r.low_stock_count) > 0) {
      await query(
        `INSERT INTO alerts (organization_id, branch_id, alert_type, severity, message)
         VALUES ($1, $2, 'low_stock', 'info', $3)`,
        [organizationId, r.branch_id, `مخزون منخفض في فرع ${r.branch_id}`],
      );
    }
  }

  const devices = await query(
    `SELECT branch_id, name, last_sync_at FROM devices WHERE organization_id = $1`,
    [organizationId],
  );
  const now = Date.now();
  for (const d of devices.rows) {
    if (!d.last_sync_at) continue;
    const hours = (now - new Date(d.last_sync_at).getTime()) / 3600000;
    if (hours > 2) {
      await query(
        `INSERT INTO alerts (organization_id, branch_id, alert_type, severity, message)
         VALUES ($1, $2, 'device_offline', 'warning', $3)`,
        [organizationId, d.branch_id, `جهاز ${d.name} لم يزامن منذ ${Math.round(hours)} ساعة`],
      );
    }
  }
}
