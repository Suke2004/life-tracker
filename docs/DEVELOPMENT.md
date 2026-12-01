# Developer handoff

## Where to work

- `app/` holds thin Expo Router routes. Add screens through the normal routes so navigation, loading and refresh behavior stay consistent.
- `src/features/` holds reusable forms, dashboard, reports and settings controls. `src/theme/theme.ts` adapts Superdesign's `design.apple` reference with near-white/near-black surfaces, blue controls, compact display typography and restrained borders. The app uses the platform system font for offline typography and text scaling.
- `src/db/client.ts` owns one serialized Expo SQLite connection. Use the callback's `tx` to read or write inside `db.atomic()`. Calling the outer adapter in that callback would queue behind the active transaction.
- `src/db/migrations.ts` applies numbered SQL migrations via `PRAGMA user_version`. Keep shipped migrations stable. Append a forward migration for schema changes and exercise it on a previous database. The seed rows are category labels. All activity records start empty.
- `src/services/` owns persisted writes and reads. Keep SQL identifiers static or limited to compiled table definitions and bind every user value. Refresh view queries after successful writes.
- `tests/` covers service invariants on real SQLite through the Node adapter. Add component checks under `tests/components/`. Commands are in the README.

## Data invariants

A posting stores one amount in integer paise. A transfer is one row with two account references. A posting and its audit revision share one database transaction. Keep one request ID per form submission so a retry cannot duplicate the original posting. Postings have an exclusive upper bound in period queries. Combined balances include archived accounts. Account opening balance and date stay fixed from creation. A monthly opening balance is separate from openings posted within that month.

Rules use local calendar dates and wall-clock time. The app follows device timezone for future occurrences. Completed and past occurrence instants stay fixed. DST gaps resolve to the first valid instant and folds use the earlier offset. The generator expands up to 14 calendar days (today plus the next 13) and backfills up to the most recent 90 dates. Earlier existing records are retained. A future one-off task and the first date of a future recurring task stay visible and editable ahead of that window. Their alerts start entering native reconciliation only when the trigger falls within the horizon. A changed medication time creates a replacement rule for future doses. Tasks support moving one occurrence or editing that occurrence and the remainder of the series. A future-series edit that would intersect already completed later occurrences is rejected to preserve the series history. A scheduled dose or task never changes status merely because time passed or its notification was dismissed.

All alerts are dated one-shots, including routines, so cancellation, snooze and timezone changes can be reconciled by logical key. Reconciliation persists intent, matches the native pending metadata, cancels stale jobs and creates missing jobs. Retained IDs are not exported. There is no background renewal. The 56-job cap gives active channels an initial share before filling the remaining slots in time order. Coverage labels are the last successfully registered job per channel. Only target-device observations establish delivery under device-specific OS policies.

## Privacy and extensions

`plugins/with-offline-release.cjs` removes Internet, legacy external storage and overlay permissions from the release manifest. Development builds keep it for Metro. Re-run prebuild when the Expo config changes and inspect the merged release manifest. No remote telemetry or app updates are configured.

JSON format version 1 is independent of the SQLite schema version. If extending the format, update validation, reference checks, snapshot ordering and replacement together. Define how to migrate earlier backups before changing the supported version. Exports omit native jobs. Clean installations can restore directly during onboarding. Clear data replaces user records and preferences and re-seeds categories. Any files already shared remain in their chosen destinations.

Period tracking is the one scope addition to the PRD. It records dates and optional notes under Health. An entry can remain in progress, and date ranges cannot overlap. Calendar dates are stored independent of timezone. Period logs participate in backup, restore and clear-data. Predictions, fertility estimates and cycle notifications are outside this implementation.

The included release checklist distinguishes host-side checks from native and physical-device evidence. Update it when testing a new device or making a change to permissions, migration or notification behavior.
