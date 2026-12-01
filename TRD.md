# LifeTrack — Technical Requirements Document

**Version:** 1.0 | **Date:** 1 December 2026 | **Companion:** PRD.md

## 1. Technical objective

Ship an installable Android-first, offline mobile application with deterministic financial calculations, persistent logs, device-local reminders and local exports. Prioritize a small, maintainable codebase over infrastructure. No server, API keys, login or external LLM is required for P0. This is an implementation specification, not a claim that an app has already been built or tested.

## 2. Stack and architecture

| Layer | Decision |
|---|---|
| Mobile runtime | React Native + Expo + TypeScript (strict) |
| Navigation | Expo Router, five tabs plus modal forms |
| Persistence | expo-sqlite, migration files, repositories and bound SQL parameters |
| UI state | React state/context; optional Zustand for transient settings/UI state only |
| Forms | React Hook Form + Zod, or simple controlled forms with shared Zod schemas |
| Notifications | expo-notifications, OS-local scheduling, Android channels |
| Dates | date-fns plus compatible timezone utilities, or an equivalent tested library |
| Charts | Simple accessible React Native SVG bars/lines via react-native-svg; no heavy chart dependency required |
| Export/import | expo-file-system, expo-sharing, expo-document-picker |
| Optional app lock | expo-local-authentication and expo-secure-store; P1 unless required upfront |
| Tests | Jest/jest-expo + React Native Testing Library; SQLite integration and physical-device tests |
| Build | Expo development build; EAS APK preview or local Android build |

Install dependencies compatible with the current stable Expo SDK using `npx expo install` where appropriate. Commit the lockfile; avoid hard-coding an unverified SDK number. Validate with `npx expo-doctor`. Use a native development build for notification/permission behavior and final acceptance, not just Expo Go.

```mermaid
flowchart TD
  A[Expo screens and forms] --> B[Feature services and validation]
  B --> C[SQLite repositories]
  C --> D[(Local SQLite database)]
  B --> E[Reminder reconciliation service]
  E --> F[Native notification scheduler]
  F --> G[Android notification center]
  G --> A
  C --> H[Report and backup services]
  H --> I[CSV or JSON file and share sheet]
```

All domain writes pass through services; screens must not write SQL directly. SQLite is the source of truth, not a second balance cache or a global state store. UI updates after a successful commit. Notification scheduling is a recoverable side effect, separate from database transactions.

## 3. Repository layout

```text
lifetrack/
  app/
    _layout.tsx
    onboarding.tsx
    (tabs)/
      _layout.tsx
      index.tsx
      money.tsx
      health.tsx
      schedule.tsx
      reports.tsx
    transaction/edit.tsx
    medicine/edit.tsx
    occurrence/[id].tsx
    settings.tsx
  src/
    components/
    features/{finance,hydration,medication,sleep,schedule,reports}/
    db/{client,migrations,repositories}/
    services/{ledger,occurrences,notifications,backup,export}/
    domain/{types,schemas,money,time}/
    hooks/
    theme/
  tests/{unit,integration,components}/
  app.config.ts
  eas.json
  README.md
  PRD.md
  TRD.md
```

Use feature-specific components instead of a monolithic screen. Do not add a backend directory, authentication framework or redundant database ORM in P0.

## 4. Data model

Use UUID text IDs generated locally. Store instants as UTC epoch milliseconds (INTEGER); store recurrence rules as local wall-clock values with an IANA timezone policy. Local-day grouping is computed from timestamps and the configured reporting timezone. Use `created_at`, `updated_at` on mutable tables. All money amounts are safe integer paise; validate JavaScript safe-integer limits and practical amount bounds. Database schema below is normative at the logical level; implement concrete SQL migrations with foreign keys, indexes and constraints.

| Table | Important fields / constraints |
|---|---|
| settings | key PK, value_json; typed validation for INR, timezone, theme, goals, quiet hours, hydration cadence, medication grace and reminder policy |
| accounts | id PK, name, type (cash/bank/wallet/other), opening_balance_paise signed integer, opened_at, archived_at nullable; prevent hard delete with history |
| categories | id PK, name, kind (income/expense), archived_at; seed categories with stable IDs |
| transactions | id PK, kind (income/expense/transfer), amount_paise > 0, from_account_id nullable FK, to_account_id nullable FK, category_id nullable FK, reason nonblank, note nullable, occurred_at, created_at, updated_at, deleted_at nullable, client_request_id UNIQUE |
| transaction_revisions | id PK, transaction_id FK, operation (create/update/delete), before_json nullable, after_json nullable, created_at; no app UI to mutate revisions |
| water_logs | id PK, volume_ml positive integer, occurred_at, created_at, updated_at |
| medications | id PK, name, dose_text, instructions nullable, active, created_at, updated_at |
| schedule_rules | id PK, kind (medication/task/hydration/bedtime/wake), owner_id nullable (typed by kind, validate in service), title, frequency (once/daily/weekly/interval), local_time nullable HH:mm, weekdays_mask nullable, interval_minutes nullable, start_local_date, end_local_date nullable, timezone_id, lead_minutes, enabled, revision, created_at, updated_at |
| tasks | id PK, title, description nullable, priority, archived_at nullable, created_at, updated_at |
| occurrences | id PK, rule_id FK, occurrence_key UNIQUE, planned_at, due_at, status (pending/taken/skipped/completed/canceled), actual_at nullable, snooze_until nullable, note nullable, rule_revision, created_at, updated_at |
| sleep_logs | id PK, started_at, ended_at, note nullable, created_at, updated_at; CHECK ended_at > started_at |
| notification_jobs | id PK, occurrence_id nullable FK, logical_key UNIQUE, native_notification_id nullable, trigger_at, desired_state (scheduled/canceled), sync_state (pending/scheduled/canceled/error), last_error nullable, revision, updated_at |

Represent multiple daily medication times with separate schedule rules linked to the same medication. An occurrence key is deterministic from rule ID and logical scheduled local date/time (plus recurrence slot if necessary); revisions must not create duplicate completed doses. Medication/task occurrence history must remain accessible after rules are disabled. For hydration/bedtime alerts, lightweight scheduled jobs need not create medication/task occurrence history.

### Ledger SQL constraints and indexes

Use one transaction row per financial event. Enforce the following equivalent CHECK logic:

```sql
CHECK (amount_paise > 0),
CHECK (length(trim(reason)) > 0),
CHECK (
 (kind = 'income' AND from_account_id IS NULL AND to_account_id IS NOT NULL AND category_id IS NOT NULL)
 OR (kind = 'expense' AND from_account_id IS NOT NULL AND to_account_id IS NULL AND category_id IS NOT NULL)
 OR (kind = 'transfer' AND from_account_id IS NOT NULL AND to_account_id IS NOT NULL
     AND from_account_id <> to_account_id AND category_id IS NULL)
)
```

Also validate account status, category kind, date bounds and unique submission IDs in the service layer. Enforce non-null for fields shown as required. Use soft-delete for posted transactions and retain an immutable-by-application revision record (not tamper-proof against device access).

Enable `PRAGMA foreign_keys = ON` for each connection, and WAL where supported. Index transactions by occurred_at, from_account_id, to_account_id and category_id; water logs by occurred_at; occurrences by rule_id and due_at/status; sleep logs by ended_at; notification_jobs by sync_state and trigger_at. Keep unique indexes on occurrence_key, logical_key and client_request_id. Use `PRAGMA user_version` or a schema_migrations table with atomic forward migrations; never drop user data on upgrade.

## 5. Financial implementation

Convert decimal amount strings to paise by parsing whole and fractional digits, padding the fraction to two digits, and validating the resulting integer. Do not compute money as floating-point rupees. Format at the UI boundary.

```sql
-- Current account balance; exclude deleted or future events.
SELECT a.id,
       a.opening_balance_paise + COALESCE(SUM(
         CASE WHEN t.to_account_id = a.id THEN t.amount_paise ELSE 0 END
         - CASE WHEN t.from_account_id = a.id THEN t.amount_paise ELSE 0 END
       ), 0) AS balance_paise
FROM accounts a
LEFT JOIN transactions t
  ON (t.from_account_id = a.id OR t.to_account_id = a.id)
  AND t.deleted_at IS NULL AND t.occurred_at <= :as_of
WHERE a.opened_at <= :as_of
GROUP BY a.id;
```

The combined balance includes archived accounts so archiving never silently destroys money. Account creation must not classify opening balance as income. Make opening amount/time immutable after the first posted event, or use an explicitly audited correction operation; for fast MVP, prefer immutability. Display archived accounts separately. Reject new entries to archived accounts, but allow correction/deletion of their existing history where valid.

Each create/update/delete and revision row is committed atomically using an exclusive SQLite transaction or a serialized transaction wrapper. Disable duplicate form submission and reuse a stable request ID on retry. A transfer uses one row and is not two independent expenses/incomes. No persisted running balance field is necessary. After commit, invalidate/reload all affected summary queries; never optimistically claim saved before persistence.

For historical monthly reports, use an exclusive upper bound for period ends: `occurred_at >= start AND occurred_at < end`. Opening balance uses all postings before start and accounts opened before start. Closing balance includes postings and opening balances before end (or now for a partial current month). Show new-account opening balances as a separate adjustment in the reconciliation: closing = opening + net cash flow + opening balances of accounts created during the period. Do not count that adjustment as income. Include zero-category/empty data gracefully. Compare previous month on clearly labeled periods.

## 6. Services and contracts

| Service | Interface (illustrative TypeScript) |
|---|---|
| ledger | create(input, requestId), update(id, patch), softDelete(id), balances(asOf), list(filters), monthSummary(month, tz) |
| water | add(volumeMl, occurredAt), update(id, patch), remove(id), dailySummary(localDate, tz) |
| medicine | createMedication(input), updateMedication(id, patch), disableMedication(id), setDoseStatus(occurrenceId, status, actualAt), snooze(occurrenceId, minutes) |
| tasks | createTask(input), updateSeries(id, scope, patch), complete(occurrenceId), cancel(occurrenceId), listUpcoming(range) |
| sleep | add(startedAt, endedAt), update(id, patch), remove(id), summary(range, tz) |
| occurrences | materializeRules(range), listDue(range), deriveDisplayStatus(occurrence, now), reconcileSeriesEdit(ruleId, scope) |
| notifications | permissionStatus(), requestPermission(), reconcile(), scheduleTest(), cancelForOccurrence(id) |
| backup | exportBackup(), validateBackup(file), restoreReplace(validatedBackup) |
| reports | monthSummary(month, tz), categoryBreakdown(month, tz), exportExpenseCsv(month, tz) |

Validate inputs with shared schemas and return discriminated typed errors (validation, conflict, persistence, permission, scheduling, import). Capture safe diagnostics without financial reasons, medical text or other private content. Core functions accept injected clock/timezone for reproducible tests.

## 7. Notification design and recurrence

Use expo-notifications native local scheduling. Create channels for medication, hydration, schedule and sleep. Request Android runtime notification permission on Android 13+, and check whether the user has allowed exact alarms when needed on Android 12+; use best-effort scheduling when exact access is unavailable and surface this explicitly. Check the current Expo SDK/Android API documentation for exact permission status implementation; if no suitable Expo API exists, implement a small native capability or label exact scheduling as unverified rather than guessing. Do not use unrestricted exact alarms for every hydration alert. Do not use JS intervals/background polling for guaranteed closed-app delivery.

### Reconciliation workflow

1. Expand finite, deterministic dated occurrences for medication and tasks over a rolling 14-day window; store pending/completed records separately from notification jobs. Extend on app launch/resume and after rule changes. Generate missed logical occurrences from the saved generation watermark when reopening after a gap, without scheduling notifications for past times; cap/chunk expensive historical generation.
2. For indefinite simple daily/weekly rules, prefer supported native repeating triggers when they fit the local-time rule, with occurrence-aware deep-link resolution. Otherwise use bounded one-shot jobs. Hydration can use fixed repeating wall-clock slots inside waking hours when the platform supports them. Never schedule both a repeating alert and a duplicate one-shot alert for the same slot.
3. Compute desired jobs; persist logical IDs and intent before calling native APIs. Include logical key and rule/occurrence identity in notification payload. Query native pending jobs; cancel stale/duplicate IDs, schedule missing jobs, update sync status. If the app crashes after native scheduling but before saving an ID, recover by matching the payload's logical key. Serialize reconciliations.
4. Editing/deleting rules changes only pending/future occurrences as selected; keep historical actual statuses. Snooze stores the new trigger time for the same occurrence; cancel its previous one-shot, or use an occurrence-specific override of a repeating rule without duplicate delivery. If a repeating trigger cannot safely suppress a single instance, use one-shot jobs for that rule and disclose the scheduling horizon.
5. On app foreground, reconcile permissions, clock/timezone changes and pending notifications. Use the rule's timezone/local-wall-clock policy consistently (MVP follows device local time; preserve historical UTC instants). If the device timezone changes, rebuild future pending jobs and retain completed records. Define DST behavior: shift nonexistent local times forward to the next valid instant, use the earlier offset for ambiguous times. Test month boundaries, overnight intervals and timezone changes.
6. Notification tap routes to the appropriate record or today view. For repeating medication/task jobs, resolve the nearest applicable logical occurrence from rule/time and require user confirmation before marking taken/completed. Dismissal never equals completion.

### Reliability policy and known limits

- Native repeating notifications may cover schedules beyond the one-shot window; one-shot rules need the app opened before the configured coverage expires unless a verified native renewal mechanism is implemented. Settings shows `scheduled through` for bounded rules, plus a renewal prompt before expiry where feasible.
- Never promise exact-time or reboot delivery without verifying on the target phone. Force-stop, OEM battery restrictions, disabled channels, DND and denied permissions may interrupt delivery. Explain how to recover (reopen and reconcile, enable settings as needed). If reboot rescheduling fails in the dev build and is critical to the use case, add/test a native boot receiver or document the gap; do not mark the test passed.
- For medicine reminders, default to generic lock-screen text and no dosing recommendations. No automatic repeat dosing after an unlogged alert. Provide a due list and notification test. The app is not a substitute for a medically necessary alarm system.
- Quiet hours apply to hydration by default; user-set time-critical medication and task alerts are independently configured. Onboarding explains these settings.
- Physical-device acceptance includes screen lock, app background/swipe-away, reboot, permission revocation, force-stop and battery optimization. Report actual behavior, not guarantees.

## 8. Backup, export and security

No network traffic or third-party analytics is necessary for P0. Store the database in app-private storage. Standard SQLite is not independently encrypted; do not claim at-rest encryption beyond OS protections. For stronger security later, use a tested encrypted SQLite build and protected keys; biometric UI locking alone does not encrypt the database. Review Android auto-backup settings; explicitly disable OS cloud backup by default for sensitive data unless the user opts in through an appropriately supported encrypted workflow.

Export a versioned JSON backup with schemaVersion, exportedAt, appVersion, settings, accounts, categories, transactions/revisions, water logs, medications/rules/occurrences, tasks and sleep logs. Exclude native notification IDs, derived caches and secrets. Use a consistent read transaction/snapshot. Show a privacy warning: P0 exported JSON/CSV is readable by recipients and may contain sensitive data. Offer explicit sharing, not silent upload. Clear temporary export files after sharing or at a later safe cleanup point. Do not place plaintext health or finance data in logs.

Restore: parse with size/type checks; validate schema version, IDs, references, enums, numeric ranges, timestamps and ledger invariants; preview item counts and require explicit replacement confirmation. Offer pre-restore backup. Atomically replace data in FK-safe order within a DB transaction; on failure roll back. Cancel/rebuild native reminders after successful restore. Regenerate notification jobs from rules and preserve actual histories. Do not partially restore an invalid backup or automatically merge conflicting data.

CSV export uses UTF-8, RFC 4180-style quoting (quotes, commas, newlines), ISO timestamps with timezone context, two-decimal currency formatting and spreadsheet formula-injection protection for user-entered text (e.g., prefix potentially executable fields with an apostrophe). Backup JSON preserves raw values. Use platform share sheet for user-controlled export. No public storage permissions unless required for an explicitly chosen file action.

## 9. Reporting and UI behavior

Home and reports read from the same canonical ledger/time-window queries. Aggregate in SQL rather than load entire history for every view. Use simple bars and lists with textual values. Hydration progress can exceed 100%; clamp only the visual bar. Weekly sleep average uses logged days, labels sample size, and never treats absent records as zero. Mark overdue medicine/task instances as derived display states rather than falsely setting them to skipped. Show sync/permission errors on relevant screens, with retry/settings actions. Use loading, empty, error and saved states.

## 10. Testing plan

| Layer | Required cases |
|---|---|
| Unit: money | Parse 0.01, 150, 150.5, 150.50; reject negative, zero, >2 decimals, overflow; format INR; ledger totals match fixture in PRD A01/A02 |
| Integration: ledger | Atomic transfer, rollback on injected failure, soft deletion, revision history, duplicate request ID, account archive, report month boundary, new account opening adjustment, restart persistence |
| Unit: time | Local day/month boundaries in Asia/Kolkata, overnight sleep, elapsed duration, DST gap/fold, timezone change, recurrence uniqueness, no negative duration |
| Integration: occurrences | Multiple medicine times, snooze same ID, completion/cancellation, edit future series, no history rewrite, missed occurrence backfill, reconciliation idempotence |
| Unit/integration: backup | Round trip, invalid JSON/version/FKs, replacement rollback, data consistency, stale native IDs excluded, formula-injection CSV fields |
| Components | Form validation, empty states, disabled save on submit, accessibility labels, tab navigation, filter and quick-add updates |
| Device | Real Android install, airplane mode, local notifications locked/backgrounded/swipe-away/reboot/force-stop, denied permissions, channels, tap routing, app relaunch and restore |

Target: all ledger/time-domain critical cases pass, no P0 blockers in acceptance tests, and explicit documentation of notification limitations. Use mocked notification APIs for unit tests but never count mocks as real-device delivery evidence. If an Expo SQLite runtime cannot run in Jest, run the real SQL integration suite on an Android/emulator harness or compatible SQLite harness and state which environment was used.

## 11. Bootstrap and Android build

```bash
npx create-expo-app@latest lifetrack
cd lifetrack
npx expo install expo-sqlite expo-notifications expo-file-system expo-sharing expo-document-picker react-native-svg expo-dev-client
npm install zod react-hook-form date-fns
npx expo-doctor
npx expo start
```

Use the default Expo Router scaffold if included by the selected template; otherwise follow the compatible router setup. Install the appropriate timezone utilities and test libraries after checking SDK compatibility. Configure `expo-notifications` plugin, app package identifier (e.g., `com.personal.lifetrack`), notification channels and exact-alarm manifest permission only if implementing that feature. Set privacy-safe backup config and test it. Build locally using `npx expo run:android` with Android SDK/JDK configured, or use EAS cloud builds (account and network needed for the build, not app usage).

Example `eas.json`:

```json
{
  "build": {
    "development": { "developmentClient": true, "distribution": "internal" },
    "preview": { "distribution": "internal", "android": { "buildType": "apk" } }
  }
}
```

```bash
npx eas-cli@latest build --platform android --profile preview
```

Use a signed installable APK for personal use. App-store deployment is outside MVP. Do not assume EAS credentials, Android SDK, or physical device access are available; record blockers in the handoff.

## 12. Implementation order and release gate

- Increment 1: scaffold and tabs; typed settings, migrations, accounts and ledger. Pass finance tests before implementing analytics.
- Increment 2: finance screens and dashboard; water/sleep CRUD, time tests.
- Increment 3: medicine/task rules, occurrence engine, permissions and local notifications. Verify on target phone early.
- Increment 4: reports/CSV, backup/restore, accessibility, error states.
- Increment 5: offline acceptance, regression tests, APK, README and known-issues record.

Definition of done: runnable source, locked dependencies, versioned DB migrations, all P0 screens backed by actual data, critical tests, clean-install and restart demonstration, installable APK or an explicit build blocker with reproducible commands, and documented notification coverage/limits. No fake records, placeholder buttons, simulated alerts or hidden TODOs presented as working features.

## 13. Extension plan

P1 adds budgets, habits, lending, subscriptions, savings goals and optional deterministic quick text capture. Natural-language parsing must generate an editable preview, not post ambiguous transactions. P2 can add encrypted cloud sync, Google Calendar, optional biometric lock if not already added, wearable import and AI summaries. Preserve stable IDs and service boundaries for future sync, but do not build a sync engine now. Never transmit health or finance data to an AI API without explicit informed user control.

## 14. Official technical references

- Expo SQLite: https://docs.expo.dev/versions/latest/sdk/sqlite/
- Expo Notifications: https://docs.expo.dev/versions/latest/sdk/notifications/
- Expo notification platform limitations: https://docs.expo.dev/push-notifications/what-you-need-to-know/
- Expo permissions: https://docs.expo.dev/guides/permissions/
- Expo SecureStore: https://docs.expo.dev/versions/latest/sdk/securestore/
- Expo FileSystem: https://docs.expo.dev/versions/latest/sdk/filesystem/
- Expo Sharing: https://docs.expo.dev/versions/latest/sdk/sharing/

These references support the proposed APIs; verify exact signatures against the SDK installed in the repository. This document does not assert that the app or notification implementation has been executed.
