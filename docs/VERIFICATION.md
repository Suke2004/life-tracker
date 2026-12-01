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
