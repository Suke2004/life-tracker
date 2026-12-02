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

Record phone make, model, Android version, exact-alarm status, channel status, battery settings, expected trigger and observed delivery time. In Settings, open Routines and use Schedule test alert (15 seconds). For background tests use due times several minutes ahead to allow enough time to prepare.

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

## Wellness, safety and privacy

1. Install over an earlier signed release containing test records. Verify existing data and preferences, then restore a version 1 backup in a disposable profile. Start a fresh profile and finish setup with money tracking set to later.
2. Save mood, flow, pain at zero and a symptom from Today. Check Wellness history and the cycle calendar, reopen the entry, edit it, restart and verify persistence. Confirm future dates are disabled in the calendar.
3. Test palette, light and dark mode, large text, system reduced motion and Discreet Home. Check that the tab bar and forms remain usable with the keyboard open and that hidden Home summaries can still be reached from their tabs.
4. Save and edit a test contact. Open the dialer and verify its number. Return without placing a call. Verify the SMS draft recipient and body. Exercise location denied, permission granted and an unavailable location. Leave Messages without sending.
5. Start and cancel check-ins with notifications allowed and denied. Inspect scheduled alarms and run a full-duration check-in with the app backgrounded. Tap the delivered notification and verify the Safety screen opens. Repeat with the Safety channel disabled.
6. Enable app lock with a device credential. Check cold launch, background/return, deep links, canceled unlock and emergency dialer access while locked. With screenshot protection on, check screenshot and recent-apps preview behavior. Re-enable screenshots after turning off both controls.
## Planning and finance checks

- On a fresh install, complete onboarding with no reminders selected, then repeat with period and water alerts. Verify the notification permission appears only in the second flow. Test skip, back, optional account setup and backup restore.
- In Health → Cycle, log a synthetic period start, inspect the estimate and navigate to a future month. Enable a reminder, edit the start, then delete the entry. Confirm the Android pending notification moves once and cancels afterward.
- Under private alerts, inspect the lock-screen wording and open a delivered cycle reminder. Confirm it reaches Health → Cycle.
- Record income, an expense and an internal transfer. Confirm the monthly summary excludes the transfer and the category drill-down opens the matching activity.
- Link a savings goal to a separate account and transfer across the 25% and 100% thresholds. Withdraw money, edit the goal, and check that the displayed level follows the balance.
- Turn on the weekly review with an empty week, then record income or spending. Inspect the scheduled Sunday alert and verify tapping it opens the corresponding week. Test quiet-hours behavior.
- Compare small, moderate and large transactions at normal motion, then disable animations in Settings. Confirm the action still shows readable feedback. Repeat with a larger system font and dark mode.
