import * as contract from './contract';

export interface ClinicSnapshot {
  centerId: string;
  organizationId: string;
  cases: Record<string, unknown>[];
  expenses: Record<string, unknown>[];
  bookings: Record<string, unknown>[];
  clientsRegistry: Record<string, unknown>[];
  doctors: Record<string, unknown>[];
  inventoryItems: Record<string, unknown>[];
  attendance: Record<string, unknown>[];
}

export interface BranchInfo {
  id: string;
  name: string;
}

function getCases(snap: ClinicSnapshot) {
  return snap.cases || [];
}

function getExpenses(snap: ClinicSnapshot) {
  return snap.expenses || [];
}

function getBookings(snap: ClinicSnapshot) {
  return snap.bookings || [];
}

function getClients(snap: ClinicSnapshot) {
  return snap.clientsRegistry || [];
}

function getEmployees(snap: ClinicSnapshot) {
  return snap.doctors || [];
}

function getInventoryItems(snap: ClinicSnapshot) {
  return snap.inventoryItems || [];
}

function getAttendance(snap: ClinicSnapshot) {
  return snap.attendance || [];
}

export function mergeSnapshots(snapshots: ClinicSnapshot[]): ClinicSnapshot {
  const merged: ClinicSnapshot = {
    centerId: snapshots[0]?.centerId || '',
    organizationId: snapshots[0]?.organizationId || snapshots[0]?.centerId || '',
    cases: [],
    expenses: [],
    bookings: [],
    clientsRegistry: [],
    doctors: [],
    inventoryItems: [],
    attendance: [],
  };

  for (const s of snapshots) {
    merged.cases.push(...(s.cases || []));
    merged.expenses.push(...(s.expenses || []));
    merged.bookings.push(...(s.bookings || []));
    merged.clientsRegistry.push(...(s.clientsRegistry || []));
    merged.doctors.push(...(s.doctors || []));
    merged.inventoryItems.push(...(s.inventoryItems || []));
    merged.attendance.push(...(s.attendance || []));
    if (s.centerId) merged.centerId = s.centerId;
    if (s.organizationId) merged.organizationId = s.organizationId;
  }
  return merged;
}

export function aggregateDailyBranchSummary(snap: ClinicSnapshot, branchId: string, businessDate: string) {
  const cases = contract.filterByBranch(getCases(snap), branchId).filter((c) => c.date === businessDate);
  const billable = cases.filter(contract.isBillableCase);
  const expenses = contract
    .filterByBranch(getExpenses(snap), branchId)
    .filter((e) => e.date === businessDate && contract.isExpensePaid(e));
  const bookings = contract.filterByBranch(getBookings(snap), branchId).filter((b) => b.date === businessDate);
  const revenue = contract.sum(billable, (c) => Number(c.total) || 0);
  const expTotal = contract.sum(expenses, (e) => Number(e.amount) || 0);

  return {
    schemaVersion: contract.SCHEMA_VERSION,
    organizationId: snap.organizationId || snap.centerId,
    branchId,
    businessDate,
    revenue,
    expenses: expTotal,
    netRevenue: revenue - expTotal,
    casesCount: cases.length,
    billableCasesCount: billable.length,
    appointmentsCount: bookings.length,
    customersCount: getClients(snap).length,
    newCustomersCount: 0,
    cashAmount: contract.sum(billable, (c) => Number(c.cash) || 0),
    cardAmount: contract.sum(billable, (c) => Number(c.card) || 0),
    transferAmount: 0,
    otherPaymentAmount: 0,
    discountAmount: contract.sum(billable, (c) => Number(c.discountAmt) || 0),
    taxAmount: contract.sum(billable, (c) => Number(c.vat) || 0),
    employeesPresent: 0,
    employeesAbsent: 0,
    sourceRevision: `drive-${businessDate}`,
  };
}

export function aggregateDashboard(snap: ClinicSnapshot, branches: BranchInfo[]) {
  const businessDate = contract.todayISO();
  const branchList = branches.length ? branches : [{ id: 'BR-MAIN', name: 'الفرع الرئيسي' }];

  const totals = {
    revenue: 0,
    expenses: 0,
    netRevenue: 0,
    casesCount: 0,
    billableCasesCount: 0,
    appointmentsCount: 0,
    newCustomersCount: 0,
    cashAmount: 0,
    cardAmount: 0,
    discountAmount: 0,
    taxAmount: 0,
  };
  const branchRanking: Array<{ branchId: string; name: string; revenue: number }> = [];

  branchList.forEach((b) => {
    const s = aggregateDailyBranchSummary(snap, b.id, businessDate);
    totals.revenue += s.revenue;
    totals.expenses += s.expenses;
    totals.netRevenue += s.netRevenue;
    totals.casesCount += s.casesCount;
    totals.billableCasesCount += s.billableCasesCount;
    totals.appointmentsCount += s.appointmentsCount;
    totals.cashAmount += s.cashAmount;
    totals.cardAmount += s.cardAmount;
    totals.discountAmount += s.discountAmount;
    totals.taxAmount += s.taxAmount;
    branchRanking.push({ branchId: b.id, name: b.name, revenue: s.revenue });
  });

  const days7: Array<{ date: string; revenue: number }> = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const ds = d.toISOString().slice(0, 10);
    let rev = 0;
    branchList.forEach((b) => {
      rev += aggregateDailyBranchSummary(snap, b.id, ds).revenue;
    });
    days7.push({ date: ds, revenue: rev });
  }

  return {
    schemaVersion: contract.SCHEMA_VERSION,
    businessDate,
    ...totals,
    transferAmount: 0,
    otherPaymentAmount: 0,
    revenueLast7Days: days7,
    revenueLast30Days: days7,
    branchRanking: branchRanking.sort((a, b) => b.revenue - a.revenue),
    alerts: [],
    syncHealth: { status: 'drive', lastReportAt: new Date().toISOString() },
    organizationId: snap.organizationId || snap.centerId,
  };
}

export function aggregateRevenue(snap: ClinicSnapshot, branchId?: string, branches: BranchInfo[] = []) {
  const businessDate = contract.todayISO();
  const branchList = branchId
    ? branches.filter((b) => b.id === branchId)
    : branches.length
      ? branches
      : [{ id: 'BR-MAIN', name: 'الفرع الرئيسي' }];

  let revenue = 0;
  let expenses = 0;
  let cashAmount = 0;
  let cardAmount = 0;
  let discountAmount = 0;
  let taxAmount = 0;

  branchList.forEach((b) => {
    const s = aggregateDailyBranchSummary(snap, b.id, businessDate);
    revenue += s.revenue;
    expenses += s.expenses;
    cashAmount += s.cashAmount;
    cardAmount += s.cardAmount;
    discountAmount += s.discountAmount;
    taxAmount += s.taxAmount;
  });

  return {
    schemaVersion: contract.SCHEMA_VERSION,
    businessDate,
    revenue,
    expenses,
    netRevenue: revenue - expenses,
    netProfit: revenue - expenses,
    cashAmount,
    cardAmount,
    discounts: discountAmount,
    discountAmount,
    taxAmount,
    transferAmount: 0,
    otherPaymentAmount: 0,
  };
}

export function aggregateCustomers(snap: ClinicSnapshot, branchId?: string) {
  const clients = contract.filterByBranch(getClients(snap), branchId);
  const cases = contract.filterByBranch(getCases(snap), branchId);
  const today = contract.todayISO();
  const monthStart = today.slice(0, 7) + '-01';

  const clientIdsWithCases = new Set(cases.map((c) => String(c.clientId || c.client || '')).filter(Boolean));
  const newThisMonth = clients.filter((c) => {
    const created = String(c.createdAt || c.date || '').slice(0, 10);
    return created >= monthStart;
  });

  const visitCounts = new Map<string, number>();
  cases.forEach((c) => {
    const id = String(c.clientId || c.client || '');
    if (!id) return;
    visitCounts.set(id, (visitCounts.get(id) || 0) + 1);
  });

  let active = 0;
  let inactive = 0;
  visitCounts.forEach((count) => {
    if (count >= 2) active += 1;
    else inactive += 1;
  });

  const avgVisits =
    clients.length > 0 ? Math.round((cases.length / clients.length) * 10) / 10 : 0;

  return {
    schemaVersion: contract.SCHEMA_VERSION,
    totalCustomers: clients.length,
    newCustomers: newThisMonth.length,
    returningCustomers: active,
    activeCustomers: clientIdsWithCases.size,
    inactiveCustomers: Math.max(0, clients.length - clientIdsWithCases.size),
    avgVisitsPerCustomer: avgVisits,
  };
}

export function aggregateSessions(snap: ClinicSnapshot, branchId?: string) {
  const today = contract.todayISO();
  const cases = contract.filterByBranch(getCases(snap), branchId).filter((c) => c.date === today);
  const billable = cases.filter(contract.isBillableCase);
  const cancelled = cases.filter((c) => c.status === 'cancelled' || c.cancelled);
  const noShow = cases.filter((c) => c.status === 'no_show' || c.noShow);
  const completed = cases.filter((c) => !cancelled.includes(c) && !noShow.includes(c));
  const revenue = contract.sum(billable, (c) => Number(c.total) || 0);

  return {
    schemaVersion: contract.SCHEMA_VERSION,
    todaySessions: cases.length,
    completed: completed.length,
    cancelled: cancelled.length,
    noShow: noShow.length,
    avgRevenuePerSession: billable.length ? Math.round(revenue / billable.length) : 0,
  };
}

export function aggregateAppointments(snap: ClinicSnapshot, branchId?: string) {
  const today = contract.todayISO();
  const bookings = contract.filterByBranch(getBookings(snap), branchId).filter((b) => b.date === today);
  const confirmed = bookings.filter((b) => b.status === 'confirmed' || !b.status);
  const cancelled = bookings.filter((b) => b.status === 'cancelled');
  const pending = bookings.filter((b) => b.status === 'pending');

  return {
    schemaVersion: contract.SCHEMA_VERSION,
    todayAppointments: bookings.length,
    confirmed: confirmed.length,
    cancelled: cancelled.length,
    pending: pending.length,
    totalBookings: getBookings(snap).length,
  };
}

export function aggregateEmployees(snap: ClinicSnapshot, branchId?: string) {
  const doctors = contract.filterByBranch(getEmployees(snap), branchId);
  const attendance = contract.filterByBranch(getAttendance(snap), branchId);
  const today = contract.todayISO();
  const todayAttendance = attendance.filter((a) => a.date === today);
  const present = todayAttendance.filter((a) => a.status === 'present' || a.present);
  const absent = todayAttendance.filter((a) => a.status === 'absent' || a.absent);

  return {
    schemaVersion: contract.SCHEMA_VERSION,
    totalEmployees: doctors.length,
    activeEmployees: doctors.filter((d) => d.active !== false).length,
    presentToday: present.length,
    absentToday: absent.length,
    onLeave: doctors.filter((d) => d.onLeave).length,
  };
}

export function aggregateInventory(snap: ClinicSnapshot, branchId?: string) {
  const items = contract.filterByBranch(getInventoryItems(snap), branchId).filter((i) => i && i.active !== false);
  let low = 0;
  let out = 0;
  let value = 0;
  const critical: Array<{ id: string; name: string; stock: number; reorder: number }> = [];

  items.forEach((item) => {
    const stock = Number(item.stockPieces) || 0;
    const reorder = Number(item.reorderPieces) || 0;
    const price = Number(item.lastPrice || item.unitCost) || 0;
    value += stock * price;
    if (stock <= 0) {
      out += 1;
      critical.push({ id: String(item.id), name: String(item.name || ''), stock, reorder });
    } else if (stock <= reorder) {
      low += 1;
      critical.push({ id: String(item.id), name: String(item.name || ''), stock, reorder });
    }
  });

  return {
    schemaVersion: contract.SCHEMA_VERSION,
    branchId: branchId || 'ALL',
    totalItems: items.length,
    lowStockCount: low,
    outOfStockCount: out,
    inventoryValue: value,
    criticalItems: critical.slice(0, 20),
  };
}

export function buildAlerts(snap: ClinicSnapshot, branches: BranchInfo[]) {
  const alerts: Array<{ message: string; severity: string; created_at: string }> = [];
  const now = new Date().toISOString();

  branches.forEach((b) => {
    const inv = aggregateInventory(snap, b.id);
    if (inv.outOfStockCount > 0) {
      alerts.push({
        message: `${b.name}: ${inv.outOfStockCount} صنف نفد من المخزون`,
        severity: 'warning',
        created_at: now,
      });
    }
    if (inv.lowStockCount > 0) {
      alerts.push({
        message: `${b.name}: ${inv.lowStockCount} صنف مخزون منخفض`,
        severity: 'info',
        created_at: now,
      });
    }
  });

  return alerts;
}
