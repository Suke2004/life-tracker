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
