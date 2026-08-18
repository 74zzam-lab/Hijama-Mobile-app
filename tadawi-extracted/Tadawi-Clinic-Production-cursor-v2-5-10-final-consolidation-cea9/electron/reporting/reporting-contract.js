'use strict';

/**
 * Reporting contract constants — shared semantics with cloud contracts (schema v1).
 */
const SCHEMA_VERSION = 1;

const REPORT_TYPES = Object.freeze({
  DAILY_SUMMARY: 'daily_summary',
  DASHBOARD: 'dashboard',
  REVENUE: 'revenue',
  CUSTOMERS: 'customers',
  INVENTORY: 'inventory',
  DEVICES: 'devices',
  LICENSE: 'license',
});

const OUTBOX_EVENT_TYPE = 'REPORT_SNAPSHOT_PUBLISH';

function isBillableCase(c) {
  if (!c) return false;
  if (c.excludeFromFinancials || c.migrationStub || c.financialPending) return false;
  if ((Number(c.total) || 0) <= 0 && (Number(c.cash) || 0) <= 0 && (Number(c.card) || 0) <= 0) return false;
  return true;
}

function isExpensePaid(e) {
  return !e || !e.payStatus || e.payStatus === 'paid';
}

function todayISO() {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}

function parseISODateLocal(dateStr) {
  const s = String(dateStr || '').trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return { year: +m[1], month: +m[2], day: +m[3] };
}

function recordInRange(rec, startDate, endDate) {
  const p = parseISODateLocal(rec?.date);
  if (!p) return false;
  const d = rec.date;
  return d >= startDate && d <= endDate;
}

function filterByBranch(records, branchId) {
  if (!branchId || branchId === 'ALL' || branchId === '*' || branchId === '__ALL__') return records || [];
  return (records || []).filter((r) => r && String(r.branchId || 'BR-MAIN') === branchId);
}

function sum(arr, fn) {
  return (arr || []).reduce((a, x) => a + (fn(x) || 0), 0);
}

module.exports = {
  SCHEMA_VERSION,
  REPORT_TYPES,
  OUTBOX_EVENT_TYPE,
  isBillableCase,
  isExpensePaid,
  todayISO,
  parseISODateLocal,
  recordInRange,
  filterByBranch,
  sum,
};
