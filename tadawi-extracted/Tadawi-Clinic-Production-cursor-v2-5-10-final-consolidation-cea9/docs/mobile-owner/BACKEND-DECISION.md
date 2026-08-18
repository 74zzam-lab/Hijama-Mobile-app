# Backend Decision — Tadawi Owner Mobile V1

**Stage:** 2 — Backend selection  
**Document date:** 2026-08-18  
**Decision:** **Custom Node.js API + PostgreSQL** (managed hosting recommended)

---

## 1. Context

Tadawi Owner Mobile V1 requires:

- Multi-tenant reporting API (`organizationId` on every row)
- Server-side authorization (session → org — never trust client `organizationId`)
- Owner authentication separate from Windows/Google
- Pre-aggregated snapshots from Windows publisher
- Read-only mobile clients (Android/iOS)
- Future Phase 2 write APIs without identity redesign
- Push notifications (Stage 18)
- Low operational burden for a small team

Windows already uses Google Drive for **operational sync** — the mobile backend must **not** replace or duplicate that path.

---

## 2. Options evaluated

| Option | Description |
|--------|-------------|
| **A. Supabase** | Managed Postgres + Auth + REST/Realtime + Edge Functions |
| **B. Firebase** | Firestore/RTDB + Firebase Auth + Cloud Functions |
| **C. Appwrite** | Self-hosted/managed BaaS (Auth, DB, storage) |
| **D. Custom Node + PostgreSQL** | Express/Fastify API + Postgres + own auth layer |

---

## 3. Comparison matrix

Scores: 1 (poor) – 5 (excellent) for Owner Mobile V1 fit.

| Criterion | Supabase | Firebase | Appwrite | Node + Postgres |
|-----------|----------|----------|----------|-----------------|
| **Security / RBAC** | 4 — RLS strong if modeled correctly; risk of misconfigured policies | 3 — Security rules powerful but easy to misconfigure; cross-collection queries awkward | 3 — Adequate; smaller ecosystem | **5** — Full control, explicit middleware chain |
| **Auth (Owner separate)** | 4 — Custom users + JWT; good | 4 — Firebase Auth; Google coupling temptation | 3 — Built-in auth less flexible for custom owner model | **5** — PBKDF2/argon2, refresh rotation, session tables |
| **Cost (small scale)** | 4 — Free tier generous; spikes on egress | 3 — Reads billed; reporting queries costly at scale | 4 — Self-host cheap; managed varies | 4 — VPS ~$20–40/mo or free tier PaaS |
| **Realtime** | 5 — Postgres changes | 5 — Native | 3 — Limited | 4 — Add SSE/WebSocket if needed (V1 optional) |
| **Push notifications** | 3 — Via FCM + edge function | **5** — FCM native | 3 — FCM via integration | 4 — FCM/APNs from API server |
| **Reporting queries** | **5** — SQL aggregates, indexes | 2 — Document model ill-suited for SUM/GROUP BY | 3 — SQL-like but immature for analytics | **5** — Full SQL |
| **Multi-tenancy** | 4 — RLS on `organization_id` | 3 — Collection sharding or rule complexity | 3 — Similar to Supabase | **5** — Schema + middleware |
| **Maintenance** | 4 — Managed DB/auth | 4 — Fully managed | 2 — Self-host ops burden | 3 — You own API + depend on managed Postgres |
| **Vendor lock-in** | 3 — Postgres portable; auth/helpers less so | 2 — Firestore migration hard | 3 — Moderate | **5** — Standard stack |
| **Windows integration** | 4 — REST upload snapshots | 4 — REST/Functions | 3 — REST | **5** — Simple HTTPS POST + JWT for publisher |
| **Mobile RN/Expo** | 4 — supabase-js works | 4 — firebase-js | 3 — SDK smaller | **5** — fetch/axios only |
| **Audit / compliance** | 4 | 3 | 3 | **5** — Custom audit log table |
| **Phase 2 writes** | 4 | 4 | 3 | **5** |

**Weighted winner:** Custom Node + PostgreSQL (or **Supabase Postgres + custom API layer** as hybrid — see §5).

---

## 4. Option deep dives

### 4.1 Supabase

**Pros**

- Managed PostgreSQL — perfect for `daily_branch_summary` and SQL reports
- Row Level Security can enforce `organization_id` at DB level
- Auth supports email/password, refresh tokens
- Good DX, migrations, local dev

**Cons**

- Temptation to expose PostgREST directly to mobile — **rejected** for V1 (use API layer for uniform contracts and audit)
- RLS policies are a security footgun if not tested rigorously
- Publisher upload should not use anon key

**Fit:** Strong **database** choice; API should still be explicit for contract versioning and publisher auth.

### 4.2 Firebase

**Pros**

- Excellent push (FCM)
- Fast prototype
- Good mobile SDKs

**Cons**

- Firestore unsuitable for financial aggregates and branch ranking SQL
- Complex security rules for multi-tenant reporting
- Billing unpredictable with dashboard refresh patterns
- Encourages client-side aggregation — violates P1 in reporting definitions
- Cultural mismatch: Windows uses SQLite relational model

**Fit:** **Not recommended** as primary backend for Owner reporting V1.

### 4.3 Appwrite

**Pros**

- Open source, self-hostable
- Auth + DB + storage in one

**Cons**

- Smaller community, fewer production references at this scale
- Reporting/analytics patterns less documented
- Team would own more integration glue than Postgres ecosystem
- Push and advanced audit require extra work

**Fit:** Acceptable for greenfield apps; **not optimal** for SQL-heavy reporting on existing Windows metrics.

### 4.4 Custom Node.js + PostgreSQL

**Pros**

- Exact API contract (`/api/v1/*`, `{ ok, data, meta }`)
- Publisher credentials separate from owner credentials
- Middleware: `Authenticated → Owner → Org membership → Branch in org → Read`
- Shared TypeScript types with `contracts/` folder
- Postgres: indexes on `(organization_id, branch_id, business_date)`
- Deploy anywhere: Railway, Fly.io, Render, AWS, Azure

**Cons**

- More initial code than Supabase-only approach
- Team maintains API runtime (mitigated by small surface in V1)

**Fit:** **Best alignment** with master prompt architecture and security model.

---

## 5. Final architecture decision

### Selected stack

```text
┌─────────────────────────────────────────────────────────┐
│  PostgreSQL 15+ (managed: Railway / Supabase / Neon)    │
└───────────────────────────┬─────────────────────────────┘
                            │
┌───────────────────────────▼─────────────────────────────┐
│  tadawi-owner-api (Node 20 + TypeScript + Fastify)       │
│  - Owner auth (JWT access + refresh rotation)             │
│  - Publisher auth (device-scoped upload keys)             │
│  - /api/v1/* read endpoints                               │
│  - Snapshot ingest from Windows                           │
│  - Audit log                                              │
└───────────────────────────┬─────────────────────────────┘
                            │ HTTPS
        ┌───────────────────┴───────────────────┐
        ▼                                       ▼
  TadawiOwnerMobile                      Windows Publisher
  (React Native)                         (reporting-publisher.js)
```

### Why not pure Supabase client-to-DB?

| Risk | Mitigation |
|------|------------|
| Mobile bypasses API versioning | All mobile traffic through `/api/v1` |
| Publisher uses wrong credentials | Separate `publisher_credentials` table |
| RLS misconfiguration | API uses service role server-side only; mobile never gets DB URL |
| Contract drift | JSON Schema validation on ingest |

**Database hosting:** Use **managed Postgres** (Supabase **database only**, Neon, or Railway) — not Firebase.

### Auth technology

| Component | Choice |
|-----------|--------|
| Password hashing | argon2id (or bcrypt cost 12+) |
| Access token | JWT, 15 min TTL, `organizationId` in claims from DB lookup |
| Refresh token | Rotating opaque token, hashed in DB, 30 d TTL |
| Publisher token | Long-lived API key per org/device, revocable, scoped to `REPORT_UPLOAD` |
| Mobile storage | expo-secure-store / Keychain / Keystore |

### Push (Stage 18)

- **FCM** for Android + iOS via Firebase Admin SDK from Node API
- Firebase used **only** for push — not as primary database

### Repository layout (Stage 3+)

```text
tadawi-owner-platform/
  backend/          # Fastify API
  mobile/           # TadawiOwnerMobile
  contracts/        # JSON Schema
  windows-integration/  # publisher module docs
  docs/
```

Windows publisher module stays in existing Tadawi repo (`electron/reporting/`).

---

## 6. Security model (backend)

```text
Request
  → TLS
  → Rate limit / brute-force guard
  → Authenticate (JWT or publisher key)
  → Resolve ownerAccount + organizationId (from session, NOT body)
  → Verify owner status active
  → If branchId in query: verify branch belongs to organization
  → Read permission (owner role)
  → Return snapshot rows only for that org/branch
```

**Forbidden:** Trusting `organizationId` or `branchId` from JSON body for authorization.

---

## 7. Deployment recommendation

| Environment | Target |
|-------------|--------|
| Local dev | Docker Compose: Postgres + API (`npm run dev`) |
| Staging | Railway or Fly.io + managed Postgres |
| Production | Same + TLS, secrets manager, daily backups |

**CI:** lint, typecheck, unit tests, integration tests, security tests (cross-org 403).

---

## 8. Cost estimate (V1 pilot)

| Item | Estimate |
|------|----------|
| Managed Postgres | $0–25/mo (small instance) |
| API hosting | $5–20/mo |
| FCM | Free tier |
| Bandwidth | Low (aggregates, not raw cases) |
| **Total** | ~$10–50/mo for pilot orgs |

---

## 9. Rejected alternatives summary

| Option | Reason rejected |
|--------|-----------------|
| Firebase primary | Document DB poor fit for financial SQL reporting |
| Mobile → Google Drive | Explicitly forbidden in master prompt |
| Appwrite primary | Less mature reporting + ops overhead vs Postgres |
| Pure PostgREST to mobile | Security and contract control insufficient |

---

## 10. Decision record

| Field | Value |
|-------|-------|
| **Decision** | Custom Node.js (Fastify) + TypeScript API on managed PostgreSQL |
| **DB host** | Managed Postgres (Neon/Railway/Supabase DB) |
| **Push** | FCM via Firebase Admin (Stage 18) |
| **Status** | **APPROVED for implementation** (Stage 3+) |
| **Revisit trigger** | If team mandates zero custom API maintenance → narrow to Supabase Edge Functions **only** with same route contracts (not direct client PostgREST) |

---

## 11. Document history

| Version | Date | Notes |
|---------|------|-------|
| 1.0 | 2026-08-18 | Stage 2 — backend decision |
