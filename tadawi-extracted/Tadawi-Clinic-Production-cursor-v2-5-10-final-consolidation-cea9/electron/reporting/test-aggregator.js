'use strict';

const { createReportingAggregator } = require('./reporting-aggregator');
const assert = require('assert');

const snapshot = {
  centerId: 'ORG-TEST',
  cases: [
    { id: '1', date: new Date().toISOString().slice(0, 10), branchId: 'BR-MAIN', total: 100, cash: 40, card: 60 },
    { id: '2', date: new Date().toISOString().slice(0, 10), branchId: 'BR02', total: 50, cash: 50, card: 0 },
    { id: '3', date: new Date().toISOString().slice(0, 10), branchId: 'BR-MAIN', excludeFromFinancials: true, total: 0 },
  ],
  expenses: [
    { date: new Date().toISOString().slice(0, 10), branchId: 'BR-MAIN', amount: 20, payStatus: 'paid' },
  ],
  bookings: [],
  clientsRegistry: [],
  doctors: [],
  inventoryItems: [{ id: 'i1', branchId: 'BR-MAIN', active: true, stockPieces: 5, reorderPieces: 100, name: 'cups' }],
};

const agg = createReportingAggregator(snapshot);
const today = new Date().toISOString().slice(0, 10);
const main = agg.aggregateDailyBranchSummary('BR-MAIN', today);
assert.equal(main.revenue, 100);
assert.equal(main.expenses, 20);
assert.equal(main.netRevenue, 80);
assert.equal(main.casesCount, 2);

const b2 = agg.aggregateDailyBranchSummary('BR02', today);
assert.equal(b2.revenue, 50);

const dash = agg.aggregateDashboard('ORG-TEST', [{ id: 'BR-MAIN', name: 'A' }, { id: 'BR02', name: 'B' }]);
assert.equal(dash.revenue, 150);

const inv = agg.aggregateInventory('BR-MAIN');
assert.equal(inv.lowStockCount, 1);

console.log('Windows publisher aggregator: PASS');
