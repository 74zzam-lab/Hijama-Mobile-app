# Build artifacts

| File | Description |
|------|-------------|
| `tadawi-owner-debug.apk` | Android debug APK (built via `expo prebuild` + `gradlew assembleDebug`) |

Rebuild:

```bash
export ANDROID_HOME=/path/to/android-sdk
cd mobile && npx expo prebuild --platform android --no-install
cd android && ./gradlew assembleDebug
```
