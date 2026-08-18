# تداوي Owner — قراءة مباشرة من Google Drive

هذا الإصدار **لا يحتاج سيرفر ولا API ولا PostgreSQL**. التطبيق يقرأ ملفات المزامنة من Google Drive مباشرة (نفس مسارات Cloud V2 على Windows).

## الاستخدام

1. ثبّت APK على جوالك.
2. افتح التطبيق → **تسجيل الدخول بحساب Google**.
3. استخدم **نفس حساب Google** المربوط على كمبيوتر العيادة (تداوي Windows).
4. (اختياري) أدخل معرّف المؤسسة `centerId` إن كان لديك أكثر من عيادة.
5. اسحب للتحديث في لوحة التحكم لإعادة قراءة Drive.

## مسارات Drive المتوقعة

```
NajjarTech/centers/{centerId}/branches/{branchId}/Operational/*.json
NajjarTech/{centerName}/Branches/{branchName}/Operational/*.json
```

الملفات: `cases.json`, `expenses.json`, `bookings.json`, `clients.json`, `doctors.json`, `inventory-items.json`, `attendance.json`

## البناء (APK يعمل بدون Metro)

```bash
cd tadawi-owner-platform/mobile
npm install
npx expo prebuild --platform android --no-install
npm run build:apk
```

APK: `android/app/build/outputs/apk/release/app-release.apk`

**مهم:** لا تستخدم `assembleDebug` للتوزيع — debug APK يحتاج Metro شغّال. استخدم `assembleRelease`.

## ملاحظات

- يتطلب صلاحية `drive.readonly` على حساب Google (قراءة فقط).
- هذا مسار MVP مؤقت — الإصدار الإنتاجي المستهدف يستخدم Reporting API.
- إن لم يظهر مجلد `NajjarTech`، تأكد أن Windows قام بالمزامنة إلى Drive بنفس الحساب.
