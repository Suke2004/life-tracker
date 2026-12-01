import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { migrate } from '../src/db/migrations';
import { dayOf, dayRange, duration, epoch, monthRange, timeOf } from '../src/domain/time';
import { deleteLog, savePeriod, saveSleep, saveWater, sleepDayTotals, waterTotal } from '../src/services/health';
import { sqlite } from './sqlite';

test('local month/day boundaries and DST disambiguation', () => {
  assert.equal(monthRange('2026-12', 'Asia/Kolkata')[0], Date.UTC(2026, 10, 30, 18, 30));
  const gap = epoch('2026-03-08', '02:30', 'America/New_York');
  assert.equal(timeOf(gap, 'America/New_York'), '03:30');
  assert.equal(epoch('2026-11-01', '01:30', 'America/New_York'), Date.UTC(2026, 10, 1, 5, 30));
  assert.equal(dayOf(Date.UTC(2026, 11, 1, 1), 'America/New_York'), '2026-11-30');
});

test('A03/A06: hydration by date, overnight sleep and period overlap', async () => {
  const { db, close } = sqlite();
  try {
    await migrate(db);
    const zone = 'Asia/Kolkata';
    const start = epoch('2026-11-30', '23:30', zone);
    const end = epoch('2026-12-01', '07:00', zone);
    const day = dayRange('2026-12-01', zone);
    const next = dayRange('2026-12-02', zone);
    const waterId = randomUUID();
    await saveWater(db, waterId, { volume_ml: 250, occurred_at: end }, end);
    await saveWater(db, randomUUID(), { volume_ml: 500, occurred_at: end }, end);
    assert.equal(await waterTotal(db, ...day), 750);
    await deleteLog(db, 'water', waterId);
    assert.equal(await waterTotal(db, ...day), 500);
    assert.equal(await waterTotal(db, ...next), 0);
    await saveSleep(db, randomUUID(), { started_at: start, ended_at: end, note: null }, end);
    const days = await sleepDayTotals(db, ...day, zone);
    assert.equal(duration(days.get('2026-12-01')!), '7h 30m');
    await assert.rejects(saveSleep(db, randomUUID(), { started_at: start + 1, ended_at: end - 1, note: null }, end), /overlap/);
    await assert.rejects(saveSleep(db, randomUUID(), { started_at: end, ended_at: start, note: null }, end), /Wake time/);
    await savePeriod(db, randomUUID(), { start_date: '2026-11-01', end_date: '2026-11-05', note: null }, end);
    await assert.rejects(savePeriod(db, randomUUID(), { start_date: '2026-11-05', end_date: null, note: null }, end), /overlap/);
  } finally { close(); }
});
