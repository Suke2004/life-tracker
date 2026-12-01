export const healthMigration = `
  CREATE TABLE water_logs (
    id TEXT PRIMARY KEY NOT NULL, volume_ml INTEGER NOT NULL CHECK(volume_ml BETWEEN 1 AND 20000),
    occurred_at INTEGER NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
  );
  CREATE INDEX water_time ON water_logs(occurred_at);
  CREATE TABLE sleep_logs (
    id TEXT PRIMARY KEY NOT NULL, started_at INTEGER NOT NULL, ended_at INTEGER NOT NULL, note TEXT,
    created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, CHECK(ended_at > started_at)
  );
  CREATE INDEX sleep_end ON sleep_logs(ended_at);
  CREATE TABLE period_logs (
    id TEXT PRIMARY KEY NOT NULL, start_date TEXT NOT NULL, end_date TEXT, note TEXT,
    created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, CHECK(end_date IS NULL OR end_date >= start_date)
  );
  CREATE INDEX period_start ON period_logs(start_date);
`;
