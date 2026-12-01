import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { migrate } from '../src/db/migrations';
import { epoch } from '../src/domain/time';
import { clearUserData, exportBackup, restoreBackup, validateBackup } from '../src/services/backup';
import { createAccount, ledger, ledgerBalance, type Posting } from '../src/services/ledger';
import { savePeriod, saveWater } from '../src/services/health';
import { exportMonth, monthReport } from '../src/services/reports';
import { defaults, writeSettings } from '../src/services/settings';
import { materialize } from '../src/services/occurrences';
import { schedules } from '../src/services/schedule';
import { sqlite } from './sqlite';

const zone = 'Asia/Kolkata';
const at = (day: string, time = '00:00') => epoch(day, time, zone);
const now = at('2026-12-04', '14:00');

async function fixture() {
  const connection = sqlite();
  const { db } = connection;
  await migrate(db);
  const bank = randomUUID();
  const cash = randomUUID();
  await createAccount(db, { id: bank, name: '=Bank', type: 'bank', opened_at: at('2026-11-01'), opening_balance_paise: 100_000 }, now);
  await createAccount(db, { id: cash, name: 'Cash', type: 'cash', opened_at: at('2026-12-01'), opening_balance_paise: 40_000 }, now);
  const service = ledger(db, randomUUID, () => now);
  const expense: Posting = {
    kind: 'expense', from_account_id: bank, to_account_id: null, category_id: 'food', amount_paise: 2500,
    occurred_at: at('2026-12-01'), reason: '=HYPERLINK("safe test")', note: 'two,\nlines',
  };
  await service.create({ ...expense, occurred_at: at('2026-12-01') - 1, amount_paise: 2000 }, randomUUID());
  await service.create(expense, randomUUID());
  await service.create({ ...expense, kind: 'transfer', to_account_id: cash, category_id: null }, randomUUID());
  await saveWater(db, randomUUID(), { volume_ml: 250, occurred_at: now }, now);
  await savePeriod(db, randomUUID(), { start_date: '2026-12-01', end_date: null, note: 'private' }, now);
  await writeSettings(db, { ...defaults, onboarded: true, theme: 'dark' });
  const schedule = schedules(db, randomUUID, () => now, () => zone);
  await schedule.saveTask({
    title: 'Backup test', description: null, priority: 'normal',
    rule: { frequency: 'once', local_time: '15:00', weekdays_mask: 0, start_local_date: '2026-12-04',
      end_local_date: null, notify: 1, lead_minutes: 0 },
  });
  await materialize(db, randomUUID, now, zone);
  await db.runAsync("INSERT INTO notification_jobs VALUES(?,?,?,'native-only',?,'scheduled','scheduled',NULL,1,?)",
    randomUUID(), null, 'native-only', now + 5, now);
  return connection;
}

test('A07: local month boundary, opening adjustment, partial month and formula-safe CSV', async () => {
  const { db, close } = await fixture();
  try {
    const report = await monthReport(db, '2026-12', now, zone);
    assert.equal(report.opening, 98000);
    assert.equal(report.adjustment, 40000);
    assert.equal(report.income, 0);
    assert.equal(report.expense, 2500);
    assert.equal(report.closing, report.opening + report.adjustment + report.net);
    assert.equal(report.previous?.expense, 2000);
    assert.equal(report.daily.reduce((sum, day) => sum + day.amount, 0), report.expense);
    assert.equal(report.categories[0].amount, report.expense);
    assert.equal((await monthReport(db, '2026-10', now, zone)).expense, 0);
    const csv = await exportMonth(db, '2026-12', now, zone);
    assert.ok(csv.includes('"Asia/Kolkata","expense",25.00,"\'=Bank"'));
    assert.ok(csv.includes('"\'=HYPERLINK(""safe test"")","two,\nlines"'));
    assert.ok(!csv.includes('transfer'));
  } finally { close(); }
});

test('A10: validated round trip, invalid files, atomic replace rollback and clear', async () => {
  const source = await fixture();
  const target = sqlite();
  try {
    await migrate(target.db);
    const original = await exportBackup(source.db, '1.0.0', now);
    const parse = (text: string) => validateBackup(text, Buffer.byteLength(text), now);
    assert.ok(!original.includes('native-only'));
    const valid = parse(original);
    await restoreBackup(target.db, valid);
    assert.equal(await exportBackup(target.db, '1.0.0', now), original);
    assert.equal(await ledgerBalance(target.db, now + 1), await ledgerBalance(source.db, now + 1));
    assert.throws(() => parse('{"schemaVersion":'));
    assert.throws(() => parse(original.replace('"schemaVersion": 1', '"schemaVersion": 999')));
    const invalid = JSON.parse(original);
    invalid.transactions[0].from_account_id = randomUUID();
    assert.throws(() => parse(JSON.stringify(invalid)), /inconsistent/);
    invalid.transactions[0].amount_paise = 19.1;
    assert.throws(() => parse(JSON.stringify(invalid)), /invalid/);
    await target.db.execAsync("CREATE TRIGGER bad_restore BEFORE INSERT ON period_logs BEGIN SELECT RAISE(ABORT, 'test'); END");
    await assert.rejects(restoreBackup(target.db, valid));
    assert.equal(await exportBackup(target.db, '1.0.0', now), original);
    await clearUserData(target.db);
    const cleared = parse(await exportBackup(target.db, '1.0.0', now));
    assert.equal(cleared.accounts.length, 0);
    assert.equal(cleared.period_logs.length, 0);
    assert.equal(cleared.settings.onboarded, false);
  } finally { source.close(); target.close(); }
});

test('period dates can be restored across the international calendar boundary', async () => {
  const { db, close } = sqlite();
  const origin = 'Asia/Kolkata';
  const exported = epoch('2027-01-01', '00:10', origin);
  const previousZone = process.env.TZ;
  try {
    await migrate(db);
    process.env.TZ = origin;
    await savePeriod(db, randomUUID(), { start_date: '2027-01-01', end_date: null, note: null }, exported);
    const raw = await exportBackup(db, '1.0.0', exported);
    process.env.TZ = 'America/Los_Angeles';
    assert.equal(validateBackup(raw, Buffer.byteLength(raw), exported).period_logs[0].start_date, '2027-01-01');
  } finally {
    if (previousZone === undefined) delete process.env.TZ;
    else process.env.TZ = previousZone;
    close();
  }
});
