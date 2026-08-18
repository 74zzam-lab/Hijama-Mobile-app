# Tadawi Owner Platform

Read-only Owner Mobile V1 + Cloud Reporting API + Windows Publisher integration.

## Quick start

```bash
# Database
docker compose up -d

# Backend
cd backend
cp .env.example .env
npm install
npm run migrate
npm run seed
npm run dev

# Mobile
cd mobile
npm install
npx expo start
```

## Demo credentials (development only)

| Item | Value |
|------|-------|
| Owner username | `demo.owner` |
| Owner password | `demo-owner-dev-only` |
| Publisher API key | `demo-publisher-key-change-in-production` |
| Organization | `NJR-CLINIC-DEMO0001` |

## Structure

- `backend/` — Fastify API + PostgreSQL
- `mobile/` — Expo React Native (Tadawi Owner)
- `contracts/` — JSON Schema v1
- `docs/` — Architecture and stage docs
- `windows-integration/` — Publisher integration notes

## Windows publisher

Set environment variables on Windows/Electron:

```
TADAWI_OWNER_API_URL=http://localhost:3780/api/v1/publisher/snapshot
TADAWI_PUBLISHER_KEY=demo-publisher-key-change-in-production
```

Module path: `electron/reporting/` in Tadawi Windows source.
