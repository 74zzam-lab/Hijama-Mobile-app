/** Reporting semantics aligned with Windows reporting-contract.js */
export const SCHEMA_VERSION = 1;

export function isBillableCase(c: Record<string, unknown> | null | undefined): boolean {
  if (!c) return false;
  if (c.excludeFromFinancials || c.migrationStub || c.financialPending) return false;
  if ((Number(c.total) || 0) <= 0 && (Number(c.cash) || 0) <= 0 && (Number(c.card) || 0) <= 0) return false;
  return true;
}

export function isExpensePaid(e: Record<string, unknown> | null | undefined): boolean {
  return !e || !e.payStatus || e.payStatus === 'paid';
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function filterByBranch<T extends { branchId?: string }>(
  records: T[] | null | undefined,
  branchId?: string,
): T[] {
  if (!branchId || branchId === 'ALL' || branchId === '*' || branchId === '__ALL__') return records || [];
  return (records || []).filter((r) => r && String(r.branchId || 'BR-MAIN') === branchId);
}

export function sum<T>(arr: T[] | null | undefined, fn: (x: T) => number): number {
  return (arr || []).reduce((a, x) => a + (fn(x) || 0), 0);
}
