# Reporting Definitions — Tadawi Owner Mobile V1

**Stage:** 1 — Reporting contract  
**Baseline:** Windows Tadawi v2.5.10 (`Tadawi-Clinic-Production-cursor-v2-5-10-final-consolidation-cea9`)  
**Document date:** 2026-08-18  
**Schema version:** `1` (all snapshots and API `meta.schemaVersion`)

This document is the **single authoritative contract** for how financial and operational metrics are calculated for Owner Mobile V1. Windows Reporting Publisher, Cloud API, and Mobile **must not reinterpret** these metrics independently.

**Related:** `docs/mobile-owner/CURRENT-WINDOWS-ARCHITECTURE.md`

---

## 1. Principles

| Rule | Description |
|------|-------------|
| **P1 — Windows calculates** | Aggregates are produced by Windows publisher (or recomputed server-side using **identical** logic). Mobile never sums raw case rows. |
| **P2 — Billable filter** | All revenue/session financial metrics use `isBillableCase` unless explicitly labeled *gross cases*. |
| **P3 — Branch scope** | Every aggregate is computed over records matching branch filter (see §2). |
| **P4 — Business date** | Case/expense dates are `YYYY-MM-DD` strings (`case.date`, `expense.date`). No timezone shift in filters — use `parseISODateLocal` semantics. |
| **P5 — Paid expenses only** | Expense totals use `isExpensePaid` unless labeled *pending expenses*. |
| **P6 — Currency** | SAR (﷼). All amounts are numbers; display formatting is client-side. |
| **P7 — Eventually consistent** | Snapshots carry `generatedAt`; mobile shows staleness — not live operational state. |

---

## 2. Global Filters

### 2.1 Branch filter

| Filter value | Records included | Windows equivalent |
|--------------|------------------|-------------------|
| `ALL` | All branches in organization | `BranchScope.isAggregateBranchView()` + `filterForActiveView` returns all |
| `BR-MAIN`, `BR02`, … | `record.branchId === branchId` (legacy resolved via `LegacyBranchMigration`) | `BranchScope.filterByBranch` |

**Publisher rule:** When aggregating `ALL`, sum per-branch snapshots or filter in-memory **before** sum — results must match sum of branch snapshots.

**Attendance:** No `branch_id` on attendance rows — scope via `employees[employeeId].branchId`.

### 2.2 Billable case (`isBillableCase`)

Source: `migration/migration-finance.js`

```javascript
function isBillableCase(c) {
  if (!c) return false;
  if (c.excludeFromFinancials || c.migrationStub || c.financialPending) return false;
  if ((Number(c.total) || 0) <= 0 && (Number(c.cash) || 0) <= 0 && (Number(c.card) || 0) <= 0) return false;
  return true;
}
```

| Flag / field | Effect |
|--------------|--------|
| `excludeFromFinancials` | Excluded |
| `migrationStub` | Excluded |
| `financialPending` | Excluded |
| `total`, `cash`, `card` all ≤ 0 | Excluded |

**Gross case count** = all cases in scope (includes non-billable). **Billable case count** = after `isBillableCase`.

### 2.3 Date range presets

All ranges use **inclusive** `startDate` and `endDate` (`YYYY-MM-DD`).

| Preset | `startDate` | `endDate` |
|--------|-------------|-----------|
| `today` | Local today | Local today |
| `yesterday` | Today − 1 day | Today − 1 day |
| `last_7_days` | Today − 6 days | Today |
| `last_30_days` | Today − 29 days | Today |
| `this_month` | 1st of current month | Today |
| `last_month` | 1st of previous month | Last day of previous month |
| `custom` | User `from` | User `to` |

**Month/year reports** (Windows `getRepFilteredCases`): filter by `record.date` month/year using local parse — not `Date` timezone rollover (`parseISODateLocal` in `index.html`).

### 2.4 Tax invoice subset (`isTaxInvoiceCase`)

Source: `cupping-simplified-tax-invoice.js`

```javascript
function isTaxInvoiceCase(c) {
  return !!(c && (c.isTaxInvoice || c.taxInvoiceIssued));
}
```

Used for **dashboard VAT KPI** and VAT report — not for all revenue tax fields.

---

## 3. Financial Metrics

### 3.1 Revenue (`revenue`)

| Property | Value |
|----------|-------|
| **Definition** | Sum of `case.total` over **billable** cases in period + branch scope |
| **Windows refs** | `refreshDashboard`, `generateMonthlyReport`, `renderDashRevenueWeek` |
| **Cloud field** | `daily_branch_summary.revenue`, `revenue-report.grossRevenue` |
| **Notes** | `total` is post-discount invoice total (inclusive pricing model) |

### 3.2 Gross revenue before discounts (`grossRevenue`)

| Property | Value |
|----------|-------|
| **Definition** | `revenue + discounts` (profitability report) |
| **Windows ref** | `calcProfitabilityMetrics` — `grossRevenue = revenue + discounts` |
| **Cloud field** | `revenue-report.grossRevenue` |
| **V1 dashboard** | Optional; primary KPI uses `revenue` |

### 3.3 Discounts (`discounts` / `discountAmount`)

| Property | Value |
|----------|-------|
| **Definition** | Sum of `case.discountAmt` over billable cases in period |
| **Windows ref** | `calcProfitabilityMetrics`, case save (`discountType`, `discountVal`, `discountAmt`) |
| **Cloud field** | `daily_branch_summary.discountAmount` |

### 3.4 VAT / Tax (`taxAmount`)

| Property | Value |
|----------|-------|
| **Definition (reports)** | Sum of `case.vat` over billable cases in period |
| **Definition (dashboard VAT KPI)** | Sum of `case.vat` over billable cases where `isTaxInvoiceCase(c)` **only** |
| **Windows refs** | `refreshDashboard` (tax invoice subset), `generateMonthlyReport`, Z-report |
| **Cloud field** | `daily_branch_summary.taxAmount` |
| **Publisher rule** | Store **full** `taxAmount` (all billable VAT); dashboard may request `taxAmountTaxInvoicesOnly` in snapshot meta if needed |

Default VAT rate from `settings.vatRate` (typically 15%). Case-level `vat` is authoritative for historical data.

### 3.5 Payment methods

| Metric | Definition | Source fields |
|--------|------------|---------------|
| `cashAmount` | Sum `case.cash` | Billable cases |
| `cardAmount` | Sum `case.card` | Billable cases |
| `transferAmount` | Sum payments where method is bank transfer | **V1:** 0 unless `case` carries transfer field; extend when Windows adds explicit transfer split |
| `otherPaymentAmount` | Residual if `total ≠ cash + card` | `total - cash - card` for billable cases where both defined |

**Card type** (`case.cardType`): normalized via `normalizeLegacyCardType` — used for bank fee calc, not for cash/card split.

### 3.6 Bank fees (`bankFees`)

| Property | Value |
|----------|-------|
| **Definition** | Per billable case with `card > 0`: `card * getBankRate(cardType) / 100` |
| **Rate source** | `settings.bankRates[cardType]` or POS bank schedule fallback (`getBankRate` in `index.html`) |
| **Windows refs** | `calcProfitabilityMetrics`, `printZReport`, `updateBankFee` |
| **Cloud field** | `revenue-report.bankFees` |
| **Not in dashboard net** | Dashboard `s-profit` does **not** subtract bank fees |

### 3.7 Returns (`returns`)

| Property | Value |
|----------|-------|
| **Definition** | Sum of `abs(case.total)` where `total < 0` OR `isReturn` OR `returnCase` |
| **Windows ref** | `calcProfitabilityMetrics` |
| **Cloud field** | `revenue-report.returns` |

### 3.8 Commissions (`commissions`)

| Property | Value |
|----------|-------|
| **Definition** | Sum of `case.commission` over billable cases in period |
| **Windows refs** | Monthly report, profitability, doctor report |
| **Cloud field** | `revenue-report.commissions`, employee summary |

### 3.9 Expenses (`expenses`)

| Property | Value |
|----------|-------|
| **Definition** | Sum of `expense.amount` where `isExpensePaid(e)` and `expense.date` in period |
| **Paid rule** | `!e.payStatus \|\| e.payStatus === 'paid'` (`isExpensePaid`) |
| **Unpaid** | `payStatus === 'pending'` for deferred/scheduled; not counted in totals |
| **Windows refs** | `refreshDashboard`, `printZReport`, `calcProfitabilityMetrics` |
| **Cloud field** | `daily_branch_summary.expenses` |

**Expense payment methods** (`payMethod`): `cash`, `card`, `deferred`, `scheduled` — affect paid status, not revenue payment split.

### 3.10 Net revenue (`netRevenue`) — **Owner dashboard primary**

| Property | Value |
|----------|-------|
| **Definition** | `revenue - expenses` (paid expenses in same period) |
| **Windows ref** | `refreshDashboard` — `profit = totalIncome - todayExp` |
| **Cloud field** | `daily_branch_summary.netRevenue` |
| **Does NOT include** | Bank fees, commissions, returns, payroll, material cost |

This is the **صافي اليوم** on Windows dashboard and thermal daily income net.

### 3.11 Net day (Z-report) (`netDay`)

| Property | Value |
|----------|-------|
| **Definition** | `revenue - bankFees - expenses` for **single calendar day** |
| **Windows ref** | `printZReport` — `netDay = totalIncome - totalFees - todayExp` |
| **Cloud field** | `revenue-report.netDay` |
| **Scope** | Today cases (not necessarily all billable filter on case count — Z-report uses `todayCases()` then sums `total`) |

**Note:** Z-report uses all `todayCases()` for counts; income sums use case `total` without re-filtering billable in Z-report code — publisher should use **billable** for consistency with dashboard.

### 3.12 Net profit (`netProfit`) — **Profitability report only**

| Property | Value |
|----------|-------|
| **Definition** | `revenue - returns - commissions - bankFees - taxes - expenses - payrollEst - materialCost` |
| **Windows ref** | `calcProfitabilityMetrics` in `cupping-production.js` |
| **Cloud field** | `revenue-report.netProfit` |
| **Period** | Typically calendar month |
| **Not used** | Dashboard KPI |

### 3.13 Material cost (`materialCost`)

| Property | Value |
|----------|-------|
| **Definition** | Sum over inventory movements in period where `delta < 0`: `abs(delta) * (item.lastPrice \|\| item.unitCost)` |
| **Source** | KV `inventoryMovements`, `inventoryItems` |
| **Windows ref** | `calcProfitabilityMetrics` |
| **Cloud field** | `revenue-report.materialCost` |

### 3.14 Operating vs other expenses

| Metric | Definition |
|--------|------------|
| `operatingCost` | Paid expenses in period where description matches `/تشغيل\|operating\|كهرب\|إيجار\|rent\|utility/i` |
| `otherExpenses` | `expTotal - operatingCost` |

---

## 4. Session / Case Metrics

Cases (`cases` / SQLite `visits`) represent **completed cupping sessions / POS invoices**. There is **no** separate `case.status` for completed/cancelled in operational data.

| Metric | Definition |
|--------|------------|
| `casesCount` | Count of cases in scope (all) |
| `billableCasesCount` | Count after `isBillableCase` |
| `sessionsToday` | `casesCount` where `date === businessDate` |
| `cupsCount` | Sum `case.cups` over billable cases (optional V1) |
| `avgRevenuePerSession` | `revenue / billableCasesCount` (0 if count 0) |
| `packageCasesCount` | Cases with `packageId` set |

**Cancelled / no-show sessions:** Not tracked on cases — use **appointment** metrics (§5). Mobile label "جلسات" = saved cases; "لم يحضر" = booking `absent` status.

### Revenue by dimension

| Dimension | Group key | Metric |
|-----------|-----------|--------|
| Branch | `case.branchId` | `revenue`, `billableCasesCount` |
| Doctor/employee | `case.doctorId` / `doctorName` | `revenue`, `billableCasesCount`, `commissions` |
| Service | `case.serviceType`, `packageName`, `extraServices` | `revenue` (top-N services) |

---

## 5. Appointment Metrics

Source: `bookings` / SQLite `appointments`

**Status normalization** (`normalizeBookingStatus`):

| Canonical | Aliases |
|-----------|---------|
| `pending` | default |
| `confirmed` | |
| `completed` | `done` |
| `absent` | `no_show`, `noshow` |
| `deferred` | |
| `cancelled` | `canceled` |

| Metric | Definition |
|--------|------------|
| `appointmentsCount` | Count in period + branch scope |
| `appointmentsToday` | `date === today` |
| `upcoming` | `date > today` AND status in `pending`, `confirmed`, `deferred` |
| `completedCount` | status `completed` |
| `cancelledCount` | status `cancelled` |
| `noShowCount` | status `absent` |

**Dashboard appointments KPI** (`s-appointments`): count of bookings where `b.date === today` — **all statuses**, not scoped through `getUiScopedRecords` in current code. Publisher should apply branch scope for mobile consistency.

---

## 6. Customer Metrics

Sources: `clientsRegistry` + `cases` (scoped)

| Metric | Definition |
|--------|------------|
| `totalCustomers` | Distinct client keys in scoped registry + clients inferred from cases |
| `activeCustomers` | Clients with visit in last `settings.clientOverdueDays` (default **75** days) |
| `inactiveCustomers` | Has visit history but `daysSinceLastVisit > clientOverdueDays` |
| `returningCustomers` | Clients with `visits.length > 1` in scoped map |
| `newCustomersCount` | Clients whose **first billable case date** in org equals business date (or `registry.createdAt` date with no prior visits) |
| `avgVisitsPerCustomer` | `totalVisits / customersWithVisits` |
| `topServices` | Top services by billable case count or revenue in period |

**Privacy:** Mobile V1 exposes counts and aggregates only — **no** `patientId`, phone, or clinical notes.

**Client map key:** `getClientMapKey(c)` — typically phone/fileNo/registry id composite (`index.html`).

---

## 7. Employee Metrics

Source: `doctors` (employees) + cases + attendance

| Metric | Definition |
|--------|------------|
| `activeEmployees` | `employee.active && !employee.terminated` |
| `attendanceToday.present` | Attendance records for today where `type` not `absent` |
| `attendanceToday.absent` | `type === 'absent'` |
| `attendanceToday.late` | `lateMinutes > 0` or policy warning |
| `casesHandled` | Billable cases in period with `doctorId === employee.id` |
| `revenueAttributed` | Sum `case.total` for those cases |
| `commissionTotal` | Sum `case.commission` |

### Payroll summary (`payrollNet` — conditional V1)

Source: `buildPayrollDoctorBlock` (`cupping-production.js`) — **runtime KV**, not SQLite payroll tables.

For employee `d`, month `m`, year `y`:

```
monthCases = billable cases where doctorId=d and month/year match
commission = sum(monthCases.commission)
otValue = (attendance OT hours + manual otRecords hours) * d.otRate
grossTotal = salary + housing + transport + commission + otValue + monthlyCommBonus
netTotal = grossTotal - deductions - insuranceDeduct
```

| Field | Source |
|-------|--------|
| Deductions | Absence days × `dayValue`, unpaid leave, late/short policy |
| `monthlyCommBonus` | `calcMonthlyCommissionBonus(d, monthCases)` |
| `insuranceDeduct` | `calcInsuranceDeduction(d)` |

**V1 recommendation:** Expose `payrollNet` only when publisher runs same functions; mark `payrollConfidence: 'runtime-kv'` in meta.

---

## 8. Inventory Metrics

Source: KV `inventoryItems`, `inventoryMovements` (branch-scoped items)

| Metric | Definition |
|--------|------------|
| `totalItems` | Active items count |
| `lowStockCount` | `stockPieces > 0 && stockPieces <= reorderPieces` |
| `outOfStockCount` | `stockPieces <= 0` |
| `inventoryValue` | Sum `stockPieces * (lastPrice \|\| unitCost)` per item |

**Status labels** (`getInventoryStatus`):

| Condition | Label |
|-----------|-------|
| `stock <= 0` | Out of stock |
| `stock <= reorderPieces` | Low (اطلب الآن) |
| `stock <= reorderPieces * 1.5` | Warning (منخفض) |
| else | Good |

**Critical items list:** Items where `stock <= reorderPieces` — id, name, sku, stock, reorder level (no supplier PII).

---

## 9. Device & Sync Metrics

| Metric | Definition |
|--------|------------|
| `lastSyncAt` | From device registry `lastSyncAt` / sync state `lastPushAt` / `lastSuccessfulSyncAt` |
| `lastSeenAt` | Device registry heartbeat |
| `status` | Derived: see §9.1 |
| `appVersion` | From device registry or runtime `APP_VERSION` |

### 9.1 Device health status

| Status | Rule (publisher) |
|--------|------------------|
| `healthy` | `lastSyncAt` within **15 minutes** AND device `canSync` |
| `delayed` | `lastSyncAt` 15 min – **2 hours** |
| `offline` | `lastSyncAt` > 2 hours OR device revoked |
| `unknown` | No timestamp ever |

Thresholds configurable in cloud config; defaults above match typical sync poll interval (15s) + debounce.

### 9.2 Organization sync health

| Metric | Definition |
|--------|------------|
| `lastReportAt` | Max `generatedAt` across branch snapshots for org |
| `branchesDelayed` | Branches with device status `delayed` or `offline` |

---

## 10. License Metrics (read-only)

| Field | Source |
|-------|--------|
| `package` | License doc package id / name |
| `subscriptionStatus` | active / expired / grace |
| `expiresAt` | License expiry |
| `branchLimit` | License limits |
| `deviceLimit` | License limits |
| `currentBranches` | `license.branches.length` |
| `currentDevices` | Active registered devices count |
| `licenseStatus` | Validator output |

No activation keys or signatures in mobile API.

---

## 11. Dashboard Snapshot Contract

`dashboard.schema.json` (logical shape — JSON Schema in `contracts/` Stage 3):

```json
{
  "businessDate": "2026-08-18",
  "revenue": 0,
  "expenses": 0,
  "netRevenue": 0,
  "casesCount": 0,
  "billableCasesCount": 0,
  "appointmentsCount": 0,
  "newCustomersCount": 0,
  "cashAmount": 0,
  "cardAmount": 0,
  "discountAmount": 0,
  "taxAmount": 0,
  "revenueLast7Days": [{ "date": "YYYY-MM-DD", "revenue": 0 }],
  "revenueLast30Days": [{ "date": "YYYY-MM-DD", "revenue": 0 }],
  "branchRanking": [{ "branchId": "BR-MAIN", "name": "", "revenue": 0 }],
  "alerts": [],
  "syncHealth": { "status": "healthy", "lastReportAt": "ISO8601" }
}
```

### Dashboard vs Windows mapping

| Mobile field | Windows source |
|--------------|----------------|
| `revenue` | `refreshDashboard` `totalIncome` |
| `expenses` | `todayExp` (paid) |
| `netRevenue` | `profit` (= revenue − expenses) |
| `casesCount` | `tc.length` (todayCases — includes non-billable) |
| `appointmentsCount` | bookings today count |
| `cashAmount` / `cardAmount` | billable sums |
| `taxAmount` | dashboard uses tax-invoice subset — document in `meta.taxAmountScope` |
| Charts 7d/30d | `renderDashRevenueWeek`, month filter pattern |

---

## 12. Daily Branch Summary Contract

Maps to cloud table `daily_branch_summary`:

| Column | Metric § |
|--------|----------|
| `revenue` | §3.1 |
| `expenses` | §3.9 |
| `netRevenue` | §3.10 |
| `casesCount` | §4 |
| `appointmentsCount` | §5 |
| `customersCount` | §6 `totalCustomers` (snapshot EOD) |
| `newCustomersCount` | §6 |
| `cashAmount`, `cardAmount`, … | §3.5 |
| `discountAmount`, `taxAmount` | §3.3, §3.4 |
| `employeesPresent`, `employeesAbsent` | §7 |
| `generatedAt` | Publisher timestamp |
| `sourceRevision` | Max case/expense revision or `databaseVersion` |

**Unique key:** `(organizationId, branchId, businessDate)`

---

## 13. Aggregation Rules (`ALL` branches)

```
metric_ALL = SUM(metric_branch) for all enrolled branches
```

Exceptions:

| Metric | Rule |
|--------|------|
| `totalCustomers` | Count distinct client keys across branches (dedupe by `clientRegistryId` or canonical key) |
| `newCustomersCount` | Sum branch counts only if client keys disjoint; else dedupe |
| `branchRanking` | Per-branch metrics, not summed |
| `inventoryValue` | Sum per branch |

Publisher may precompute org-level snapshot or API aggregates from branch rows — results must match.

---

## 14. Known Windows inconsistencies (publisher must resolve)

| Issue | Resolution for mobile contract |
|-------|--------------------------------|
| Dashboard `casesCount` uses all today cases; revenue uses billable | Report both `casesCount` and `billableCasesCount` |
| Dashboard VAT uses tax-invoice subset only | Store full `taxAmount` + optional `taxAmountTaxInvoicesOnly` |
| Z-report may not filter billable | Publisher uses billable for all financial sums |
| Bookings KPI lacks branch scope | Publisher applies `getUiScopedRecords` equivalent |
| `transferAmount` not explicit on cases | V1: 0 or derived residual; extend in schema v2 |
| Payroll in KV not SQLite | Flag `payrollConfidence` in meta |

---

## 15. Alert Signals (notification inputs)

| Alert type | Condition |
|------------|-----------|
| `branch_sync_delayed` | Branch max device `lastSyncAt` > 2h |
| `device_offline` | Device status `offline` |
| `low_stock` | `lowStockCount > 0` or `outOfStockCount > 0` |
| `license_expiring` | `expiresAt` within 30 days |
| `sales_threshold` | `revenue` > configured threshold (cloud config) |

---

## 16. Test Vectors (Stage 5+)

Minimum publisher tests:

1. Branch A only cases → snapshot A excludes Branch B revenue  
2. `ALL` = sum(A, B) for revenue, expenses, netRevenue  
3. Non-billable case excluded from revenue but included in gross `casesCount`  
4. Deferred expense excluded from expenses until paid  
5. Return case reduces returns in profitability but dashboard net uses separate rules  
6. Empty period → zeros, not null  

---

## 17. Document History

| Version | Date | Notes |
|---------|------|-------|
| 1.0 | 2026-08-18 | Stage 1 — initial contract from Windows v2.5.10 source |
