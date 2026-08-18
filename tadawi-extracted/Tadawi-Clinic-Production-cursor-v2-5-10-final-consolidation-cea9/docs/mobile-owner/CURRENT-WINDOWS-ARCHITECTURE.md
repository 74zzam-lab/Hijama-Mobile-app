# Current Windows Architecture — Tadawi Owner Mobile (Stage 0)

**Product:** Tadawi / Hijama Management System (Windows Electron)  
**Baseline source:** `Tadawi-Clinic-Production-cursor-v2-5-10-final-consolidation-cea9`  
**Document date:** 2026-08-18  
**Stage:** 0 — Architecture inspection (no mobile implementation)

---

## 1. Purpose

This document maps the **existing Windows architecture** as the foundation for **Tadawi Owner Mobile V1** (read-only reporting). It identifies source of truth, scoping rules, exposable aggregates, and data that must **not** be published to cloud/mobile.

**Non-negotiable constraint:** SQLite on each Windows device remains the operational source of truth. Mobile consumes **pre-aggregated reporting snapshots** via a new cloud layer — not raw sync files, not Backup V2, not full SQLite replication.

---

## 2. Runtime Topology

```text
┌────────────────────────────────────────────────────────────────────┐
│ Renderer (index.html + cupping-*.js + cloud/ + license/)           │
│  - UI, business logic, reports (HTML builders)                     │
│  - DB.get/DB.set → localStorage mirror                             │
│  - SqliteBridge → write-through when sqlitePrimary                 │
│  - BranchScope, Owner Hub, SyncEngine                              │
└───────────────────────────────┬────────────────────────────────────┘
                                │ IPC (rbac:*, database:*, backup:*)
┌───────────────────────────────▼────────────────────────────────────┐
│ Electron Main (electron/main.js)                                     │
│  - RBAC session binding (authoritative KV lookup)                    │
│  - SQLite service (electron/database/service.js)                     │
│  - Backup V2, Google Drive provider, device cache                   │
└───────────────────────────────┬────────────────────────────────────┘
                                │
┌───────────────────────────────▼────────────────────────────────────┐
│ SQLite: {userData}/database/tadawi.db (schema v5 after migrations)   │
│  - Operational tables + kv_store + sync_outbox                       │
└───────────────────────────────┬────────────────────────────────────┘
                                │ Cloud V2 (when enabled)
┌───────────────────────────────▼────────────────────────────────────┐
│ Google Drive — NajjarTech/centers/{centerId}/branches/{branchId}/  │
│  - Per-table JSON (operational sync — NOT for mobile)                │
│  - versions.json, encrypted Backup V2 (.tdw)                         │
└────────────────────────────────────────────────────────────────────┘
```

**Key entry points**

| Layer | Path |
|-------|------|
| Electron main | `electron/main.js` |
| Preload | `electron/preload.js` → `window.cuppingElectron` / `window.tadawi` |
| UI shell | `index.html` |
| Cloud V2 | `cloud/` (~93 modules) |
| SQLite | `database/` (connection, migrations, repositories, sync-outbox) |
| Licensing | `license/` |
| Existing architecture doc | `docs/ARCHITECTURE-CURRENT.md` |

---

## 3. Identity Model

### 3.1 Organization (`organizationId` ≡ `centerId`)

| Aspect | Detail |
|--------|--------|
| **Canonical ID** | `centerId` — format `NJR-CLINIC-` + 8 hex chars |
| **organizationId** | Phase 1 facade alias; `Organization.getId()` returns `centerId` (`cloud/organization.js`) |
| **Source of truth** | License document (`license.json` / `LicenseCloud.loadLocal()`), `__tdw_meta__` KV, activation bundle |
| **Not on operational rows** | No `organization_id` column on clients/visits; org separation is per-install DB + cloud `center_id` on sync paths |
| **Mobile implication** | Cloud `organizations.id` should map 1:1 to Windows `centerId` |

### 3.2 Branch (`branchId`)

| Aspect | Detail |
|--------|--------|
| **Format** | `BR-MAIN` (first), then `BR02`, `BR03`, … (`cloud/branch-enrollment.js`) |
| **Source of truth** | `license.json` → `branches[]` (enrolled branches, limits, names) |
| **Operational scoping** | `branchId` on record JSON + indexed `branch_id` on SQLite rows (clients, visits, appointments, employees, expenses) |
| **User scope** | `user.branchScope` — `['*']` for owner/admin; single branch for reception/employee |
| **Device lock** | `DeviceConfig.lockedBranchId` — device may be permanently bound to one branch |
| **Reporting context** | `selectedReportingBranch` (session) — Owner Hub / reports filter (`cloud/branch-contexts.js`) |
| **Write context** | `operationalWriteBranch` — separate from reporting; owner overview = read-only until branch mode |
| **Mobile implication** | Branch filter on mobile is **report scope only**; authority comes from owner session, not client-supplied `branchId` |

### 3.3 Device (`deviceId` / `deviceUuid`)

| Aspect | Detail |
|--------|--------|
| **deviceUuid** | Persistent install UUID (`cloud/device-config.js` → `__tdw_device_config__`) |
| **License fingerprint** | `TDW-FP-V6` hash for binding/display (`license/core/device-fingerprint.js`) |
| **Registry** | `license.json` → `devices.registered[]` + SQLite `device_registry_local` |
| **Fields** | `deviceUuid`, `deviceName`, `branchId`, `status` (pending/approved/revoked), `lastSeenAt`, `appVersion`, `active` |
| **Sync gate** | `DeviceRegistry.canSync()` — revoked/pending devices cannot push/pull |
| **Mobile implication** | Cloud `devices` table mirrors registry + heartbeat; mobile app is a **separate device class** (owner mobile session), not a sync peer |

### 3.4 Owner identity

| Aspect | Detail |
|--------|--------|
| **User record** | `users` KV array, `role: 'owner'`, `branchScope: ['*']`, `canSwitchBranch: true` |
| **Profile store** | `__tdw_owner_profile__` KV (username, password hash, recovery, session epoch) |
| **Meta pointer** | SQLite `meta.ownerUserId` |
| **State machine** | `cloud/owner-management.js` — `NO_OWNER` → bootstrap → `OWNER_EXISTS` |
| **Authentication** | Local PBKDF2 username/password in renderer; Electron `rbac:bindSession` re-validates from main-process KV |
| **Mobile implication** | Owner mobile needs **separate cloud credentials** (`owner_accounts`); do not reuse Windows password hash on cloud unless explicitly required; Google account ≠ owner role |

### 3.5 Users & RBAC

| Aspect | Detail |
|--------|--------|
| **Authoritative store** | `kv_store` key `users` (main process hydrate/persist); mirrored in renderer |
| **SQLite tables** | `users`, `roles`, `permissions` exist in schema but live path is KV-first |
| **IPC enforcement** | `electron/rbac-session.js` — role ranks, channel policy, branch scope on `database:persistTable` |
| **Renderer enforcement** | `cloud/rbac-guard.js`, `cupping-ext-modules.js` (`PERMISSION_DEFS`, `ROLE_PRESETS`) |
| **Roles** | `owner`, `hq_admin`, `admin`, `accountant`, `reception`, `employee`, `doctor`, `branch_manager`, `custom` |
| **Mobile implication** | Mobile V1 = owner read-only only; RBAC on API must enforce organization membership server-side |

---

## 4. Core Systems

### 4.1 SQLite service

| Item | Detail |
|------|--------|
| **Path** | `{userData}/database/tadawi.db` |
| **Engine** | better-sqlite3 via `database/connection.js` |
| **Migrations** | `001_initial` (v4), `002_sync_platform` (v5) |
| **Main service** | `electron/database/service.js` — hydrate, persistTable, persistKv, syncOp, querySafe |
| **Write path** | `cupping-sqlite-bridge.js` — SQLite first, then localStorage mirror |
| **Repositories** | `database/repositories/index.js` — clients, visits, bookings, employees, attendance, expenses, kv |
| **Branch filtering in SQL** | **None** — repos return full tables; branch isolation is application-layer |
| **querySafe** | Allowlisted ops only (`status`, `count`, `sumVisits`) — no arbitrary SQL from renderer |

### 4.2 Repository architecture (dual layer)

| Layer | Location | Role |
|-------|----------|------|
| **SQLite repos** | `database/repositories/index.js` | Normalized tables + `payload_json` hybrid rows |
| **App repository** | `cloud/repository.js` | Single write path, revision bump, outbox enqueue |
| **Synced write** | `cloud/synced-write.js` | Authoritative write gateway |
| **Key mapping** | `clientsRegistry`→`clients`, `cases`→`visits`, `doctors`→`employees`, `bookings`→`appointments` |

**Synced tables** (`RepositoryFactory.SYNCED_TABLES`):

`cases`, `clientsRegistry`, `bookings`, `users`, `doctors`, `settings`, `expenses`, `packages`, `services`, `attendance`, `inventoryItems`, `inventorySuppliers`, `inventoryMovements`

**Local-only keys** (not synced): `otRecords`, `messageLog`, `invoiceCounter`, `backupLog`, `activityLog`, `employeeLedger*`, `importHistory`, etc.

### 4.3 Outbox

| Item | Detail |
|------|--------|
| **Schema** | `sync_outbox` (`002_sync_platform.js`) |
| **Operations** | `CREATE`, `UPDATE`, `DELETE`, `TABLE_BUMP` |
| **Statuses** | `pending`, `inflight`, `acked`, `dead-letter` |
| **Scope columns** | `center_id`, `branch_id`, `device_id`, `actor_id` |
| **API** | `database/sync-outbox.js`, IPC via `database:syncOp`, renderer `cloud/sqlite-outbox-bridge.js` |
| **Atomic rule** | Business mutation + outbox in one transaction |
| **Mobile implication** | New event type `REPORT_SNAPSHOT_PUBLISH` should be **separate** from operational outbox semantics |

### 4.4 Sync engine (Cloud V2)

| Item | Detail |
|------|--------|
| **Orchestrator** | `cloud/sync-engine.js` |
| **Remote** | Google Drive per-table JSON + `versions.json` |
| **Push** | 2s debounce after table bump |
| **Poll** | ~15s default |
| **Layers** | `ConfigLayer` (settings, users, services, packages), `OperationalLayer` (cases, clients, bookings, …) |
| **Drive layout** | `NajjarTech/centers/{centerId}/branches/{branchId}/Operational/*.json` |
| **Guards** | Cloud V2 enabled, Google connected, `DeviceRegistry.canSync()`, `SyncGuard` (conflicts, unsafe state) |
| **Mobile prohibition** | Mobile must **not** read Drive JSON or interpret sync — only stable Reporting API |

### 4.5 Google Drive

| Item | Detail |
|------|--------|
| **Provider** | `electron/cloud-providers/google-drive.js` |
| **OAuth** | `drive.file` scope, PKCE, encrypted token store |
| **Uses** | Operational sync JSON, Backup V2 upload, license vault |
| **Adapter** | `cloud/drive-adapter.js` → BackupBridge IPC |
| **Mobile** | Not a mobile database |

### 4.6 Backup V2

| Item | Detail |
|------|--------|
| **Core** | `electron/backup-v2-core.js` |
| **Format** | Encrypted `.tdw` ZIP (full DB snapshot + attachments) |
| **Purpose** | Disaster recovery — separate from incremental sync |
| **Post-restore** | `restore-reconciliation.js` — pull remote before push |
| **Mobile** | Must not decrypt/read Backup V2 on phone |

### 4.7 License

| Item | Detail |
|------|--------|
| **Engine** | `license/engine/license-engine-v2.js`, codec V5/V6 (Ed25519) |
| **Store** | `licenseId` (`L000001`), `licenseUuid`, `centerId`, package, limits |
| **Registries** | `feature-registry.json`, `capability-registry.json`, `package-registry.json` |
| **Limits** | Branch count, device count, feature gates (`isFeatureEnabled('rep_monthly')`) |
| **Online** | `license-online-client.js` — activate/deactivate |
| **Mobile exposable** | Package, subscription status, expiry, branch/device limits, current counts — read-only |

### 4.8 Reports (existing Windows)

| Item | Detail |
|------|--------|
| **Implementation** | HTML string builders in `index.html`, `cupping-production.js`, `cupping-monthly-archive.js` |
| **Filters** | `getRepFilteredCases()` — period (day/month/year/range) + `getUiScopedRecords()` branch scope |
| **Billability** | `filterBillableCases()` / `isBillableCase()` (`migration/migration-finance.js`) |
| **Report types** | Monthly, VAT, doctors, profitability, Z-report, sales/bank fees, bookings, inventory, attendance, payroll, cash float |
| **License gating** | Report features gated by license registry |
| **Mobile implication** | Reuse **definitions** from Windows reports; aggregates must be computed in Windows publisher or cloud, not recomputed on mobile from raw rows |

---

## 5. Financial Definitions (Windows baseline — Stage 1 will formalize)

These are extracted from current report code; **Stage 1** will produce `REPORTING-DEFINITIONS.md` with full contracts.

| Metric | Windows definition (current) |
|--------|------------------------------|
| **Billable case** | Not `excludeFromFinancials`, not `migrationStub`, not `financialPending`; `total > 0` OR `cash > 0` OR `card > 0` |
| **Revenue (report)** | Sum of `case.total` over billable cases in period |
| **Discounts** | Sum of `case.discountAmt` |
| **VAT / tax** | Sum of `case.vat` |
| **Cash / card** | Sum of `case.cash`, `case.card`; card type drives bank fee % |
| **Commission** | Sum of `case.commission` |
| **Returns** | Cases with negative `total`, `isReturn`, or `returnCase` |
| **Bank fees** | `card * getBankRate(cardType) / 100` per case |
| **Expenses** | Paid expenses in period (`isExpensePaid`); sum `amount` |
| **Material cost** | Inventory movements (out) × item cost in period |
| **Payroll estimate** | `buildPayrollDoctorBlock()` per employee — net from salary, OT, commissions, deductions |
| **Net profit (profitability)** | `revenue - returns - comm - bankFees - taxes - expTotal - payrollEst - materialCost` |

**Risk (documented):** Payroll uses runtime computation from KV + cases + attendance; SQLite `payroll_periods` / `payroll_entries` not wired to live payroll. Owner mobile should expose **payroll summary only if publisher uses same code path** or pre-aggregated trusted snapshots.

---

## 6. Entity Catalog

Columns: **Entity | Source of Truth | Table/Repository | Branch scoped? | Organization scoped? | Can expose to Owner? | Sensitive? | Cloud publication required?**

| Entity | Source of Truth | Table / Repository | Branch scoped? | Org scoped? | Expose to Owner? | Sensitive? | Cloud publication? |
|--------|-----------------|-------------------|----------------|-------------|------------------|------------|-------------------|
| **Organization** | License + `__tdw_meta__` | `meta`, `kv_store` (`__tdw_meta__`, `__tdw_org_name__`) | No | Yes (per install) | Yes (name, id) | Low | Yes — `organizations` |
| **Branch registry** | `license.json` `branches[]` | License doc (no SQLite branches table) | N/A | Yes | Yes (id, name, active) | Low | Yes — `branches` |
| **Device registry** | `license.json` + `device_registry_local` | `devices.registered`, `device_registry_local` | Per device | Yes | Yes (status, lastSeen, sync) | Medium | Yes — `devices` |
| **Owner account** | `users` KV + `__tdw_owner_profile__` | `kv_store` | No | Yes | N/A (separate mobile auth) | High | Yes — new `owner_accounts` (not Windows password) |
| **Users (staff)** | `kv_store` `users` | `users` table + KV | Yes (`branchScope`) | Yes | No (V1) — counts only if needed | High | No raw users |
| **RBAC permissions** | `cupping-ext-modules.js` + user records | KV / `permissions` table | Yes | Yes | No | High | No |
| **Clients / customers** | SQLite `clients` / `clientsRegistry` | `database/repositories` clients | Yes | Yes (install) | Aggregates only | **High** (phone, national ID) | Yes — stats only, no PII list |
| **Cases / visits / sessions** | SQLite `visits` / `cases` | visits repo | Yes | Yes | Aggregates + status counts | **High** (clinical, patient on invoice) | Yes — daily summaries, not raw cases |
| **Appointments / bookings** | SQLite `appointments` / `bookings` | bookings repo | Yes | Yes | Counts by status | Medium | Yes — aggregates |
| **Employees / doctors** | SQLite `employees` / `doctors` | employees repo | Yes | Yes | Performance stats (no salary detail V1 unless trusted) | **High** (nationalId, salary) | Yes — summary metrics |
| **Attendance** | SQLite `attendance` | attendance repo | Via employee | Yes | Present/absent/late counts | Medium | Yes — aggregates |
| **Expenses** | SQLite `expenses` | expenses repo | Yes | Yes | Totals by category/period | Low–medium | Yes — `daily_branch_summary.expenses` |
| **Inventory items** | KV `inventoryItems` | `kv_store` | Yes | Yes | Counts, low stock, value | Low | Yes — `inventory_summary` |
| **Inventory movements** | KV `inventoryMovements` | `kv_store` | Yes | Yes | Consumption totals | Low | Yes — aggregated |
| **Inventory suppliers** | KV `inventorySuppliers` | `kv_store` | Yes | Yes | No (V1) | Medium (phone) | No |
| **Payments** | Embedded in `cases` (`cash`, `card`) | visits payload | Yes | Yes | Method breakdown | Medium | Yes — payment method totals |
| **Invoices / tax** | `cases` + ZATCA fields | visits; `invoices` schema partial | Yes | Yes | Tax totals | Medium | Yes — tax aggregates |
| **Payroll** | Runtime from doctors+cases+attendance | KV ledger keys; schema `payroll_*` unused | Yes | Yes | Summary only if same calc | **High** | Conditional — `employee_summary` |
| **Commissions** | On cases + employee config | `commissions` schema; case.commission | Yes | Yes | Totals per employee | Medium | Yes — in employee summary |
| **Cash drawer** | KV `cashDrawerSession` | `kv_store` | Yes | Yes | Session summary | Medium | Optional V1 |
| **Services / packages** | KV / config sync | `services`, `packages` | Yes | Yes | Top services (names only) | Low | Yes — revenue by service |
| **Settings** | KV `settings` | `kv_store` / `settings` | Yes | Yes | No full settings | Medium (taxNum) | No |
| **Attachments** | `attachments` + Drive blobs | `attachments_meta` | Yes | Yes | **No** | **High** | No |
| **Audit / system logs** | KV `systemLogs`, `audit_events` | SQLite `audit_events` | Mixed | Yes | No clinical | Medium | Audit log on cloud for owner API access only |
| **License document** | `license.json` / commercial store | License persistence | No | Yes | Summary fields | **High** (keys) | Yes — `license summary` |
| **Google OAuth tokens** | `token-store.js` | Encrypted local | No | Yes | **No** | **High** | No |
| **Backup V2** | Local `.tdw` + Drive | File system | N/A | Yes | **No** | **High** | No |
| **Sync outbox payloads** | `sync_outbox` | SQLite | Yes | Yes | **No** | **High** (full dumps) | No |
| **Communication queue** | `communication-queue.json` | File | No | Yes | **No** | High (phones) | No |

---

## 7. Branch & Organization Scoping Rules

```text
Read path (reports):
  cases → getRepFilteredCases() → filterBillableCases()
         → getUiScopedRecords() → BranchScope.filterForActiveView()
         → filterByUserScope()

Write path:
  BranchContexts.assertOperationalWriteContext()
  → BranchScope.assertWriteAllowed()
  → IPC rbac-session branch check on persistTable

Sync path:
  sync_outbox.center_id + branch_id
  Drive: NajjarTech/centers/{centerId}/branches/{branchId}/...
```

**Owner multi-branch:** Owner with `branchScope: ['*']` can view all branches in reports; `selectedReportingBranch` or `__ALL__` aggregates. Operational writes blocked in owner overview until branch mode.

**Legacy records:** `LegacyBranchMigration` may block sync until `branchId` stamped on old records in multi-branch orgs.

---

## 8. Sensitive Data — Do Not Publish

| Category | Examples | Reason |
|----------|----------|--------|
| Clinical | Case notes, cupping maps, medical profile | Not needed for owner KPIs |
| Patient PII | `patientId` (national/Iqama), phone, full client lists | Privacy / compliance |
| Credentials | Windows passwords, OAuth tokens, backup passwords | Security |
| License secrets | Activation keys, HMAC signatures, vault shards | Security |
| Full operational JSON | Sync files, outbox payloads, Backup V2 | Attack surface + wrong architecture |
| Attachments | Photos, documents | Clinical sensitivity |
| Staff PII | Employee `nationalId`, raw salary in V1 | HR sensitivity |
| Developer | Developer panel credentials, wipe tokens | Security |

**Minimum publish set for V1:** organization/branch/device metadata, license summary, daily_branch_summary, inventory_summary, employee_summary (aggregated), alert signals, report snapshot blobs (schema-versioned).

---

## 9. Report Capabilities Mappable to Owner Mobile V1

| Mobile screen | Windows source | Data needed |
|---------------|----------------|-------------|
| Dashboard | Dashboard widgets + `todayCases()` | Revenue, expenses, net, sessions, bookings, new customers, 7/30d charts, branch ranking, alerts, sync health |
| Financial / Revenue | `generateMonthlyReport`, profitability, Z-report | Billable revenue, discounts, tax, net, payment methods, by branch/service/employee |
| Customers | Client registry analytics | Totals, new/returning/active/inactive, avg visits, top services — **no client list** |
| Sessions / cases | Cases filtered by status | Today completed/cancelled/no-show, avg revenue/session, by branch/doctor/service |
| Appointments | Bookings reports | Today/upcoming/completed/cancelled/no-show counts |
| Employees | Attendance + doctor reports + payroll block | Active count, attendance today, cases handled, revenue attribution |
| Inventory | Inventory reports | Total items, low/out of stock, value, critical list |
| Devices & sync | Owner Hub + `ops-status.js` + DeviceRegistry | Device name, branch, online/delayed/offline, lastSyncAt |
| License | License drawer / limits | Package, expiry, limits, current usage |
| Notifications | Derived rules | Sync delay, sales threshold, low stock, license expiry, device offline |

---

## 10. Architecture Gaps & Risks

| ID | Risk | Severity | Mitigation |
|----|------|----------|------------|
| R1 | **Hybrid SoT** — many entities still KV-only (inventory, ledger, payroll) | High | Publisher reads SQLite + KV via same services Windows reports use; document in Stage 1 |
| R2 | **No SQL branch filters** — full table replace in repos | Medium | Publisher must filter by `branchId` before aggregate; test cross-branch leakage |
| R3 | **Payroll not in normalized SQLite** | High | V1: expose only if publisher uses `buildPayrollDoctorBlock` or defer payroll screen |
| R4 | **organizationId === centerId only** | Low | Accept for V1; cloud schema uses same id |
| R5 | **Sync ≠ reporting** — Drive JSON is operational | High | New reporting publisher module; mobile never touches Drive |
| R6 | **Eventual consistency** — 2s debounce + 15s poll | Medium | Mobile shows `generatedAt` / `lastReportAt`; stale data UX |
| R7 | **Financial multi-definition** — net profit vs net revenue | Medium | Stage 1 contract: separate `netRevenue` vs `netProfit` |
| R8 | **Owner Windows password ≠ mobile** | Medium | Separate `owner_accounts` with independent credentials |
| R9 | **Publication failure must not block ops** | High | Isolated publisher queue; retry; no transaction coupling |
| R10 | **Attendance lacks branch_id** | Medium | Scope via employee.branchId in publisher |

---

## 11. Recommended Target Architecture (for approval)

Aligns with master prompt — **not implemented in Stage 0**.

```text
Windows SQLite (SoT) → Reporting Publisher (read-only) → Cloud API → Owner Mobile (read-only)
```

- **Windows addition:** `electron/reporting/` — aggregator, publisher, contract (Stage 5–6)
- **Cloud:** Multi-tenant reporting DB + `/api/v1/*` (Stage 3–7)
- **Mobile:** `TadawiOwnerMobile/` React Native + Expo (Stage 8+)
- **Contracts:** `contracts/*.schema.json` shared across backend/mobile (Stage 1–2)

---

## 12. Backend Direction (preliminary — full decision in Stage 2)

**Preliminary recommendation:** Custom **Node.js + PostgreSQL** API (or Supabase as managed Postgres + Auth if speed-to-market wins after Stage 2 comparison).

**Rationale from inspection:**

- Need strict **server-side org scoping** from session (not client `organizationId`)
- Reporting schema is **custom aggregates**, not Firebase document shapes
- Must not couple to Google Drive sync
- Push notifications later (FCM) — all candidate stacks support
- Windows publisher uploads via HTTPS — no vendor-specific mobile SDK required on Windows

Stage 2 will produce `BACKEND-DECISION.md` with scored comparison.

---

## 13. Mobile Architecture (design only)

| Area | Choice |
|------|--------|
| Stack | React Native + TypeScript, Expo + dev build |
| Structure | `TadawiOwnerMobile/src/{api,auth,app,navigation,screens,...}` |
| Language | Arabic RTL first |
| Navigation | Bottom tabs: الرئيسية، التقارير، الفروع، التنبيهات، المزيد |
| Auth | Backend login → short-lived access + refresh rotation → secure storage |
| Cache | Report cache only; offline shows stale + timestamp |
| API | `/api/v1/` versioning, uniform `{ ok, data, meta }` responses |

---

## 14. Stage Plan Reference

| Stage | Deliverable |
|-------|-------------|
| 0 | This document + architecture report (**current**) |
| 1 | `REPORTING-DEFINITIONS.md` |
| 2 | `BACKEND-DECISION.md` |
| 3 | Cloud schema |
| 4–7 | Auth, Windows publisher, API |
| 8–20 | Mobile app, UAT, security |

---

## 15. Document History

| Version | Date | Author | Notes |
|---------|------|--------|-------|
| 1.0 | 2026-08-18 | Stage 0 inspection | Initial architecture map for Owner Mobile V1 |
