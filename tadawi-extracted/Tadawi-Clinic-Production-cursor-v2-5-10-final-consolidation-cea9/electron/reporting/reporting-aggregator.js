'use strict';

const contract = require('./reporting-contract');

/**
 * Read-only aggregation from in-memory / hydrated snapshot (renderer globals or hydrate payload).
 * Does NOT mutate SQLite or operational stores.
 */
function createReportingAggregator(snapshot) {
  const snap = snapshot || {};

  function getCases() {
    return Array.isArray(snap.cases) ? snap.cases : [];
  }

  function getExpenses() {
    return Array.isArray(snap.expenses) ? snap.expenses : [];
  }

  function getBookings() {
    return Array.isArray(snap.bookings) ? snap.bookings : [];
  }

  function getClients() {
    return Array.isArray(snap.clientsRegistry) ? snap.clientsRegistry : [];
  }

  function getEmployees() {
    return Array.isArray(snap.doctors) ? snap.doctors : [];
  }

  function getInventoryItems() {
    return Array.isArray(snap.inventoryItems) ? snap.inventoryItems : [];
  }

  function getAttendance() {
    return Array.isArray(snap.attendance) ? snap.attendance : [];
  }

  function aggregateDailyBranchSummary(branchId, businessDate) {
    const cases = contract.filterByBranch(getCases(), branchId).filter((c) => c.date === businessDate);
    const billable = cases.filter(contract.isBillableCase);
    const expenses = contract.filterByBranch(getExpenses(), branchId)
      .filter((e) => e.date === businessDate && contract.isExpensePaid(e));
    const bookings = contract.filterByBranch(getBookings(), branchId).filter((b) => b.date === businessDate);
    const revenue = contract.sum(billable, (c) => Number(c.total) || 0);
    const expTotal = contract.sum(expenses, (e) => Number(e.amount) || 0);

    return {
      schemaVersion: contract.SCHEMA_VERSION,
      organizationId: snap.centerId || snap.organizationId || '',
      branchId,
      businessDate,
      revenue,
      expenses: expTotal,
      netRevenue: revenue - expTotal,
      casesCount: cases.length,
      billableCasesCount: billable.length,
      appointmentsCount: bookings.length,
      customersCount: getClients().filter((c) => contract.filterByBranch([c], branchId).length).length,
      newCustomersCount: 0,
      cashAmount: contract.sum(billable, (c) => Number(c.cash) || 0),
      cardAmount: contract.sum(billable, (c) => Number(c.card) || 0),
      transferAmount: 0,
      otherPaymentAmount: 0,
      discountAmount: contract.sum(billable, (c) => Number(c.discountAmt) || 0),
      taxAmount: contract.sum(billable, (c) => Number(c.vat) || 0),
      employeesPresent: 0,
      employeesAbsent: 0,
      sourceRevision: `agg-${businessDate}-${Date.now()}`,
    };
  }

  function aggregateDashboard(organizationId, branches) {
    const businessDate = contract.todayISO();
    const branchList = branches || [];
    let totals = {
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
    const branchRanking = [];

    branchList.forEach((b) => {
      const s = aggregateDailyBranchSummary(b.id, businessDate);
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

    const days7 = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const ds = d.toISOString().slice(0, 10);
      let rev = 0;
      branchList.forEach((b) => {
        rev += aggregateDailyBranchSummary(b.id, ds).revenue;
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
      syncHealth: { status: 'healthy', lastReportAt: new Date().toISOString() },
      organizationId,
    };
  }

  function aggregateInventory(branchId) {
    const items = contract.filterByBranch(getInventoryItems(), branchId).filter((i) => i && i.active !== false);
    let low = 0;
    let out = 0;
    let value = 0;
    const critical = [];
    items.forEach((item) => {
      const stock = Number(item.stockPieces) || 0;
      const reorder = Number(item.reorderPieces) || 0;
      const price = Number(item.lastPrice || item.unitCost) || 0;
      value += stock * price;
      if (stock <= 0) {
        out += 1;
        critical.push({ id: item.id, name: item.name, stock, reorder });
      } else if (stock <= reorder) {
        low += 1;
        critical.push({ id: item.id, name: item.name, stock, reorder });
      }
    });
    return {
      schemaVersion: contract.SCHEMA_VERSION,
      branchId,
      totalItems: items.length,
      lowStockCount: low,
      outOfStockCount: out,
      inventoryValue: value,
      criticalItems: critical.slice(0, 20),
    };
  }

  return {
    aggregateDailyBranchSummary,
    aggregateDashboard,
    aggregateInventory,
  };
}

module.exports = { createReportingAggregator };
