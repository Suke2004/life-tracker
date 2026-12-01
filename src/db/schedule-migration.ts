export const scheduleMigration = `
  CREATE TABLE medications (
    id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, dose_text TEXT NOT NULL, instructions TEXT,
    active INTEGER NOT NULL CHECK(active IN (0,1)), created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
  );
  CREATE TABLE tasks (
    id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL, description TEXT,
    priority TEXT NOT NULL CHECK(priority IN ('low','normal','high')), archived_at INTEGER,
    created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
  );
  CREATE TABLE schedule_rules (
    id TEXT PRIMARY KEY NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('medication','task')),
    owner_id TEXT NOT NULL, title TEXT NOT NULL, frequency TEXT NOT NULL CHECK(frequency IN ('once','daily','weekly')),
    local_time TEXT NOT NULL, weekdays_mask INTEGER NOT NULL CHECK(weekdays_mask BETWEEN 0 AND 127),
    start_local_date TEXT NOT NULL, end_local_date TEXT, timezone_id TEXT NOT NULL,
    lead_minutes INTEGER NOT NULL CHECK(lead_minutes BETWEEN 0 AND 1440),
    enabled INTEGER NOT NULL CHECK(enabled IN (0,1)), notify INTEGER NOT NULL CHECK(notify IN (0,1)),
    revision INTEGER NOT NULL CHECK(revision >= 1), created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
    generated_through TEXT, CHECK(end_local_date IS NULL OR end_local_date >= start_local_date)
  );
  CREATE INDEX rules_owner ON schedule_rules(kind,owner_id);
  CREATE TABLE occurrences (
    id TEXT PRIMARY KEY NOT NULL, rule_id TEXT NOT NULL REFERENCES schedule_rules(id),
    occurrence_key TEXT NOT NULL UNIQUE, local_date TEXT NOT NULL, planned_at INTEGER NOT NULL, due_at INTEGER NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('pending','taken','skipped','completed','canceled')), actual_at INTEGER,
    snooze_until INTEGER, note TEXT, rule_revision INTEGER NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
    override_at INTEGER, override_date TEXT, override_time TEXT,
    canceled_by_rule INTEGER NOT NULL CHECK(canceled_by_rule IN (0,1))
  );
  CREATE INDEX occurrences_due ON occurrences(due_at,status);
  CREATE INDEX occurrences_rule ON occurrences(rule_id);
  CREATE TABLE notification_jobs (
    id TEXT PRIMARY KEY NOT NULL, occurrence_id TEXT REFERENCES occurrences(id), logical_key TEXT NOT NULL UNIQUE,
    native_notification_id TEXT, trigger_at INTEGER NOT NULL,
    desired_state TEXT NOT NULL CHECK(desired_state IN ('scheduled','canceled')),
    sync_state TEXT NOT NULL CHECK(sync_state IN ('pending','scheduled','canceled','error')),
    last_error TEXT, revision INTEGER NOT NULL, updated_at INTEGER NOT NULL
  );
  CREATE INDEX jobs_sync ON notification_jobs(sync_state,trigger_at);
`;
