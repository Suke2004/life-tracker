# Developer handoff

## Where to work

- `app/` holds thin Expo Router routes. Add screens through the normal routes so navigation, loading and refresh behavior stay consistent.
- `src/features/` holds editors, calendars, finance views, reports and settings controls. `src/theme/theme.ts` defines the Orchid, Tide and Peach palettes for light and dark. Headings use Bricolage Grotesque, body uses DM Sans and selected display copy uses Instrument Serif. The fonts ship with the app.
- `src/db/client.ts` owns one serialized Expo SQLite connection. Use the callback's `tx` to read or write inside `db.atomic()`. Calling the outer adapter in that callback would queue behind the active transaction.
- `src/db/migrations.ts` applies numbered SQL migrations via `PRAGMA user_version`. Keep shipped migrations stable. Append a forward migration for schema changes and exercise it on a previous database. The seed rows are category labels. All activity records start empty.
- `src/services/` owns persisted writes and reads. Keep SQL identifiers static or limited to compiled table definitions and bind every user value. Refresh view queries after successful writes.
- `tests/` covers service invariants on real SQLite through the Node adapter. Add component checks under `tests/components/`. Commands are in the README.

## Data invariants

A posting stores one amount in integer paise. A transfer is one row with two account references. A posting and its audit revision share one database transaction. Keep one request ID per form submission so a retry cannot duplicate the original posting. Postings have an exclusive upper bound in period queries. Combined balances include archived accounts. Account opening balance and date stay fixed from creation. A monthly opening balance is separate from openings posted within that month.

Rules use local calendar dates and wall-clock time. The app follows device timezone for future occurrences. Completed and past occurrence instants stay fixed. DST gaps resolve to the first valid instant and folds use the earlier offset. The generator expands up to 14 calendar days (today plus the next 13) and backfills up to the most recent 90 dates. Earlier existing records are retained. A future one-off task and the first date of a future recurring task stay visible and editable ahead of that window. Their alerts start entering native reconciliation only when the trigger falls within the horizon. A changed medication time creates a replacement rule for future doses. Tasks support moving one occurrence or editing that occurrence and the remainder of the series. A future-series edit that would intersect already completed later occurrences is rejected to preserve the series history. A scheduled dose or task never changes status merely because time passed or its notification was dismissed.

Monthly cash flow aggregates income and expenses in device-local month bounds and excludes transfers and opening balances. Category drill-down applies the same timestamp and category filters to the ledger. The savings goal is a preference referencing an account and a positive paise amount. The progress uses the account's ledger-derived balance, floors negative progress at zero and rounds milestone thresholds up to the next paise. Backups can retain goals linked to archived accounts.

## Cycle estimate

`src/services/cycle-estimate.ts` reads up to seven saved period starts through today. With one start it uses 28 days and an illustrative 21–35-day window. With two or more it uses the rounded median interval between starts. The window spans the smallest and largest observed intervals and extends at least three days on each side of the median where possible. It forecasts one cycle and treats dates as calendar days. The user must add a new start to advance to the next cycle. [NHS period guidance](https://www.nhs.uk/conditions/periods/)

## Reminder scheduling

LifeTrack reconciles dated local notifications on startup, foreground and after relevant writes. A logical key identifies an alert across reconciliations. The scheduler stores desired jobs, compares native pending identifiers and payload fingerprints, cancels stale jobs and registers missing jobs. Job IDs and native state stay on the device.

The 56-job cap reserves one slot each for eligible cycle, weekly review and safety reminders, then budgets the remaining jobs across active routine channels. The cycle alert can fall beyond the 14-day routine horizon. It uses the estimated start minus the user’s lead days at quiet-hours end. Once its trigger time passes, the scheduler waits for a new estimate. The weekly review tests for income or expenses since Monday, schedules only the next eligible Sunday, and carries the corresponding week into the activity screen. The hydration query removes future alerts for today if the daily total reaches the goal. Reopen LifeTrack to refresh rolling coverage.

Generic wording is the default. Android also uses private notification visibility. Coverage describes registration with the OS, and device settings affect actual delivery. Use the [Android QA checklist](ANDROID-QA.md) and [iPhone QA checklist](IOS-QA.md#verify-on-a-physical-iphone) for delivery tests.

## Interface and motion

Buttons pair simple silhouettes with a text label where space permits and use accessible names for icon-only controls. Standard buttons and month controls target 48 dp. The cycle calendar uses a dashed border and spoken labels for estimates. Cards and labels use solid surfaces for legibility. Tints, translucent sticker accents and the savings gradient are decorative. Core palette text contrast is tested at 4.5:1. [Android accessibility](https://developer.android.com/guide/topics/ui/accessibility/apps) · [Apple icon guidance](https://developer.apple.com/design/human-interface-guidelines/icons) · [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

`src/components/feedback.tsx` owns confirmation motion. Call it after successful writes or handoffs. Finance actions move coins or notes along a deposit, spend or transfer path. Water volume, sleep duration, period length, symptom selections, scheduled doses and recurrence choices can change the number of visible accents. Edits, completions and removals have separate cues. Reduced motion skips movement and keeps the confirmation text and illustration. Decorative elements are hidden from assistive technology.

## Privacy and extensions

`plugins/with-offline-release.cjs` removes Internet, legacy external storage and overlay permissions from the Android release manifest. Android development builds keep Internet permission for Metro. Re-run prebuild when the Expo config changes and inspect the merged Android release manifest. No remote telemetry or app updates are configured.

JSON format version 2 is independent of the SQLite schema version. Version 1 is normalized during validation. New preference fields use defaults when absent from an old file. Validate account references and restore earlier versions when changing data formats. Native alerts are recreated from restored records and preferences. Clearing data removes user records and preferences and re-seeds categories.

The included release checklist distinguishes host-side checks from native and physical-device evidence. Update it when testing a new device or making a change to permissions, migration or notification behavior.
