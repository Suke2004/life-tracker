# P0 verification record

| PRD criterion | Evidence |
| --- | --- |
| A01/A02 | SQLite integration tests verify the stated INR fixture, edit and soft-delete recalculation, rollback, duplicate request IDs, revision history, archive behavior and on-disk restart. |
| A03 | SQLite verifies daily boundaries, additive intake and deletion. Component test verifies the 250 ml preset and refresh after saving. |
| A04/A05 | SQLite and a mocked native scheduler verify independent occurrence IDs, snooze, actual time, cancellation, task edits, timezone changes, backfill, deduplication, long-range task editing, lead-time snooze and cancellation when a snoozed medication is disabled. |
| A06 | SQLite verifies wake-date aggregation for a 23:30–07:00 session, invalid dates and overlap rejection. |
| A07 | SQLite verifies local month boundaries, expense totals, opening adjustments, partial/empty months and CSV consistency. |
| A08 | SQLite restart persistence passed on the host. Android airplane-mode acceptance needs an installed device. |
| A09 | Component test verifies the due list and its filters still work in the denied state. Android permission revocation and delivery remain device checks. |
| A10 | SQLite backup round trip verifies balances, periods and scheduled data, validation of malformed files and references, atomic rollback, clear-data and cross-zone period dates. |
| A11 | Physical Android device unavailable. Run the notification matrix in [Android QA](ANDROID-QA.md) with an authorized phone. |
| A12 | Form tests verify accessible amount entry, actionable validation and one posting while Save is pending. |

Host checks passed with Node 24 using SQLite via `node:sqlite`, Jest and React Native Testing Library. TypeScript, 12 domain and integration tests, four component tests, Expo Doctor (20 checks), and Android JavaScript export passed. Native and OS-delivery evidence is recorded separately below.

## Android release, 2 December 2026

- Windows Gradle assembled the standalone APK at `artifacts/LifeTrack-1.0.0-android.apk`. It is 62,686,751 bytes. Build Tools 37.0.0 verified its APK Signature Scheme v2 signature. SHA-256 is `E338A85077DAAEF00B4F714A083B201D81B6BBB0E36B8D874E3E583B25707219`.
- Package `com.personal.lifetrack` version 1.0.0 (1) targets Android API 36 and includes ARM64 and x86-64. The packaged manifest has `allowBackup=false` and omits Internet, exact-alarm, legacy external storage and overlay permissions.
- Local recovery used the official Google Maven Prefab CLI 2.1.0 cached in a temporary Gradle repository after a DNS lookup failure. The app CMake object path cap of 245 resolved the Windows Ninja path limit. The final build reused completed tasks after the release manifest change. The earlier EAS fallback was canceled after local packaging succeeded.
- An Android 16/API 36 x86-64 emulator started the app in airplane mode with no active default network. It showed the onboarding restore entry and all five tabs after setup. Quick add persisted a 250 ml water record through force-stop, relaunch and an in-place installation of the final APK. The period screen saved and listed an in-progress record.
- On the final APK, Settings showed notifications off, the Android permission grant dialog appeared, and Settings showed notifications allowed after granting access. In airplane mode with the app backgrounded, Android reported the Schedule-channel test notification within 33 seconds of scheduling. Tap routing and the full lock-screen, reboot, force-stop and battery-saver delivery matrix remain device checks.
- ADB showed the emulator and zero physical phones. Run `adb -d install -r artifacts/LifeTrack-1.0.0-android.apk` with an authorized phone, then follow [Android QA](ANDROID-QA.md) to verify physical-device behavior.

## Wellness and safety update, 2 December 2026

- TypeScript, 17 domain and SQLite tests, four component tests, Expo Doctor (20 checks) and Android bundle export passed. Tests cover migration from the existing schema, version 1 and 2 backups, journal editing, cycle dates, contact validation, reminder reconciliation and contrast in all six color combinations.
- The Android 16 emulator retained the previous installation’s hydration and period records after an in-place upgrade. Fresh offline setup with money tracking deferred reached all five tabs. A new check-in appeared in weekly history and the cycle calendar and survived a force-stop and relaunch.
- On the emulator, Tide dark and Discreet Home persisted. A trusted contact handed its number to the phone app and opened the emulator’s stand-in for Messages. Denying the foreground location prompt preserved the manual text option. The safety check-in showed notification permission denied, registered with Android after permission was granted, and cleared from the active view on completion.
- The final APK opened from a cold start and retained the prior settings. Screenshot protection added and removed Android’s secure-window flag. On the emulator without a device credential, app lock showed the credential setup message.
- With 3,650 synthetic journal rows and 150 reads per operation using host SQLite, the 95th percentile was 0.351 ms for a 15-row history page, 0.396 ms for a month of cycle details and 0.038 ms for the recent week. SQLite used the date index for history pagination. These figures measure queries on the development host.
- The Android export contains about 4.4 MB of Hermes bytecode. Fonts and SVG art are bundled. The app skips hidden Home queries and paginates journal history.
- npm audit reported 20 moderate advisories in the existing Expo/Jest dependency tree, matching the baseline before the update.
- The ARM64 and x86-64 release is 63,317,035 bytes and passed APK signature verification. SHA-256 is `B39DFBB111B11B34424997E2C6E3E4B4CEB34213AD05880964CB70BA734DE9DA`. The release keeps Android cloud backup disabled and requests foreground location. The packaged permissions exclude Internet, background location, photo access, direct calling and SMS sending.
- The emulator image disables hardware rendering and lacks a device credential screen. Pixel-level review, full-duration check-in delivery, handing off a successful GPS fix, carrier calls and texts, credential unlock and iOS remain device checks. [Android Automated Test Devices](https://developer.android.com/studio/test/managed-devices)

## Screen redesign and action feedback, 2 December 2026

- The screen design board contains 19 illustrated layouts and a replayable income and expense animation. The preview controls passed a JavaScript interaction check.
- TypeScript, 17 domain and SQLite tests, five component tests, and all 20 Expo Doctor checks passed. The tests verify that a pending or failed transaction shows no saved confirmation and that the core text colors meet 4.5:1 contrast in both appearances.
- The signed Android release installed over the earlier release in airplane mode. The emulator retained its prior hydration and period entries.
- A fresh test profile completed onboarding and saved a wellness entry. Home reflected the recorded mood after the editor closed. Adding ₹1,000 in income and saving a ₹25 expense produced the expected ₹975 balance. The available test emulator did not render pixels for a visual or frame-by-frame review of the animations.
- The ARM64 and x86-64 APK passed signature and permission verification. Native code minification and resource shrinking were skipped for this build after the minification step stalled. The resulting APK is 70,009,285 bytes. SHA-256 is `2FF943FBC227F5305F1FF8F2EBEFE2C8FF87A30728FA8B9F677063DA4DDA4F59`.

## Planning, money and guided setup, 2 December 2026

- TypeScript, 22 domain and SQLite tests, seven component tests, and all 20 Expo Doctor checks passed.
- The SQLite tests cover cycle estimation, single-reminder replacement and cancellation through a simulated native port, private wording, hydration goal suppression, monthly cash flow, linked savings and weekly review scheduling. Component tests cover the onboarding permission decision and the savings transfer shortcut.
- Exported the Android Hermes bundle using Expo CLI and checked 27 relative documentation links.
- Exported the iOS Hermes bundle with 29 assets and verified every file listed in its metadata. The Expo Go LAN server returned the iOS launch manifest for SDK 58 and served the iOS preview bundle with HTTP 200. An installable iPhone IPA requires Apple signing and device provisioning.
- The signed Android APK passed APK Signature Scheme v2 verification. The release used the no-minification fallback and is 70,043,589 bytes. SHA-256 is `1BDE3FAD96FD05900AD944BF953D8249A140D6E999D69014932F22DAC1F4D6A6`. The APK permission list excludes Internet, background location, direct calling and SMS sending.
- The Android 16 emulator installed the APK over the previous build in airplane mode and accepted the launch intent. A system-not-responding dialog blocked visual verification. Physical-device alert delivery and a signed iPhone install remain unverified.
