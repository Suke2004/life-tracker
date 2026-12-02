import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { migrate, migrations } from '../src/db/migrations';
import { addDays, dayOf } from '../src/domain/time';
import { clearUserData, exportBackup, restoreBackup, validateBackup } from '../src/services/backup';
import { savePeriod, saveWater, waterTotal } from '../src/services/health';
import { desiredReminders, fingerprint, syncReminders, type NativeJob } from '../src/services/reminders';
import { contacts, currentCheckIn, emergencyNumber, endCheckIn, saveContact, startCheckIn } from '../src/services/safety';
import { defaults, readDeviceLock, readSettings, writeDeviceLock, writeSettings } from '../src/services/settings';
import { cycleMonth, deleteWellness, getWellness, monthDays, saveWellness, wellnessHistory } from '../src/services/wellness';
import { getTheme, toneColors } from '../src/theme/theme';
import { sqlite } from './sqlite';

const now = Date.parse('2026-12-02T10:00:00Z');
const today = dayOf(now);
const day = addDays(today, -1);
const entry = {
  local_date: day, mood: 'uneasy', energy: 2, stress: 3, flow: 'spotting', pain: 0, symptoms: ['cramps'], note: 'private',
} as const;

function parse(text: string) { return validateBackup(text, Buffer.byteLength(text), now); }

test('a pre-update database and a v1 backup retain logs and receive preference defaults', async () => {
  const { db, close } = sqlite();
  try {
    for (const migration of migrations.slice(0, 3)) await db.execAsync(migration);
    await db.execAsync('PRAGMA user_version=3');
    const old = { ...defaults, onboarded: true, theme: 'dark' } as Record<string, unknown>;
    for (const key of ['palette', 'displayName', 'motion', 'homeSections', 'privateHome', 'screenProtection', 'emergencyRegion', 'emergencyNumber']) delete old[key];
    await db.runAsync("INSERT INTO settings VALUES('preferences',?)", JSON.stringify(old));
    await saveWater(db, randomUUID(), { volume_ml: 250, occurred_at: now }, now);
    await migrate(db);
    const current = await readSettings(db);
    assert.equal(current.theme, 'dark');
    assert.equal(current.palette, 'orchid');
    assert.equal(await waterTotal(db, now - 1, now + 1), 250);
    const { wellness_logs, trusted_contacts, ...v1 } = JSON.parse(await exportBackup(db, '1.0.0', now));
    await restoreBackup(db, parse(JSON.stringify({ ...v1, schemaVersion: 1, settings: old })));
    assert.equal((await readSettings(db)).onboarded, true);
    assert.equal((await wellnessHistory(db, 10)).length, 0);
    assert.equal(await waterTotal(db, now - 1, now + 1), 250);
  } finally { close(); }
});

test('wellness preserves optional zero values, guards duplicate dates and combines recorded cycle details', async () => {
  const { db, close } = sqlite();
  try {
    await migrate(db);
    const id = randomUUID();
    const input = { ...entry, symptoms: [...entry.symptoms] };
    await saveWellness(db, id, input, now);
    await assert.rejects(saveWellness(db, randomUUID(), input, now), /already has an entry/);
    await assert.rejects(saveWellness(db, randomUUID(), { ...input, local_date: addDays(today, 1) }, now), /before today/);
    await saveWellness(db, id, { ...input, note: null }, now + 1, true);
    assert.equal((await getWellness(db, day))?.pain, 0);
    assert.equal((await getWellness(db, day))?.note, null);
    await savePeriod(db, randomUUID(), { start_date: day, end_date: today, note: null }, now);
    const calendar = await cycleMonth(db, day.slice(0, 7));
    assert.equal(calendar.periods[0].start_date, day);
    assert.equal(calendar.details.get(day)?.flow, 'spotting');
    assert.equal(monthDays('2028-02').length, 29);
    await deleteWellness(db, id);
    await assert.rejects(saveWellness(db, id, input, now, true), /removed/);
  } finally { close(); }
});

test('safety contacts and journal restore, an active reminder stays device-local, and lock persists on restore', async () => {
  const { db, close } = sqlite();
  try {
    await migrate(db);
    assert.equal(emergencyNumber(defaults), '112');
    assert.equal(emergencyNumber({ ...defaults, emergencyRegion: 'custom', emergencyNumber: '911' }), '911');
    const contact = randomUUID();
    await saveContact(db, contact, 'QA contact', '+91 90000-00000', now, false);
    await assert.rejects(saveContact(db, randomUUID(), 'Duplicate', '+919000000000', now, false), /already uses/);
    await assert.rejects(saveContact(db, randomUUID(), 'Bad', '1234; 567890', now, false), /valid phone/);
    await saveWellness(db, randomUUID(), { ...entry, symptoms: [...entry.symptoms] }, now);
    await writeSettings(db, { ...defaults, onboarded: true, palette: 'tide', privateHome: true });
    await writeDeviceLock(db, true);
    await startCheckIn(db, 15, 'local-only label', now);
    const json = await exportBackup(db, '1.0.0', now);
    assert.doesNotMatch(json, /local-only label|deviceLock/);
    const invalid = JSON.parse(json);
    invalid.wellness_logs[0].symptoms = '["bad"]';
    assert.throws(() => parse(JSON.stringify(invalid)), /invalid records/);
    await restoreBackup(db, parse(json));
    assert.equal(await readDeviceLock(db), true);
    assert.equal(await currentCheckIn(db), null);
    assert.equal((await readSettings(db)).palette, 'tide');
    assert.equal((await contacts(db))[0].phone, '+919000000000');
    assert.equal((await getWellness(db, day))?.note, 'private');
    await clearUserData(db);
    assert.equal(await readDeviceLock(db), false);
    assert.deepEqual(await contacts(db), []);
  } finally { close(); }
});

test('check-in reminder deduplicates, stays generic and cancels through the existing scheduler', async () => {
  const { db, close } = sqlite();
  try {
    await migrate(db);
    await startCheckIn(db, 15, 'Sensitive route', now);
    await assert.rejects(startCheckIn(db, 30, '', now), /current check-in/);
    const pending = new Map<string, NativeJob>();
    let schedules = 0;
    const port = {
      pending: async () => [...pending.values()],
      cancel: async (id: string) => { pending.delete(id); },
      schedule: async (job: Awaited<ReturnType<typeof desiredReminders>>[number], hash: string) => {
        schedules++;
        pending.set(job.key, { id: job.key, key: job.key, fingerprint: hash });
        return job.key;
      },
    };
    const desired = await desiredReminders(db, { ...defaults, privateAlerts: false }, now);
    assert.equal(desired.length, 1);
    assert.equal(desired[0].target, 'safety');
    assert.doesNotMatch(JSON.stringify(desired[0]), /Sensitive route/);
    assert.equal(fingerprint(desired[0]), fingerprint({ ...desired[0] }));
    assert.equal((await syncReminders(db, port, desired, randomUUID, now)).coverage.safety, desired[0].at);
    await syncReminders(db, port, desired, randomUUID, now);
    assert.equal(schedules, 1);
    assert.equal((await desiredReminders(db, defaults, desired[0].at)).length, 0);
    assert.equal((await endCheckIn(db, desired[0].at - 1000)).changes, 0);
    await endCheckIn(db, desired[0].at);
    await syncReminders(db, port, await desiredReminders(db, defaults, now), randomUUID, now);
    assert.equal(pending.size, 0);
  } finally { close(); }
});

function luminance(color: string) {
  const linear = color.slice(1).match(/../g)!.map(channel => Number.parseInt(channel, 16) / 255)
    .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

test('all six palettes meet 4.5:1 for normal text in core UI roles', () => {
  for (const name of ['orchid', 'tide', 'peach'] as const) {
    for (const dark of [false, true]) {
      const t = getTheme(name, dark);
      const pairs = [
        [t.ink, t.canvas], [t.ink, t.card], [t.muted, t.canvas], [t.muted, t.card], [t.muted, t.tint],
        [t.primary, t.card], [t.primary, t.tint], [t.warning, t.canvas], [t.success, t.card],
        ['#FFFFFF', t.primaryFill], [t.heroInk, t.hero], [t.heroMuted, t.hero], [t.safetyInk, t.safety], [t.cycleInk, t.cycle],
      ];
      for (const tone of ['rose', 'gold', 'mint', 'lilac', 'blue'] as const) {
        const swatch = toneColors(dark, tone);
        pairs.push([swatch.ink, swatch.surface], [t.ink, swatch.surface], [t.muted, swatch.surface], ['#FFFFFF', swatch.fill]);
      }
      for (const [text, surface] of pairs) {
        const [b, a] = [luminance(text), luminance(surface)].sort((x, y) => x - y);
        assert.ok((a + 0.05) / (b + 0.05) >= 4.5, `${name} ${dark ? 'dark' : 'light'}: ${text} on ${surface}`);
      }
    }
  }
});
