export const personalMigration = `
  CREATE TABLE wellness_logs (
    id TEXT PRIMARY KEY NOT NULL,
    local_date TEXT NOT NULL UNIQUE,
    mood TEXT CHECK(mood IN ('low','uneasy','okay','good','bright')),
    energy INTEGER CHECK(energy BETWEEN 1 AND 3),
    stress INTEGER CHECK(stress BETWEEN 1 AND 3),
    flow TEXT CHECK(flow IN ('none','spotting','light','medium','heavy')),
    pain INTEGER CHECK(pain BETWEEN 0 AND 10),
    symptoms TEXT NOT NULL,
    note TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE trusted_contacts (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    phone TEXT NOT NULL UNIQUE,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE safety_check_in (
    id INTEGER PRIMARY KEY CHECK(id=1),
    due_at INTEGER NOT NULL,
    label TEXT
  );
`;
