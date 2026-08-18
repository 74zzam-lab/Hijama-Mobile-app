# Mobile UAT Checklist

## Login
- [ ] Valid credentials → dashboard
- [ ] Invalid credentials → Arabic error
- [ ] Biometric unlock after enable

## Dashboard
- [ ] Organization name
- [ ] Branch filter ALL / specific
- [ ] Last update timestamp
- [ ] Offline shows cache + stale banner

## Reports
- [ ] Revenue, customers, sessions, appointments, employees, inventory

## Devices & License
- [ ] Device list with sync status
- [ ] License read-only

## Security
- [ ] Logout clears session
- [ ] No write operations to operational data

## Builds
- [ ] Android APK/AAB
- [ ] iOS simulator (macOS) / UNVERIFIED on Linux CI
