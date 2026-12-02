# Security and privacy

Please report a vulnerability privately through the repository host’s private vulnerability reporting feature when available. If it is unavailable, contact the maintainer privately through the repository host. Include the affected version, platform, impact and the smallest reproduction using synthetic records. Keep personal logs, contacts, backups, credentials and signing material out of public reports.

LifeTrack’s standalone Android build stores records in app-private SQLite and disables Android cloud backup. SQLite relies on the OS for storage protection. Optional app lock controls access through LifeTrack. JSON and CSV exports can contain private data and are readable by their recipients. Location sharing hands a draft to the phone’s messaging app after the user requests it. [Privacy details](docs/WELLNESS-SAFETY.md)
