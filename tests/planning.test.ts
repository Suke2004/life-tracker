import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { migrate } from '../src/db/migrations';
import { moneyPieces } from '../src/domain/action-detail';
import { epoch } from '../src/domain/time';
import { exportBackup, validateBackup } from '../src/services/backup';
import { estimateCycle } from '../src/services/cycle-estimate';
import { deleteLog, savePeriod, saveWater } from '../src/services/health';
import { accountBalances, createAccount, ledger } from '../src/services/ledger';
import { desiredReminders, syncReminders, type NativeJob, type ReminderPort } from '../src/services/reminders';
import { monthFlowSummary } from '../src/services/reports';
import { savingsProgress, setSavingsGoal } from '../src/services/savings';
import { defaults, readSettings, settingsSchema } from '../src/services/settings';
import { sqlite } from './sqlite';

const zone = 'Asia/Kolkata';
const now = epoch('2026-12-02', '09:00', zone);

test('cycle estimates use an NHS fallback first and recent recorded intervals afterward', () => {
  assert.equal(estimateCycle([]), null);
  assert.deepEqual(estimateCycle(['2026-11-10']), {
    date: '2026-12-08', earliest: '2026-12-01', latest: '2026-12-15', lastStart: '2026-11-10', cycleDays: 28, gaps: 0,
  });
  const estimate = estimateCycle(['2026-11-10', '2026-08-09', '2026-09-03', '2026-10-03', '2026-11-10']);
  assert.equal(estimate?.date, '2026-12-10');
  assert.equal(estimate?.earliest, '2026-12-05');
  assert.equal(estimate?.latest, '2026-12-18');
  assert.equal(estimate?.gaps, 3);
});

test('a period reminder reaches beyond routine coverage, updates in place and cancels on deletion', async () => {
  const { db, close } = sqlite();
  const jobs = new Map<string, NativeJob>();
  const port: ReminderPort = {
    pending: async () => [...jobs.values()],
    cancel: async id => { jobs.delete(id); },
    schedule: async (job, fingerprint) => {
      const id = randomUUID();
      jobs.set(id, { id, key: job.key, fingerprint });
      return id;
    },
  };
  try {
    await migrate(db);
    const id = randomUUID();
    await savePeriod(db, id, { start_date: '2026-12-01', end_date: null, note: null }, now);
    assert.equal((await desiredReminders(db, defaults, now, zone)).length, 0);
    const settings = { ...defaults, cycleAlerts: true };
    const plan = () => desiredReminders(db, settings, now, zone);
    const first = await plan();
    assert.equal(first[0].at, epoch('2026-12-27', '07:00', zone));
    assert.equal(first[0].target, 'period');
    assert.equal(first[0].body, 'Open LifeTrack to view your reminder.');
    await syncReminders(db, port, first, randomUUID, now);
    const pending = [...jobs.keys()][0];
    await syncReminders(db, port, await plan(), randomUUID, now);
    assert.deepEqual([...jobs.keys()], [pending]);
    await savePeriod(db, id, { start_date: '2026-11-30', end_date: null, note: null }, now, true);
    await syncReminders(db, port, await plan(), randomUUID, now);
    assert.equal(jobs.size, 1);
    assert.equal(jobs.has(pending), false);
    const late = epoch('2026-12-27', '09:00', zone);
    assert.equal((await desiredReminders(db, settings, late, zone)).length, 0);
    await deleteLog(db, 'period', id);
    await syncReminders(db, port, await plan(), randomUUID, now);
    assert.equal(jobs.size, 0);
  } finally { close(); }
});

test('cash flow, savings tiers and weekly reviews use the same ledger', async () => {
  const { db, close } = sqlite();
  try {
    await migrate(db);
    const cash = randomUUID();
    const savings = randomUUID();
    for (const [id, name, balance] of [[cash, 'Cash', 10000], [savings, 'Savings', 0]] as const) {
      await createAccount(db, { id, name, type: 'bank', opening_balance_paise: balance, opened_at: now - 86_400_000 }, now);
    }
    await setSavingsGoal(db, { accountId: savings, targetPaise: 10000 });
    const settings = { ...(await readSettings(db)), weeklyMoneyAlerts: true, privateAlerts: false, quietStart: '17:00' };
    const plan = () => desiredReminders(db, settings, now, zone);
    assert.equal((await plan()).length, 0);
    const service = ledger(db, randomUUID, () => now);
    await service.create({ kind: 'transfer', from_account_id: cash, to_account_id: savings, amount_paise: 2500,
      category_id: null, reason: 'Savings', note: null, occurred_at: now }, randomUUID());
    assert.equal((await plan()).length, 0);
    const expense = await service.create({ kind: 'expense', from_account_id: cash, to_account_id: null, amount_paise: 1250,
      category_id: 'food', reason: 'Lunch', note: null, occurred_at: now }, randomUUID());
    const summary = await monthFlowSummary(db, '2026-12', now, zone);
    assert.deepEqual([summary.income, summary.expense, summary.net], [0, 1250, -1250]);
    assert.equal(summary.categories[0].amount, 1250);
    const balances = await accountBalances(db, now + 1);
    assert.equal(savingsProgress(balances.find(item => item.id === savings)!.balance_paise, 10000).level, 1);
    assert.equal(savingsProgress(-50, 10000).fraction, 0);
    assert.equal(savingsProgress(20000, 10000).level, 4);
    const reminder = (await plan())[0];
    assert.equal(reminder.reviewWeek, '2026-11-30');
    assert.equal(reminder.at, epoch('2026-12-06', '07:00', zone));
    assert.equal(reminder.target, 'money');
    await service.remove(expense);
    assert.equal((await plan()).length, 0);
    const backup = await exportBackup(db, '1.0.0', now);
    assert.equal(validateBackup(backup, Buffer.byteLength(backup), now).settings.savingsGoal?.accountId, savings);
    await assert.rejects(setSavingsGoal(db, { accountId: randomUUID(), targetPaise: 10000 }), /active account/);
  } finally { close(); }
});

test('hydration reminders stop for today at the goal and resume if the log is removed', async () => {
  const { db, close } = sqlite();
  try {
    await migrate(db);
    const settings = { ...defaults, waterAlerts: true };
    const plan = () => desiredReminders(db, settings, now, zone);
    assert.ok((await plan()).some(job => job.key.startsWith('water:2026-12-02')));
    const id = randomUUID();
    await saveWater(db, id, { volume_ml: settings.waterGoal, occurred_at: now }, now);
    const jobs = await plan();
    assert.ok(!jobs.some(job => job.key.startsWith('water:2026-12-02')));
    assert.ok(jobs.some(job => job.key.startsWith('water:2026-12-03')));
    await deleteLog(db, 'water', id);
    assert.ok((await plan()).some(job => job.key.startsWith('water:2026-12-02')));
  } finally { close(); }
});

test('old preferences get opt-in defaults and amount artwork steps from coins to notes', () => {
  const { cycleAlerts, cycleLeadDays, weeklyMoneyAlerts, savingsGoal, ...old } = defaults;
  assert.deepEqual(settingsSchema.parse(old), { ...old, cycleAlerts, cycleLeadDays, weeklyMoneyAlerts, savingsGoal });
  assert.deepEqual(moneyPieces(1000), ['coin']);
  assert.deepEqual(moneyPieces(9500), ['coin', 'coin', 'coin']);
  assert.deepEqual(moneyPieces(20000), ['note']);
  assert.deepEqual(moneyPieces(55000), ['note', 'note', 'coin']);
  assert.equal(moneyPieces(50000000).filter(piece => piece === 'note').length, 5);
});
