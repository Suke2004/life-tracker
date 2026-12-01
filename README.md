# LifeTrack

LifeTrack is a private, Android-first tracker for INR accounts and transactions, water, medication, sleep, periods and tasks. It uses Expo SDK 58, React Native, Expo Router, strict TypeScript and app-private SQLite. It opens to setup, then five tabs with a shared Quick add button.

[Product requirements](PRD.md) · [Technical requirements](TRD.md) · [P0 checklist](IMPLEMENTATION.md) · [Developer handoff](docs/DEVELOPMENT.md) · [Android QA](docs/ANDROID-QA.md) · [Verification record](docs/VERIFICATION.md)

## Run from source

Use Node 22.13+ and the Android SDK. Set `JAVA_HOME` to a JDK (17 works with the configured Gradle wrapper) and `ANDROID_HOME` to the SDK directory. With Android command-line tools on PATH, install or update the SDK components.

```powershell
sdkmanager.bat "platform-tools" "platforms;android-37.0" "build-tools;37.0.0" "ndk;27.1.12297006" "cmake;3.22.1"
npm ci
npm run android
```

`npm run android` builds a native development app and starts Metro. On subsequent sessions, run `npm start` to open the installed development client. Use a native build for permissions, scheduling and OS delivery tests.

## Build a standalone Android APK

```powershell
npm ci
pwsh -NoProfile -File scripts/build-android.ps1
adb devices -l
adb install -r artifacts/LifeTrack-1.0.0-android.apk
```

The local script builds a release bundle and verifies the APK signature. Expo's generated release configuration uses the local development signing key for this sideload build. Keep the same signing key when upgrading an existing installation. The default APK bundles ARM64 and x86-64. Pass `-Architectures armeabi-v7a,arm64-v8a,x86,x86_64` to include all four available ABIs.

For EAS, use `npx eas-cli@latest init` to link the project, then `npx eas-cli@latest build --platform android --profile preview`. EAS requires an Expo account and Android signing configuration. EAS and Metro are build/development tools. The standalone app uses no service or account.

## Verify

```powershell
npm run typecheck
npm test
npm run test:ui
npx expo-doctor
npx expo export --platform android --output-dir dist/android
```

The domain tests use Node's SQLite engine with the same migrations and services as the app. The component suite uses Jest and React Native Testing Library. Mock notification results demonstrate reconciliation logic. Use the Android QA checklist to record delivery on target devices.

## Reminder coverage and data

Settings shows the notification permission, blocked Android channels, exact-alarm capability and the last scheduled time by channel. LifeTrack uses dated alerts up to 14 days ahead with a total cap of 56 pending managed jobs. Dense schedules may shorten coverage. Reopen LifeTrack before the listed coverage ends to renew it. Android can delay or suppress alerts through force-stop, battery restrictions, Do Not Disturb, permission changes and channel controls. Reopen after restarting or changing those settings. LifeTrack requests no exact-alarm permission and uses Android’s best-effort path where exact access is unavailable. The due lists work regardless of permission.

The app stores SQLite data privately and disables Android's app cloud backup. SQLite uses standard OS protections. CSV and JSON are readable files that can include private records. Export through the share sheet to a trusted destination. Restore validates and previews a backup before replacing local data. Android share targets can read export cache files after the chooser closes, so LifeTrack sweeps those files on launch after 24 hours.
