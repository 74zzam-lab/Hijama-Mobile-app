# Build artifacts

APK files are **not committed** (too large for git). Download from GitHub Releases.

| Release | File | Description |
|---------|------|-------------|
| [v1.0.2-drive-direct](https://github.com/74zzam-lab/Hijama-Mobile-app/releases/tag/v1.0.2-drive-direct) | `tadawi-owner-drive-v1.0.2-release.apk` | **Fixed** white screen on launch |
| [v1.0.1-drive-direct](https://github.com/74zzam-lab/Hijama-Mobile-app/releases/tag/v1.0.1-drive-direct) | (blank screen bug) | Do not use |

SHA256 (v1.0.2): see release page

## Rebuild standalone APK

Use **release** build (embeds JavaScript — works without Metro):

```bash
cd tadawi-owner-platform/mobile
npm install
npx expo prebuild --platform android --no-install
npm run build:apk
```

Output: `android/app/build/outputs/apk/release/app-release.apk`
