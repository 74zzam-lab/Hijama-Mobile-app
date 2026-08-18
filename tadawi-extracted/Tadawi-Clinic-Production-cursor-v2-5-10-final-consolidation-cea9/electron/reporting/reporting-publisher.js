'use strict';

const https = require('https');
const http = require('http');
const { URL } = require('url');
const contract = require('./reporting-contract');
const { createReportingAggregator } = require('./reporting-aggregator');

const DEFAULT_QUEUE_MAX = 100;
const PUBLISH_INTERVAL_MS = 120000;

/**
 * Reporting publisher — downstream only. Failures never throw to operational path.
 */
function createReportingPublisher(options) {
  options = options || {};
  const queue = [];
  let timer = null;
  let inflight = false;

  function enqueue(item) {
    queue.push({ ...item, attempts: 0, createdAt: Date.now() });
    if (queue.length > DEFAULT_QUEUE_MAX) queue.shift();
  }

  function postJson(url, headers, body) {
    return new Promise((resolve, reject) => {
      const u = new URL(url);
      const data = JSON.stringify(body);
      const lib = u.protocol === 'https:' ? https : http;
      const req = lib.request(
        {
          hostname: u.hostname,
          port: u.port || (u.protocol === 'https:' ? 443 : 80),
          path: u.pathname + u.search,
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(data),
            ...headers,
          },
          timeout: 30000,
        },
        (res) => {
          let raw = '';
          res.on('data', (c) => { raw += c; });
          res.on('end', () => {
            try {
              resolve({ status: res.statusCode, body: JSON.parse(raw || '{}') });
            } catch {
              resolve({ status: res.statusCode, body: { ok: false } });
            }
          });
        },
      );
      req.on('error', reject);
      req.on('timeout', () => req.destroy(new Error('timeout')));
      req.write(data);
      req.end();
    });
  }

  async function flushQueue() {
    if (inflight || !queue.length) return { ok: true, flushed: 0 };
    inflight = true;
    let flushed = 0;
    try {
      const apiUrl = options.apiUrl || process.env.TADAWI_OWNER_API_URL || 'http://localhost:3780/api/v1/publisher/snapshot';
      const apiKey = options.apiKey || process.env.TADAWI_PUBLISHER_KEY || '';
      if (!apiKey) return { ok: false, error: 'no_publisher_key' };

      while (queue.length) {
        const item = queue[0];
        try {
          const res = await postJson(apiUrl, { 'x-publisher-key': apiKey }, item.payload);
          if (res.status >= 200 && res.status < 300 && res.body?.ok) {
            queue.shift();
            flushed += 1;
          } else {
            item.attempts += 1;
            if (item.attempts >= 8) queue.shift();
            break;
          }
        } catch (err) {
          item.attempts += 1;
          if (item.attempts >= 8) queue.shift();
          break;
        }
      }
      return { ok: true, flushed, pending: queue.length };
    } finally {
      inflight = false;
    }
  }

  async function publishFromSnapshot(snapshot, meta) {
    meta = meta || {};
    try {
      const branches = meta.branches || [{ id: meta.branchId || 'BR-MAIN', name: 'Main' }];
      const aggregator = createReportingAggregator(snapshot);
      const businessDate = contract.todayISO();
      const orgId = snapshot.centerId || snapshot.organizationId || meta.organizationId;

      for (const branch of branches) {
        const daily = aggregator.aggregateDailyBranchSummary(branch.id, businessDate);
        daily.organizationId = orgId;
        enqueue({
          payload: {
            organizationId: orgId,
            branchId: branch.id,
            reportType: contract.REPORT_TYPES.DAILY_SUMMARY,
            businessDate,
            payload: daily,
          },
        });

        const inv = aggregator.aggregateInventory(branch.id);
        enqueue({
          payload: {
            organizationId: orgId,
            branchId: branch.id,
            reportType: contract.REPORT_TYPES.INVENTORY,
            businessDate,
            payload: inv,
          },
        });
      }

      const dashboard = aggregator.aggregateDashboard(orgId, branches);
      enqueue({
        payload: {
          organizationId: orgId,
          reportType: contract.REPORT_TYPES.DASHBOARD,
          businessDate,
          payload: dashboard,
        },
      });

      return await flushQueue();
    } catch (err) {
      return { ok: false, error: String(err.message || err), downstream: true };
    }
  }

  function startPeriodic() {
    if (timer) return;
    timer = setInterval(() => {
      flushQueue().catch(() => {});
    }, options.intervalMs || PUBLISH_INTERVAL_MS);
  }

  function stopPeriodic() {
    if (timer) clearInterval(timer);
    timer = null;
  }

  return {
    enqueue,
    flushQueue,
    publishFromSnapshot,
    startPeriodic,
    stopPeriodic,
    getQueueLength: () => queue.length,
    OUTBOX_EVENT_TYPE: contract.OUTBOX_EVENT_TYPE,
  };
}

module.exports = { createReportingPublisher, createReportingAggregator };
