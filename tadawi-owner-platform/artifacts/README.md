# Build artifacts

APK files are **not committed** (too large for git). Download from GitHub Releases.

| Release | File | Description |
|---------|------|-------------|
| [v1.0.0-drive-direct](https://github.com/74zzam-lab/Hijama-Mobile-app/releases/tag/v1.0.0-drive-direct) | `tadawi-owner-drive-v1.0.0-debug.apk` | Drive-direct owner app — reads Google Drive, no API |

SHA256 (v1.0.0-drive-direct): `47f37b26fc71495a5f7c831295cfc36855ecf025c73ab17dd076c0bc9450edd9`

## Rebuild locally

```bash
cd tadawi-owner-platform/mobile
npm install
npx expo prebuild --platform android --no-install
cd android && ./gradlew assembleDebug
```

Output: `mobile/android/app/build/outputs/apk/debug/app-debug.apk`
