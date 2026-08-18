# Windows Reporting Publisher

Module: `electron/reporting/` in Tadawi Windows source.

## Files

| File | Role |
|------|------|
| `reporting-contract.js` | Metric helpers, schema version, outbox event type |
| `reporting-aggregator.js` | Read-only aggregation from snapshot |
| `reporting-publisher.js` | HTTPS upload + retry queue |
| `test-aggregator.js` | Node unit test |

## Environment

```
TADAWI_OWNER_API_URL=http://localhost:3780/api/v1/publisher/snapshot
TADAWI_PUBLISHER_KEY=<publisher-key-from-seed>
```

## Usage (main process)

```javascript
const { createReportingPublisher } = require('./electron/reporting/reporting-publisher');
const publisher = createReportingPublisher({ apiUrl, apiKey });
publisher.startPeriodic();
// After operational commit / hydrate:
publisher.publishFromSnapshot(hydratePayload, { branches, organizationId });
```

Failures are downstream — never block SQLite transactions.

## Outbox event type

`REPORT_SNAPSHOT_PUBLISH` — separate from operational sync outbox.
