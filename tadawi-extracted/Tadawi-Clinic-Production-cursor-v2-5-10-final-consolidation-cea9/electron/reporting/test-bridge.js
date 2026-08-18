'use strict';

const reportingBridge = require('./reporting-bridge');

const mockService = {
  hydrate: () => ({
    ok: true,
    data: {
      __tdw_meta__: { centerId: 'ORG-TEST', organizationId: 'ORG-TEST' },
      cases: [{ date: new Date().toISOString().slice(0, 10), branchId: 'BR-MAIN', total: 10, cash: 10 }],
      expenses: [],
      bookings: [],
      inventoryItems: [],
    },
  }),
};

process.env.TADAWI_OWNER_REPORTING_DISABLED = '1';
reportingBridge.init(mockService);
const status = reportingBridge.getStatus();
if (!status.enabled) {
  console.log('reporting-bridge: PASS (disabled mode ok)');
  process.exit(0);
}
console.error('expected disabled');
process.exit(1);
