'use strict';

/**
 * Bridges SQLite hydrate → reporting publisher (downstream, non-blocking).
 */
const { createReportingPublisher } = require('./reporting-publisher');

let publisher = null;
let dbService = null;
let debounceTimer = null;
const DEBOUNCE_MS = 3000;

function readMetaFromKv(data) {
  const meta = data?.__tdw_meta__ || data?.meta || {};
  return {
    centerId: meta.centerId || process.env.TADAWI_CENTER_ID || '',
    organizationId: meta.organizationId || meta.centerId || '',
  };
}

function readBranches(data) {
  const lic = data?.commercial_license_data_v2 || data?.license || null;
  if (lic?.branches && Array.isArray(lic.branches)) {
    return lic.branches.map((b) => ({ id: b.id || b.branchId, name: b.name || b.id }));
  }
  const branchIds = new Set();
  ['cases', 'clientsRegistry', 'bookings', 'doctors', 'expenses'].forEach((k) => {
    const arr = data[k];
    if (!Array.isArray(arr)) return;
    arr.forEach((r) => {
      if (r?.branchId) branchIds.add(r.branchId);
    });
  });
  if (!branchIds.size) branchIds.add('BR-MAIN');
  return [...branchIds].map((id) => ({ id, name: id }));
}

function buildSnapshot(hydrateResult) {
  const data = hydrateResult?.data || {};
  const meta = readMetaFromKv(data);
  const inventoryItems = data.inventoryItems || [];
  return {
    ...data,
    centerId: meta.centerId,
    organizationId: meta.organizationId,
    inventoryItems,
  };
}

function init(service) {
  dbService = service;
  if (process.env.TADAWI_OWNER_REPORTING_DISABLED === '1') return null;
  publisher = createReportingPublisher({
    apiUrl: process.env.TADAWI_OWNER_API_URL,
    apiKey: process.env.TADAWI_PUBLISHER_KEY,
    intervalMs: Number(process.env.TADAWI_REPORTING_INTERVAL_MS || 120000),
  });
  publisher.startPeriodic();
  return publisher;
}

function schedulePublish(reason) {
  if (!publisher || !dbService) return;
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    try {
      const hydrated = dbService.hydrate();
      if (!hydrated?.ok) return;
      const snapshot = buildSnapshot(hydrated);
      const branches = readBranches(hydrated.data || {});
      if (!snapshot.centerId && !snapshot.organizationId) return;
      publisher.publishFromSnapshot(snapshot, {
        organizationId: snapshot.organizationId || snapshot.centerId,
        branches,
        reason: reason || 'scheduled',
      }).catch(() => {});
    } catch {
      /* downstream — never throw */
    }
  }, DEBOUNCE_MS);
}

async function publishNow() {
  if (!publisher || !dbService) return { ok: false, error: 'not_initialized' };
  const hydrated = dbService.hydrate();
  const snapshot = buildSnapshot(hydrated);
  const branches = readBranches(hydrated.data || {});
  return publisher.publishFromSnapshot(snapshot, {
    organizationId: snapshot.organizationId || snapshot.centerId,
    branches,
    reason: 'manual',
  });
}

function getStatus() {
  return {
    enabled: !!publisher,
    queueLength: publisher?.getQueueLength?.() || 0,
    apiUrl: process.env.TADAWI_OWNER_API_URL || '',
  };
}

module.exports = { init, schedulePublish, publishNow, getStatus };
