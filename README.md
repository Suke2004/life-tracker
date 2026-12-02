# LifeTrack

LifeTrack is an offline, Android-first tracker for wellness, period planning, routines and money. It runs without an account or server and stores your records on your device.

## What you can do

- Set up Home, log an optional starting balance or period, and choose which reminders to enable.
- Track period dates and symptoms, see an estimated start window, and set a local reminder.
- Review monthly income and spending, filter your activity, and work toward a savings goal in five levels.
- Log water, sleep, medication and tasks. Use local reminders for your routines and a weekly review if you logged money activity.
- Export a local backup or spending report. Restore a backup during setup or from Settings.

## Documentation

[User guide](docs/USER-GUIDE.md) · [Development and data model](docs/DEVELOPMENT.md) · [Android QA](docs/ANDROID-QA.md) · [iPhone build and QA](docs/IOS-QA.md) · [Verification record](docs/VERIFICATION.md)

[Contributing](CONTRIBUTING.md) · [Security and privacy](SECURITY.md) · [Changelog](CHANGELOG.md) · [MIT License](LICENSE) · [Bundled asset licenses](docs/licenses/README.md)

[Wellness and safety](docs/WELLNESS-SAFETY.md) · [Screen design explorations](docs/SCREEN-DESIGNS.html) · [Original product requirements](PRD.md) · [Original technical requirements](TRD.md)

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

Pass `-SkipMinification` if R8 runs out of memory or stalls on your build host. This produces a larger signed sideload APK with native minification and resource shrinking disabled.

For EAS, use `npx eas-cli@latest init` to link the project, then `npx eas-cli@latest build --platform android --profile preview`. EAS requires an Expo account and Android signing configuration. EAS and Metro are build/development tools. The standalone app uses no service or account.

## Build an installable iPhone app

The `preview` profile builds a standalone `.ipa` for iPhones registered with an Apple Developer Program team. You can start a hosted EAS build from Windows after linking the project's Expo account and registering the phone. A Mac with Xcode can build, sign and export the app locally. [iPhone signing, installation and QA](docs/IOS-QA.md)

## Verify

```powershell
npm run typecheck
npm test
npm run test:ui
npx expo-doctor
npx expo export --platform android --output-dir dist/android
```

The domain tests use Node's SQLite engine with the same migrations and services as the app. The component suite uses Jest and React Native Testing Library. Mock notification results demonstrate reconciliation logic. Use the Android and iPhone QA checklists to record delivery on target devices.

## Reminder coverage and data

Settings → Routines shows notification permission, Android channels, alarm timing capability and scheduled coverage. Routine alerts use a rolling 14-day window. The cycle reminder schedules the next estimate, and the money review schedules one eligible Sunday. The app manages up to 56 pending alerts and renews them when you reopen it. [How reminder scheduling works](docs/DEVELOPMENT.md#reminder-scheduling)

The app stores SQLite data privately and disables Android's app cloud backup. SQLite uses standard OS protections. CSV and JSON are readable files that can include private records. Export through the share sheet to a trusted destination. Restore validates and previews a backup before replacing local data. Android share targets can read export cache files after the chooser closes, so LifeTrack sweeps those files on launch after 24 hours.
