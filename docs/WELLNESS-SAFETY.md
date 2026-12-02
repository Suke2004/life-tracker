# Wellness, safety and personalization

| Area | What LifeTrack does |
| --- | --- |
| Daily check-in | Record mood, energy, stress, menstrual flow or spotting, pain on a 0–10 scale, symptoms and an optional private note. Open an entry by date to edit or delete it. |
| Wellness history | See which of the last seven days have entries, review moods by day and browse older entries. The summary uses recorded entries. |
| Cycle | Browse logged dates, flow, pain and symptoms and see the next estimated period window. Turn on a local reminder from Cycle. |
| Routine and finances | Log water, sleep, medication, tasks, spending and transfers. Review monthly cash flow, track savings progress and choose optional alerts. |
| Personalize | Choose Orchid, Tide or Peach with System, Light or Dark appearance. Set an optional greeting name, choose which Home summaries appear and reduce motion. The app follows the system’s reduced-motion setting. |
| Privacy | Hide personal details on Home, use generic notifications, block screenshots and protect the app-switcher preview. Optional app lock uses the phone’s credential or strong biometrics. |
| Emergency dialing | Open the phone’s dialer for India’s 112 or a locally configured emergency number. Confirm the call in the phone app. [India’s Emergency Response Support System](https://www.mha.gov.in/emergency-response-support-system-erss) |
| Trusted contacts | Add, edit or remove contacts manually. Start a call, draft a text or attach one current location to a text you review in Messages. Location access is requested when you choose to share. Coordinates stay out of LifeTrack’s database and backups. |
| Personal safety check-in | Set one 15-minute to 4-hour check-in reminder, optionally label it, then check in or cancel. The notification goes to this phone and uses generic wording. The system can delay or suppress it. Arrange follow-up separately with a trusted contact when needed. |
| Backup and restore | Version 2 backups contain journal entries, trusted contacts and preferences. Version 1 backups import with defaults for new preferences. App lock is device-local. Replacing data clears an active safety reminder so an old check-in cannot be restarted from a file. |

Backups are readable JSON. App lock protects access through LifeTrack and the OS protects the app-private SQLite database. Use a trusted destination for any exported file.

## Design references

The [screen design board](SCREEN-DESIGNS.html) covers the five main tabs, each editor, onboarding, Safety, Settings, backup and app lock. Rose, gold, mint, lilac and blue give related actions a consistent look in light and dark mode. Bricolage Grotesque makes headings easy to scan, and DM Sans handles labels and numbers. Secondary form options open under a label that describes what’s inside.

Income drops coins or notes into a piggy bank, spending moves them out, and transfers move them between wallets. Piece counts change with the amount. Health and routine confirmations use details from the entry, such as water volume or the number of scheduled doses. Confirmations follow a successful write or handoff. Reduced motion keeps the message and illustration in a static panel.

- Orchid combines plum and rose with a small warm accent. Tide uses teal and a warm peach accent. Peach pairs warm rose with an amber accent. Each assigns separate surface, text, action, cycle and safety roles. [Adobe color harmonies](https://www.adobe.com/uk/creativecloud/design/discover/color-wheel.html) · [Material color roles](https://m3.material.io/styles/color/the-color-system)
- The journal keeps the first entry lightweight and opens cycle details by date. The calendar uses shape, labels and screen-reader descriptions alongside color. [Daylio](https://daylio.net/) · [Apple Cycle Tracking](https://support.apple.com/en-us/120356) · [NHS period symptom diaries](https://www.nhs.uk/conditions/periods/period-problems/)
- Core text roles are tested at a minimum contrast ratio of 4.5:1 in the six palette and appearance combinations. [W3C contrast guidance](https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html)
