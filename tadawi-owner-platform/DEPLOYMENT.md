# Deployment

## Backend

1. Provision PostgreSQL 16+
2. Set environment variables (see `backend/.env.example`)
3. `npm run migrate && npm run seed` (seed only for dev)
4. `npm run build && npm start`

Recommended: Railway, Fly.io, or VPS with TLS reverse proxy (nginx/caddy).

## Windows Publisher

Set on each clinic PC:

```
TADAWI_OWNER_API_URL=https://api.yourdomain.com/api/v1/publisher/snapshot
TADAWI_PUBLISHER_KEY=<per-org-key>
```

Publisher auto-runs after `database:persistTable` / `persistKv` (debounced 3s).

Manual: IPC `reporting:publishNow`

## Mobile

### Development APK (local)

```bash
cd mobile
npm install
npx expo prebuild --platform android
cd android && ./gradlew assembleDebug
# APK: android/app/build/outputs/apk/debug/app-debug.apk
```

### EAS Cloud Build

```bash
npm install -g eas-cli
eas login
eas build --platform android --profile preview
```

Production AAB: `eas build --platform android --profile production`

## Security checklist

- Change `JWT_SECRET` and publisher keys in production
- TLS only
- Rate limiting enabled (default 120/min)
- No demo credentials in production builds
