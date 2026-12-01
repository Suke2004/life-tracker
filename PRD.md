# LifeTrack — Product Requirements Document

**Version:** 1.0 | **Status:** Proposed MVP | **Date:** 1 December 2026
**Target:** Personal-use Android mobile application; iOS compatibility is a secondary goal.

## 1. Product definition

LifeTrack is a private, offline-first personal tracker that brings money, health routines and daily commitments into a single mobile app. It replaces scattered notes, expense spreadsheets and reminder apps with a quick logging workflow and a dashboard showing what needs attention.

The product is initially for one person. No account creation, subscription, social functionality or internet connection is required. T/R is interpreted as money paid/transferred and money received; internal transfers are treated separately to avoid double-counting income or expenses. This interpretation should be confirmed if T/R means something else.

### Goals

- Record a routine activity or financial transaction in a few taps.
- Display an accurate, immediately updated balance for each account and all tracked accounts combined.
- Deliver configurable reminders for water, medicines, tasks and bedtime.
- Provide useful daily and monthly summaries without manual calculations.
- Retain records locally and support user-controlled backup and export.

### Non-goals for MVP

Automatic UPI/bank/SMS ingestion, bank credentials, health diagnosis, medication recommendations, wearable integrations, cloud sync, multi-user support, AI chat, automatic sleep sensing, and a web dashboard. Do not present the app as a clinical or emergency reminder system.

## 2. User and experience principles

Primary user: an individual managing personal money, routines and commitments from a phone. Optimize for one-handed use, minimal typing, visible confirmation and easy corrections. Use INR (₹), integer paise internally, and the device's local timezone, initially Asia/Kolkata. Support light/dark appearance, accessible labels and text contrast. Health targets and medicine instructions are user-defined, not prescribed by the app.

## 3. Scope and priorities

P0 = mandatory for usable first release. P1 = next increment. P2 = optional later.

| ID | Module | Priority | Requirements |
|---|---|---|---|
| F01 | Onboarding | P0 | Choose currency (INR in MVP), add an account with opening balance, set hydration/quiet hours, optionally enable notifications. Skipping permissions does not block use. |
| F02 | Accounts | P0 | Create, rename and archive cash, bank, wallet or custom accounts; show individual and total balances; never delete an account with transaction history. UPI is a payment method, not a separate balance unless backed by a separate wallet. |
| F03 | Money in/out | P0 | Add income or expense with amount, reason/description, category, account, date/time and optional note; edit/delete with confirmation; search and filter history. |
| F04 | Transfers | P0 | Move money between distinct tracked accounts in a single operation; preserve overall balance; exclude internal transfers from income and expense totals. |
| F05 | Hydration | P0 | Set a daily goal and alert interval within waking hours; quick-add 150/250/500 ml or custom amount, edit/delete entries, display progress and history. Alerts can be paused. |
| F06 | Medicine | P0 | Create medication name, user-entered dose/instructions, start/end dates and daily or selected-weekday times; mark a specific dose taken/skipped, snooze, and show overdue/unlogged history. No automatic dose advice or extra dose scheduling. |
| F07 | Schedule | P0 | Create tasks/events with date/time, description, priority, reminder lead time and optional daily/weekly recurrence. Mark complete, edit, cancel or snooze; show overdue items. |
| F08 | Sleep | P0 | Manually enter actual bedtime and wake time, including overnight sleep; calculate elapsed duration; show last seven days and monthly average. Optional bedtime/wake reminders are configurable. |
| F09 | Dashboard | P0 | Show combined balance, today's expense, water progress, next scheduled medication, last logged sleep and upcoming tasks. Cards deep-link to detail; offer one-tap quick add. |
| F10 | Reports | P0 | Choose a calendar month; show income, expenses, net cash flow, category breakdown, daily expense trend and opening/closing balances; provide CSV expense export. |
| F11 | Privacy and backup | P0 | No login/network dependency; export a versioned backup, preview and restore it with confirmation; clear data with explicit confirmation; generic lock-screen reminders by default. |
| F12 | Budgets | P1 | Set monthly overall/category budget; warn at configurable thresholds and show remaining amount. |
| F13 | Habits | P1 | User-defined daily/weekly habits, check-ins and streaks. |
| F14 | Lending | P1 | Track receivables/payables, due dates and settlements linked to actual transactions; avoid double-counting loan principal as ordinary consumption. |
| F15 | Recurring payments | P1 | Subscription renewal reminders, recurring bills, upcoming cost summary. No automatic financial posting without explicit opt-in. |
| F16 | Goals | P1 | Savings targets, goal deadlines and progress; goal allocations must not create fictitious account balances. |
| F17 | Quick text entry | P1 | Parse constrained inputs such as 'spent 150 on lunch'; show an editable preview and require confirmation before saving. |
| F18 | Additional insights | P2 | Spending anomaly comparisons, forecasts with uncertainty, mood/journal, fitness, calendar integration, encrypted cloud backup, optional AI assistant. |

## 4. Information architecture and navigation

Use five bottom tabs: **Home**, **Money**, **Health**, **Schedule**, **Reports**. Settings is accessible from Home. A global quick-add action presents transaction, water, medication check-in, task and sleep forms. Health contains three subviews: Water, Medicines, Sleep. Money contains Accounts, Transactions and Transfers. Reports defaults to the current month.

### Screen requirements

| Screen | Main content | Primary action |
|---|---|---|
| Onboarding | Currency, initial account, notification explanation, routine settings | Finish setup |
| Home | Today's status, balance, upcoming timeline, overdue items | Quick add |
| Money | Total and account balances, transactions, filters | Add transaction / transfer |
| Transaction form | Type, amount, account(s), category, reason, date/time, note | Save |
| Health / Water | Goal progress, preset volumes, daily log | Add water |
| Health / Medicines | Today’s planned doses and statuses, medication schedules | Mark taken / skipped |
| Health / Sleep | Last session, history, weekly average | Log sleep |
| Schedule | Today, upcoming, overdue and completed; optional calendar view | Add task |
| Reports | Month selector, summary, breakdown and simple charts | Export CSV |
| Settings | Reminder permissions/status, quiet hours, privacy, backup/restore, theme | Save preferences |

Use standard mobile components rather than complex animation. Use a keyboard-friendly numeric amount field, visible save state, readable empty/error screens and a consistent date/time picker. Show honest empty states (no sleep logged, no dose configured), not simulated user data.

## 5. Core product rules

### Finance

- Amount must be strictly positive, valid INR with no more than two decimal places. Direction comes from transaction type.
- Income/expense requires an account and a nonblank reason; category can default to Other. Transfer requires two distinct accounts and a reason (can default to 'Internal transfer').
- Current balance = account opening balance + incoming money − outgoing money. Internal transfers debit one account and credit another. All changes recalculate affected balances after commit.
- An account may have a negative balance; warn but do not silently reject a valid expense. No credit limit or debt inference in MVP.
- Opening balance is not income. Require transaction timestamp to be at or after the opening timestamp; future-dated financial activity belongs in Schedule and is not posted to actual balance.
- Editing/deleting is allowed with a clear confirmation and immediate recalculation. Preserve an audit-friendly local history of revisions.
- Month totals use the selected local calendar month's boundaries; category totals exclude transfers. Net cash flow = income − expenses. Opening/closing balance considers all accounts that existed at the respective boundary, including archived accounts with historical records.

### Health and schedule

- Hydration goal is configurable; an alert is a prompt to log/drink water, not a medical recommendation. Logged volume can exceed target. Do not infer intake from a reminder dismissal.
- Quiet hours suppress hydration alerts, not explicitly scheduled medications/tasks by default. Allow users to configure channels and understand this difference.
- Medicine schedule represents user-entered instructions only. A scheduled dose is distinct from the medicine definition. A reminder is not proof a dose was taken. An unlogged dose becomes overdue after its due time plus a configurable grace interval; it is not automatically marked skipped or taken.
- Snooze delays the reminder for the same occurrence and must not create another medication dose. Taken/skipped/completed occurrences cancel their pending reminders.
- Sleep duration uses actual start/end timestamps; end must be after start and no later than now. Prevent accidental overlapping sessions; group sleep sessions by wake date and sum nonoverlapping sessions for daily totals. Display missing logs as missing, not zero sleep.
- Daily/weekly task recurrence uses local wall-clock time. Completion applies to one occurrence, not the entire recurring series. Define an edit scope (this occurrence or future occurrences) and preserve completed history.

## 6. Reports

**Daily Home:** today's posted expense, balance, water consumption/goal, planned and unlogged doses, task status, most recent sleep and next reminder.

**Monthly Money:** opening balance, income, expense, net flow, closing balance, category share, daily spending line/bar chart and previous-month comparison when data exists. Label historical/partial months correctly and do not divide by zero.

**CSV:** include date/time, type, amount (decimal INR), account, category, reason and note; report export includes expenses only by default. A full transaction export can be offered separately. Full backup contains all modules, not just finances.

## 7. Notifications and reliability

Use device-local notifications. Request permission in context, display current permission/scheduling status, provide a test notification and link to system settings. Reminders must be individually configurable, editable and cancelable. Notification taps open the relevant screen/occurrence.

MVP must reconcile missing/stale scheduled reminders on launch and resume, and test Android background, swipe-away, reboot and battery-saving cases. Explain any tested limitations (including force-stop and denied exact-alarm access). Reminders may be delayed or suppressed by OS policies, so the application cannot guarantee time-critical medication delivery. Never claim reminder delivery unless the platform reports it. A due list must remain useful without permissions.

## 8. Acceptance criteria

| ID | Acceptance test |
|---|---|
| A01 | Starting with Bank ₹10,000 and Cash ₹1,000, expense ₹250 from Bank, income ₹2,000 to Bank and transfer ₹500 Bank → Cash produce Bank ₹11,250, Cash ₹1,500, total ₹12,750. Income = ₹2,000, expense = ₹250; transfer excluded. |
| A02 | Changing the expense from ₹250 to ₹300 decreases total by ₹50; deleting it reverses the full ₹300. A failed transfer cannot change either account. |
| A03 | Add 250 ml then 500 ml; dashboard displays 750 ml. Deleting the 250 ml log leaves 500 ml. Daily totals reset by date without erasing history. |
| A04 | Mark one due medicine occurrence taken; it has an actual time, its alert is canceled and the next scheduled dose remains unchanged. Snoozing never adds another dose. |
| A05 | Complete Monday's weekly task; Tuesday/next week's unrelated occurrence remains unaffected. Editing a pending task replaces its alert. |
| A06 | Log sleep 23:30 to 07:00 next day; app reports 7h 30m on the wake date. Reject invalid or overlapping intervals. |
| A07 | Month filter, CSV and on-screen totals agree; empty months are supported; opening balances and transfers are not classified as income. |
| A08 | Airplane mode: all logs, reports and permitted local reminders work without a server. After app restart, committed records persist. |
| A09 | Denying notification permission does not prevent tracking; the app shows reminders are unavailable and offers settings guidance. |
| A10 | Export backup, restore into a clean install, and verify all data/totals; corrupted backup does not alter existing data. Show warning before replacing data. |
| A11 | Test notification behavior on a real Android phone with screen locked, app backgrounded, swipe-away, reboot and force-stop; document failures and recovery. |
| A12 | Common screens work without network or sample records; invalid forms show actionable validation messages; rapid repeated Save cannot duplicate a transaction. |

## 9. Success targets (not measured results)

- Common water log in at most two taps; routine transaction in under 15 seconds after onboarding (validate in manual testing).
- No arithmetic inconsistencies across finance test fixtures.
- All committed records survive ordinary restart; backup round trip passes.
- At least one reminder of each configured type is demonstrated on a physical device, with operating-system limitations documented.
- No crash on empty state or malformed user input in tested flows.

## 10. Delivery sequence

1. Foundation: app navigation, local database, settings, account opening and ledger.
2. Money: forms, transactions, transfers, balances and tests.
3. Health and schedule: logs, occurrence generation and local notifications.
4. Home/reports: queries, charts, CSV export, backup/restore and polish.
5. Release gate: physical-device notification tests, offline and persistence tests, installable Android APK.

## 11. Decisions and open questions

Defaults proposed to avoid delaying development: Android-first; single user; offline-only; INR; local timezone; manually entered transactions and sleep; configurable health targets; no backend or AI in P0; name LifeTrack is a working title. Confirm later whether automatic UPI import, iOS support, biometric locking and cloud sync are desired. These are not required to start the MVP.
