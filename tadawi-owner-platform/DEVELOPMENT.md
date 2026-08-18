# Development

## Prerequisites

- Node.js 20+
- Docker (PostgreSQL)
- Expo CLI (mobile)

## Backend

```bash
cd tadawi-owner-platform
docker compose up -d
cd backend && npm install && cp .env.example .env
npm run migrate && npm run seed && npm run dev
```

API: http://localhost:3780/health

## Mobile

```bash
cd mobile && npm install
EXPO_PUBLIC_API_URL=http://localhost:3780 npx expo start
```

Android emulator uses `http://10.0.2.2:3780` (configured in app.json extra).

## Tests

```bash
cd backend && npm test
node tadawi-extracted/.../electron/reporting/test-aggregator.js
```
