import type { Database } from './types';
import { healthMigration } from './health-migration';
import { scheduleMigration } from './schedule-migration';

export const migrations = [
  `
  CREATE TABLE settings (key TEXT PRIMARY KEY NOT NULL, value_json TEXT NOT NULL);
  CREATE TABLE accounts (
    id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL CHECK(length(trim(name)) > 0),
    type TEXT NOT NULL CHECK(type IN ('cash','bank','wallet','other')),
    opening_balance_paise INTEGER NOT NULL CHECK(abs(opening_balance_paise) <= 99999999999),
    opened_at INTEGER NOT NULL, archived_at INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
  );
  CREATE TABLE categories (
    id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('income','expense')),
    archived_at INTEGER
  );
  INSERT INTO categories (id,name,kind) VALUES
    ('salary','Salary','income'), ('gift','Gift','income'), ('income-other','Other','income'),
    ('food','Food','expense'), ('transport','Transport','expense'), ('shopping','Shopping','expense'),
    ('home','Home','expense'), ('health','Health','expense'), ('bills','Bills','expense'),
    ('expense-other','Other','expense');
  CREATE TABLE transactions (
    id TEXT PRIMARY KEY NOT NULL, kind TEXT NOT NULL,
    amount_paise INTEGER NOT NULL CHECK(typeof(amount_paise) = 'integer' AND amount_paise BETWEEN 1 AND 99999999999),
    from_account_id TEXT REFERENCES accounts(id), to_account_id TEXT REFERENCES accounts(id),
    category_id TEXT REFERENCES categories(id), reason TEXT NOT NULL CHECK(length(trim(reason)) > 0), note TEXT,
    occurred_at INTEGER NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted_at INTEGER,
    client_request_id TEXT NOT NULL UNIQUE,
    CHECK ((kind='income' AND from_account_id IS NULL AND to_account_id IS NOT NULL AND category_id IS NOT NULL) OR
           (kind='expense' AND from_account_id IS NOT NULL AND to_account_id IS NULL AND category_id IS NOT NULL) OR
           (kind='transfer' AND from_account_id IS NOT NULL AND to_account_id IS NOT NULL AND from_account_id <> to_account_id AND category_id IS NULL))
  );
  CREATE INDEX transactions_time ON transactions(occurred_at);
  CREATE INDEX transactions_from ON transactions(from_account_id);
  CREATE INDEX transactions_to ON transactions(to_account_id);
  CREATE INDEX transactions_category ON transactions(category_id);
  CREATE TABLE transaction_revisions (
    id TEXT PRIMARY KEY NOT NULL, transaction_id TEXT NOT NULL REFERENCES transactions(id),
    operation TEXT NOT NULL CHECK(operation IN ('create','update','delete')), before_json TEXT, after_json TEXT,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX revisions_transaction ON transaction_revisions(transaction_id);
  `,
  healthMigration,
  scheduleMigration,
];

export async function migrate(db: Database) {
  await db.execAsync('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;');
  await db.atomic(async tx => {
    const version = (await tx.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
    if (version > migrations.length) throw new Error('Open this database with a newer LifeTrack version.');
    for (let i = version; i < migrations.length; i++) {
      await tx.execAsync(migrations[i]);
      await tx.execAsync('PRAGMA user_version=' + (i + 1));
    }
  });
}
