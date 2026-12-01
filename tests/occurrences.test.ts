import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { migrate } from '../src/db/migrations';
import { epoch } from '../src/domain/time';
import { getOccurrence, materialize, moveOccurrence, setStatus, snooze } from '../src/services/occurrences';
import { desiredReminders, syncReminders, waterTimes, type NativeJob, type Reminder, type ReminderPort } from '../src/services/reminders';
import { schedules } from '../src/services/schedule';
import type { Due, Occurrence } from '../src/services/schedule-model';
import { defaults } from '../src/services/settings';
import { sqlite } from './sqlite';

const zone = 'Asia/Kolkata';
const date = '2026-11-30'; // Monday
const at = (clock: string, day = date) => epoch(day, clock, zone);

test('A04: two medication slots, snooze, taken and crash-safe native reconciliation', async () => {
  const { db, close } = sqlite();
  let now = at('07:00');
  const native: NativeJob[] = [];
  const port: ReminderPort = {
    pending: async () => [...native],
    cancel: async id => { native.splice(native.findIndex(job => job.id === id), 1); },
    schedule: async (job, fingerprint) => {
      const id = randomUUID();
      native.push({ id, key: job.key, fingerprint });
      return id;
    },
  };
  try {
    await migrate(db);
    const service = schedules(db, randomUUID, () => now, () => zone);
    await service.saveMedicine({ name: 'Test', dose_text: 'From instructions', instructions: null, notify: 1,
      start: date, end: '2026-12-02', times: ['08:00', '20:00'], days: 0 });
    await materialize(db, randomUUID, now, zone);
    const desired = () => desiredReminders(db, defaults, now, zone);
    const sync = async () => syncReminders(db, port, await desired(), randomUUID, now);
    const original = await desired();
    assert.equal(original.length, 6);
    const [morning, evening] = original;
    await sync();
    const eveningId = native.find(job => job.key === evening.key)?.id;
    const injected = { ...native[0], id: randomUUID() };
    native.push(injected);
    await db.execAsync('DELETE FROM notification_jobs');
    await sync();
    assert.equal(native.length, 6);
    assert.ok(!native.some(job => job.id === injected.id));
    now = at('08:00');
    await snooze(db, morning.occurrenceId!, 10, now);
    await sync();
    assert.equal((await desired())[0].at, at('08:10'));
    assert.equal((await getOccurrence(db, morning.occurrenceId!))?.snooze_until, at('08:10'));
    await setStatus(db, morning.occurrenceId!, 'taken', now);
    await sync();
    assert.equal((await getOccurrence(db, morning.occurrenceId!))?.actual_at, now);
    assert.ok(!native.some(job => job.key === morning.key));
    assert.equal(native.find(job => job.key === evening.key)?.id, eveningId);
    assert.equal((await db.getAllAsync('SELECT * FROM occurrences')).length, 6);
    await syncReminders(db, port, [], randomUUID, now);
    assert.equal(native.length, 0);
  } finally { close(); }
});

test('A05: task completion, single date override, future split and gap backfill', async () => {
  const { db, close } = sqlite();
  let now = at('07:00');
  try {
    await migrate(db);
    const service = schedules(db, randomUUID, () => now, () => zone);
    const schedule = { title: 'Task', description: null, priority: 'normal' as const,
      rule: { frequency: 'weekly' as const, local_time: '09:00', weekdays_mask: 3, start_local_date: date,
        end_local_date: null, notify: 1 as const, lead_minutes: 10 } };
    await service.saveTask(schedule);
    await materialize(db, randomUUID, now, zone);
    const [monday, tuesday, following] = await db.getAllAsync<Occurrence>('SELECT * FROM occurrences ORDER BY due_at');
    await setStatus(db, monday.id, 'completed', now);
    await moveOccurrence(db, tuesday.id, '2026-12-01', '10:00', now, zone);
    const alerts = await desiredReminders(db, defaults, now, zone);
    assert.equal(alerts.find(job => job.occurrenceId === tuesday.id)?.at, at('09:50', '2026-12-01'));
    const previous = await getOccurrence(db, monday.id);
    assert.equal(previous?.status, 'completed');
    await service.saveTask({ ...schedule, title: 'Updated', rule: { ...schedule.rule, start_local_date: following.local_date, local_time: '10:00' } }, following.id);
    await materialize(db, randomUUID, now, zone);
    assert.equal((await getOccurrence(db, monday.id))?.status, 'completed');
    assert.equal((await getOccurrence(db, tuesday.id))?.status, 'pending');
    assert.equal((await getOccurrence(db, following.id))?.status, 'canceled');
    now = at('07:00', '2027-01-12');
    await materialize(db, randomUUID, now, zone);
    const before = await db.getAllAsync<Due>("SELECT * FROM occurrences WHERE local_date='2027-01-04'");
    assert.equal(before.length, 1);
    const count = (await db.getAllAsync('SELECT * FROM occurrences')).length;
    await materialize(db, randomUUID, now, 'America/New_York');
    assert.equal((await db.getAllAsync('SELECT * FROM occurrences')).length, count);
    assert.equal((await getOccurrence(db, monday.id))?.due_at, at('09:00'));
    const future = await db.getFirstAsync<Occurrence>("SELECT * FROM occurrences WHERE local_date='2027-01-18' AND status='pending'");
    assert.equal(future?.due_at, epoch('2027-01-18', '10:00', 'America/New_York'));
  } finally { close(); }
});

test('hydration cadence handles overnight waking hours and pause', () => {
  assert.deepEqual(waterTimes(defaults), []);
  assert.deepEqual(waterTimes({ ...defaults, waterAlerts: true, quietEnd: '22:00', quietStart: '05:00', waterInterval: 120 }),
    ['22:00','00:00','02:00','04:00']);
  assert.deepEqual(waterTimes({ ...defaults, waterAlerts: true, quietEnd: '22:00', quietStart: '22:00' }), []);
});

test('future tasks remain editable without scheduling alerts outside the horizon', async () => {
  const { db, close } = sqlite();
  const now = at('08:00');
  try {
    await migrate(db);
    const service = schedules(db, randomUUID, () => now, () => zone);
    const task = { title: 'Future task', description: null, priority: 'normal' as const,
      rule: { frequency: 'once' as const, local_time: '09:00', weekdays_mask: 0, start_local_date: '2027-01-01',
        end_local_date: null, notify: 1 as const, lead_minutes: 60 } };
    await service.saveTask(task);
    await service.saveTask({ ...task, rule: { ...task.rule, frequency: 'weekly', weekdays_mask: 1 } });
    await materialize(db, randomUUID, now, zone);
    const rows = await db.getAllAsync<Occurrence>('SELECT * FROM occurrences ORDER BY due_at');
    assert.deepEqual(rows.map(row => row.local_date), ['2027-01-01','2027-01-04']);
    assert.deepEqual(await desiredReminders(db, defaults, now, zone), []);
    await moveOccurrence(db, rows[0].id, '2026-11-30', '09:00', now, zone);
    await snooze(db, rows[0].id, 10, now);
    assert.equal((await desiredReminders(db, defaults, now, zone))[0].at, at('08:10'));
    assert.equal((await getOccurrence(db, rows[0].id))?.due_at, at('09:00'));
  } finally { close(); }
});

test('disabling a medication removes an overdue snoozed reminder and retains the dose', async () => {
  const { db, close } = sqlite();
  const now = at('09:00');
  try {
    await migrate(db);
    const service = schedules(db, randomUUID, () => now, () => zone);
    await service.saveMedicine({ name: 'Test', dose_text: 'User instruction', instructions: null,
      notify: 1, start: date, end: null, times: ['08:00'], days: 0 });
    await materialize(db, randomUUID, now, zone);
    const first = await db.getFirstAsync<Occurrence>('SELECT * FROM occurrences ORDER BY due_at LIMIT 1');
    const dose = await getOccurrence(db, first!.id);
    await snooze(db, dose!.id, 10, now);
    assert.ok((await desiredReminders(db, defaults, now, zone)).some(row => row.occurrenceId === dose!.id));
    await service.disableMedicine(dose!.owner_id);
    assert.deepEqual(await desiredReminders(db, defaults, now, zone), []);
    const preserved = await getOccurrence(db, dose!.id);
    assert.equal(preserved?.status, 'pending');
    assert.equal(preserved?.snooze_until, null);
  } finally { close(); }
});
