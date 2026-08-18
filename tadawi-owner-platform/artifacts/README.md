# Build artifacts

APK files are **not committed** (too large for git). Download from GitHub Releases.

| Release | File | Description |
|---------|------|-------------|
| [v1.0.1-drive-direct](https://github.com/74zzam-lab/Hijama-Mobile-app/releases/tag/v1.0.1-drive-direct) | `tadawi-owner-drive-v1.0.1-release.apk` | **Fixed** standalone APK (JS bundle embedded, no Metro) |
| [v1.0.0-drive-direct](https://github.com/74zzam-lab/Hijama-Mobile-app/releases/tag/v1.0.0-drive-direct) | (deprecated debug build — needs Metro) | Do not use |

SHA256 (v1.0.1): `3afb9c9333310352609885188c0ce3a3aacb9c05de37ecf39d0fe3a687fe55ce`

## Rebuild standalone APK

Use **release** build (embeds JavaScript — works without Metro):

```bash
cd tadawi-owner-platform/mobile
npm install
npx expo prebuild --platform android --no-install
npm run build:apk
```

Output: `android/app/build/outputs/apk/release/app-release.apk`
