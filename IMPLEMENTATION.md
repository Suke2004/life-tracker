# P0 implementation checklist

| TRD increment | PRD coverage | Verification |
| --- | --- | --- |
| 1. Foundation | F01–F04, F09 navigation | Migrations, settings and ledger. Gate on A01/A02. |
| 2. Daily logging | F02–F05, F08, F09, period tracker | Finance screens, home, water and sleep. Check A03/A06 and restart persistence. |
| 3. Occurrences and alerts | F06–F09 | Medication and task occurrences, snooze, schedule edits and native reconciliation. Check A04/A05/A09/A11. |
| 4. Reports and privacy | F10–F11 and accessible controls across F01–F11 | Monthly reconciliation, CSV, backup validation and replacement. Check A07/A10/A12. |
| 5. Release | F01–F11 and period tracker | Run automated checks, build APK, record Android/offline evidence and remaining device cases. Check A08/A11. |

Period tracking extends Health with manually entered dates, optional notes, history and backup. Predictions and cycle alerts are out of scope.

