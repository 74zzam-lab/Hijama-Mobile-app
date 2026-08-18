#!/usr/bin/env node
'use strict';

/**
 * Simulates Windows publisher → Cloud → Owner read path.
 */
const API = process.env.API_URL || 'http://localhost:3780';
const PUBLISHER_KEY = process.env.TADAWI_PUBLISHER_KEY || 'demo-publisher-key-change-in-production';
const ORG = process.env.DEMO_ORG_ID || 'NJR-CLINIC-DEMO0001';

const { createReportingAggregator } = require('../../tadawi-extracted/Tadawi-Clinic-Production-cursor-v2-5-10-final-consolidation-cea9/electron/reporting/reporting-aggregator');

const today = new Date().toISOString().slice(0, 10);
const snapshot = {
  centerId: ORG,
  organizationId: ORG,
  cases: [
    { id: '1', date: today, branchId: 'BR-MAIN', total: 250, cash: 100, card: 150 },
    { id: '2', date: today, branchId: 'BR02', total: 180, cash: 180, card: 0 },
  ],
  expenses: [{ date: today, branchId: 'BR-MAIN', amount: 30, payStatus: 'paid' }],
  bookings: [{ date: today, branchId: 'BR-MAIN', status: 'pending' }],
  clientsRegistry: [],
  doctors: [],
  inventoryItems: [{ id: 'i1', branchId: 'BR-MAIN', active: true, stockPieces: 0, reorderPieces: 10, name: 'cups' }],
};

const agg = createReportingAggregator(snapshot);
const branches = [{ id: 'BR-MAIN', name: 'A' }, { id: 'BR02', name: 'B' }];
const dailyMain = agg.aggregateDailyBranchSummary('BR-MAIN', today);
const dailyB = agg.aggregateDailyBranchSummary('BR02', today);
const dashboard = agg.aggregateDashboard(ORG, branches);

async function post(body) {
  const res = await fetch(`${API}/api/v1/publisher/snapshot`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-publisher-key': PUBLISHER_KEY },
    body: JSON.stringify(body),
  });
  return res.json();
}

async function main() {
  console.log('Publishing branch summaries...');
  await post({ reportType: 'daily_summary', branchId: 'BR-MAIN', businessDate: today, payload: dailyMain });
  await post({ reportType: 'daily_summary', branchId: 'BR02', businessDate: today, payload: dailyB });
  await post({ reportType: 'dashboard', businessDate: today, payload: dashboard });
  await post({ reportType: 'inventory', branchId: 'BR-MAIN', payload: agg.aggregateInventory('BR-MAIN') });

  const login = await fetch(`${API}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'demo.owner', password: 'demo-owner-dev-only' }),
  }).then((r) => r.json());

  if (!login.ok) throw new Error('login failed');
  const token = login.data.accessToken;

  const dash = await fetch(`${API}/api/v1/dashboard`, {
    headers: { Authorization: `Bearer ${token}` },
  }).then((r) => r.json());

  console.log('Dashboard revenue after publish:', dash.data?.revenue);
  if (Number(dash.data?.revenue) < 400) throw new Error('revenue mismatch');
  console.log('ROUNDTRIP PASS');
}

main().catch((e) => {
  console.error('ROUNDTRIP FAIL', e.message);
  process.exit(1);
});
