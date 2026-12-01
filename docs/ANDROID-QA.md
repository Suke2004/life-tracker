# Android release verification

Run these cases on a clean installation with USB debugging enabled. Use a temporary Android test profile or back up any existing LifeTrack data before clearing it. Test data in this guide is never seeded by the app.

## Install and logging

1. Run `adb devices -l`. When the phone is authorized, run `adb -d install -r artifacts/LifeTrack-1.0.0-android.apk`.
2. Start LifeTrack in airplane mode. Check that setup offers Restore an existing backup. Finish setup with a user-entered account and decline notifications if prompted. Check all five tabs, settings and global Quick add. There should be no previous records on a clean installation.
3. Enter PRD A01/A02. Check both account balances, the monthly totals and the expense CSV. Archive an account and confirm its balance still counts.
4. Add 250 and 500 ml from Quick add. Remove 250 ml from Water. Log 23:30 to 07:00 and verify 7h 30m under the wake date. Check in-progress and ended period entries.
5. Force-close after a committed save, relaunch and verify the records persisted. The Android force-stop test for notification delivery is separate.
6. Export JSON to a local file. Change a record, preview and restore the backup, and compare balances and logs. Try a corrupt JSON file and confirm live data stays intact.

## Native alerts

Record phone make, model, Android version, exact-alarm status, channel status, battery settings, expected trigger and observed delivery time. Begin with Settings → Notifications → Schedule test alert (15 seconds). For background tests use due times several minutes ahead to allow enough time to prepare.

| Case | Observe |
| --- | --- |
| Permission denied or revoked | Due lists remain usable. Settings reports notifications off and opens system controls. |
| Foreground and screen locked | Observe notification shade and tap routing. Check lock-screen text for sensitive content. |
| Background and swipe-away | Schedule one alert per channel. Lock screen and observe each alert. |
| Incidence and deduplication | Tap a medication alert, snooze it, then mark it taken. Check the next dose and its alert separately. |
| Task edits | Move one occurrence and then split a future series. Verify obsolete alert times no longer produce an alert. |
| Reboot with app closed | Record whether existing jobs survive reboot, then reopen to reconcile and repeat. |
| Force-stop | Force-stop from system settings, observe delivery, reopen, and repeat with a new alert. |
| Battery saver, OEM battery restrictions and DND | Test each configuration independently and record delay or suppression. |
| Timezone change and renewal | Reopen in a different timezone and compare future times and completed history. Reopen before the oldest channel coverage expires. |

`adb -d shell am start -n com.personal.lifetrack/.MainActivity` opens the installed release. The app’s Settings status reports what was registered with Android. Use the notification shade or request/notification list to establish what actually arrived.
