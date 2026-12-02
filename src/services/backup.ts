import { z } from 'zod';
import type { Database, Sql, Bind } from '../db/types';
import { seedCategories } from '../db/seed-categories';
import { instant } from '../domain/input';
import { dayOf } from '../domain/time';
import { accountSchema, categorySchema, revisionSchema, transactionSchema } from './ledger';
import { periodSchema, sleepSchema, waterSchema } from './health';
import { occurrenceSchema, medicineSchema, ruleSchema, taskSchema } from './schedule-model';
import { defaults, readSettings, settingsSchema, writeSettings } from './settings';
import { CONTACT_LIMIT, contactSchema } from './safety';
import { wellnessSchema } from './wellness';

export const BACKUP_VERSION = 2;
export const MAX_BACKUP_BYTES = 10 * 1024 * 1024;
const tableSchemas = {
  accounts: accountSchema, categories: categorySchema, transactions: transactionSchema,
  transaction_revisions: revisionSchema, water_logs: waterSchema, sleep_logs: sleepSchema,
  period_logs: periodSchema, medications: medicineSchema, tasks: taskSchema,
  schedule_rules: ruleSchema, occurrences: occurrenceSchema,
  wellness_logs: wellnessSchema, trusted_contacts: contactSchema,
};

const tables = Object.keys(tableSchemas) as Array<keyof typeof tableSchemas>;
const schema = z.object({
  schemaVersion: z.literal(BACKUP_VERSION), exportedAt: instant, appVersion: z.string().min(1).max(30),
  settings: settingsSchema, accounts: z.array(accountSchema), categories: z.array(categorySchema),
  transactions: z.array(transactionSchema), transaction_revisions: z.array(revisionSchema),
  water_logs: z.array(waterSchema), sleep_logs: z.array(sleepSchema), period_logs: z.array(periodSchema),
  medications: z.array(medicineSchema), tasks: z.array(taskSchema),
  schedule_rules: z.array(ruleSchema), occurrences: z.array(occurrenceSchema),
  wellness_logs: z.array(wellnessSchema), trusted_contacts: z.array(contactSchema).max(CONTACT_LIMIT),
});
export type Backup = z.infer<typeof schema>;
const validatedBrand = Symbol('validated');
export type ValidatedBackup = Backup & { [validatedBrand]: true };

export async function exportBackup(db: Database, appVersion: string, now = Date.now()) {
  return db.atomic(async tx => {
    const result: Record<string, unknown> = { schemaVersion: BACKUP_VERSION, exportedAt: now, appVersion, settings: await readSettings(tx) };
    for (const table of tables) result[table] = await tx.getAllAsync('SELECT * FROM ' + table + ' ORDER BY id');
    return JSON.stringify(result, null, 2);
  });
}

export function validateBackup(text: string, bytes: number, now = Date.now()): ValidatedBackup {
  if (!Number.isInteger(bytes) || bytes < 1 || bytes > MAX_BACKUP_BYTES || text.length > MAX_BACKUP_BYTES) {
    throw new Error('Choose a nonempty LifeTrack backup under 10 MB.');
  }
  let raw: unknown;
  try { raw = JSON.parse(text); }
  catch { throw new Error('This file does not contain valid JSON.'); }
  if (!raw || typeof raw !== 'object' || !('schemaVersion' in raw) || (raw.schemaVersion !== 1 && raw.schemaVersion !== BACKUP_VERSION)) {
    throw new Error('This LifeTrack backup format is unsupported.');
  }
  if (raw.schemaVersion === 1) raw = { ...raw, schemaVersion: BACKUP_VERSION, wellness_logs: [], trusted_contacts: [] };
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw new Error('The backup contains missing or invalid records.');
  const data = parsed.data;
  const invalid = (): never => { throw new Error('The backup contains inconsistent records or references.'); };
  const tooLate = Math.max(now, data.exportedAt);
  // A date-only log can already be today at UTC+14 while the importing
  // phone is still on yesterday's calendar date.
  const latestPeriodDate = dayOf(tooLate + 14 * 3600000, 'UTC');
  for (const table of tables) {
    if (new Set(data[table].map(row => row.id)).size !== data[table].length) invalid();
  }
  if (new Set(data.transactions.map(row => row.client_request_id)).size !== data.transactions.length ||
      new Set(data.occurrences.map(row => row.occurrence_key)).size !== data.occurrences.length ||
      new Set(data.wellness_logs.map(row => row.local_date)).size !== data.wellness_logs.length ||
      new Set(data.trusted_contacts.map(row => row.phone)).size !== data.trusted_contacts.length ||
      data.wellness_logs.some(row => row.local_date > latestPeriodDate)) invalid();
  const accounts = new Map(data.accounts.map(row => [row.id, row]));
  if (data.settings.savingsGoal && !accounts.has(data.settings.savingsGoal.accountId)) invalid();
  const categories = new Map(data.categories.map(row => [row.id, row]));
  const postings = new Map(data.transactions.map(row => [row.id, row]));
  const medications = new Map(data.medications.map(row => [row.id, row]));
  const tasks = new Map(data.tasks.map(row => [row.id, row]));
  const rules = new Map(data.schedule_rules.map(row => [row.id, row]));
  if (data.accounts.some(row => row.opened_at > tooLate) || data.water_logs.some(row => row.occurred_at > tooLate)) invalid();
  for (const item of ['income', 'expense'] as const) {
    if (!data.categories.some(row => row.kind === item && row.archived_at === null)) invalid();
  }
  function checkPosting(row: z.infer<typeof transactionSchema>) {
    if (row.occurred_at > tooLate) invalid();
    for (const id of [row.from_account_id, row.to_account_id]) {
      if (!id) continue;
      const account = accounts.get(id);
      if (!account || row.occurred_at < account.opened_at) invalid();
    }
    if (row.category_id && categories.get(row.category_id)?.kind !== row.kind) invalid();
  }
  for (const row of data.transactions) checkPosting(row);
  const audited = new Set<string>();
  for (const row of data.transaction_revisions) {
    try {
      const live = postings.get(row.transaction_id);
      if (!live || (row.before_json === null) !== (row.operation === 'create') || row.after_json === null) invalid();
      const changes = [row.before_json, row.after_json].flatMap(value => value ? [transactionSchema.parse(JSON.parse(value))] : []);
      for (const change of changes) {
        if (!live || change.id !== live.id || change.client_request_id !== live.client_request_id) invalid();
        checkPosting(change);
      }
      if (row.operation === 'create') audited.add(row.transaction_id);
    } catch { invalid(); }
  }
  if (audited.size !== postings.size) invalid();
  for (const rule of data.schedule_rules) {
    if (rule.kind === 'medication') {
      const medicine = medications.get(rule.owner_id);
      if (!medicine || rule.frequency === 'once' || (rule.enabled && !medicine.active)) invalid();
    } else {
      const task = tasks.get(rule.owner_id);
      if (!task || (rule.enabled && task.archived_at !== null)) invalid();
    }
  }
  for (const row of data.occurrences) {
    const rule = rules.get(row.rule_id);
    const oldKeyPrefix = row.rule_id + ':' + row.local_date + 'T';
    if (!rule || !row.occurrence_key.startsWith(oldKeyPrefix) ||
        !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(row.occurrence_key.slice(oldKeyPrefix.length)) ||
        row.rule_revision > rule.revision || row.due_at !== (row.override_at ?? row.planned_at) ||
        (row.actual_at !== null && row.actual_at > tooLate) ||
        (rule?.kind === 'medication' ? row.status === 'completed' || row.override_at !== null : row.status === 'taken' || row.status === 'skipped')) invalid();
  }
  const sleep = [...data.sleep_logs].sort((a, b) => a.started_at - b.started_at);
  if (sleep.some((row, index) => row.ended_at > tooLate || (index > 0 && row.started_at < sleep[index - 1].ended_at))) invalid();
  const periods = [...data.period_logs].sort((a, b) => a.start_date.localeCompare(b.start_date));
  if (periods.some((row, index) => row.start_date > latestPeriodDate || (row.end_date !== null && row.end_date > latestPeriodDate) ||
      (index > 0 && (periods[index - 1].end_date === null || row.start_date <= periods[index - 1].end_date!)))) invalid();
  return { ...data, [validatedBrand]: true };
}

async function clearRecords(tx: Sql) {
  await tx.runAsync('DELETE FROM notification_jobs');
  await tx.runAsync('DELETE FROM safety_check_in');
  for (const table of [...tables].reverse()) await tx.runAsync('DELETE FROM ' + table);
  await tx.runAsync("DELETE FROM settings WHERE key='preferences'");
}

export function restoreBackup(db: Database, data: ValidatedBackup) {
  return db.atomic(async tx => {
    await clearRecords(tx);
    for (const table of tables) {
      // Column names come only from the compiled schemas. Values are always bound.
      const columns = Object.keys(tableSchemas[table].shape);
      const insert = 'INSERT INTO ' + table + '(' + columns.join(',') + ') VALUES(' + columns.map(() => '?').join(',') + ')';
      for (const row of data[table]) {
        const values = row as Record<string, Bind>;
        await tx.runAsync(insert, ...columns.map(column => values[column]));
      }
    }
    await writeSettings(tx, data.settings);
  });
}

export function clearUserData(db: Database) {
  return db.atomic(async tx => {
    await clearRecords(tx);
    await tx.execAsync(seedCategories);
    await writeSettings(tx, defaults);
    await tx.runAsync("DELETE FROM settings WHERE key='deviceLock'");
  });
}
