import type { Database } from '../db/types';
import { epoch, addDays, dayOf, dayOfWeek, dayRange, deviceZone, timeOf } from '../domain/time';
import type { Settings } from './settings';
import { WINDOW_DAYS } from './schedule-model';
import { currentCheckIn } from './safety';
import { readCycleEstimate } from './cycle-estimate';
import { waterTotal } from './health';
import { cashFlow } from './ledger';

export type Channel = 'medication' | 'hydration' | 'schedule' | 'sleep' | 'safety' | 'cycle' | 'money';
export type Reminder = {
  key: string;
  occurrenceId: string | null;
  at: number;
  channel: Channel;
  title: string;
  body: string;
  target: 'occurrence' | 'water' | 'sleep' | 'settings' | 'safety' | 'period' | 'money';
  reviewWeek?: string;
};
export type NativeJob = { id: string; key: string; fingerprint: string };
export interface ReminderPort {
  pending(): Promise<NativeJob[]>;
  cancel(id: string): Promise<void>;
  schedule(reminder: Reminder, fingerprint: string): Promise<string>;
}

export const MAX_JOBS = 56;
const clockMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
function isQuiet(time: string, settings: Settings) {
  const start = clockMinutes(settings.quietStart);
  const end = clockMinutes(settings.quietEnd);
  const minute = clockMinutes(time);
  return start < end ? minute >= start && minute < end : minute >= start || minute < end;
}

export function waterTimes(settings: Settings) {
  if (!settings.waterAlerts) return [];
  const start = clockMinutes(settings.quietEnd);
  const stop = clockMinutes(settings.quietStart);
  const awakeMinutes = (stop - start + 1440) % 1440;
  const times: string[] = [];
  for (let offset = 0; offset < awakeMinutes; offset += settings.waterInterval) {
    const slot = (start + offset) % 1440;
    times.push(String(Math.floor(slot / 60)).padStart(2, '0') + ':' + String(slot % 60).padStart(2, '0'));
  }
  return times;
}

export async function desiredReminders(db: Database, settings: Settings, now: number, zone = deviceZone()) {
  const today = dayOf(now, zone);
  const through = epoch(addDays(today, WINDOW_DAYS), '00:00', zone);
  const reminders: Reminder[] = [];
  const checkIn = await currentCheckIn(db);
  if (checkIn && checkIn.due_at > now) reminders.push({
    key: 'safety:check-in', at: checkIn.due_at, channel: 'safety', target: 'safety', occurrenceId: null,
    title: 'LifeTrack reminder', body: 'Open LifeTrack when it is safe to check in.',
  });
  if (settings.cycleAlerts) {
    const estimate = await readCycleEstimate(db, today);
    if (estimate) {
      const at = epoch(addDays(estimate.date, -settings.cycleLeadDays), settings.quietEnd, zone);
      // Only the next estimate gets an alert. It is renewed when a new start is logged.
      if (at > now) reminders.push({
        key: 'cycle:estimate', occurrenceId: null, at, channel: 'cycle', target: 'period',
        title: 'LifeTrack reminder',
        body: settings.privateAlerts ? 'Open LifeTrack to view your reminder.' : 'Your estimated period start is coming up.',
      });
    }
  }
  if (settings.weeklyMoneyAlerts) {
    const weekday = dayOfWeek(today);
    const sunday = addDays(today, 7 - weekday);
    const time = isQuiet('18:00', settings) ? settings.quietEnd : '18:00';
    const at = epoch(sunday, time, zone);
    if (at > now) {
      const monday = addDays(today, 1 - weekday);
      const week = await cashFlow(db, epoch(monday, '00:00', zone), now + 1);
      if (week.income || week.expense) reminders.push({
        key: 'money:weekly-review', occurrenceId: null, at, channel: 'money', target: 'money',
        reviewWeek: monday,
        title: 'LifeTrack reminder',
        body: settings.privateAlerts ? 'Open LifeTrack to view your reminder.' : 'Take a moment to review your money activity.',
      });
    }
  }
  const rows = await db.getAllAsync<{
    id: string; kind: 'medication' | 'task'; title: string; trigger_at: number;
  }>(`SELECT o.id,r.kind,r.title,COALESCE(o.snooze_until,o.due_at-r.lead_minutes*60000) AS trigger_at
    FROM occurrences o JOIN schedule_rules r ON r.id=o.rule_id
    WHERE o.status='pending' AND r.notify=1 AND (r.kind='task' OR r.enabled=1)
      AND trigger_at>? AND trigger_at<?
    ORDER BY trigger_at,o.id`, now, through);
  for (const row of rows) {
    const medication = row.kind === 'medication';
    reminders.push({
      key: 'occurrence:' + row.id, occurrenceId: row.id, at: row.trigger_at,
      channel: medication ? 'medication' : 'schedule', target: 'occurrence',
      title: settings.privateAlerts ? 'LifeTrack reminder' : row.title,
      body: settings.privateAlerts ? 'Open LifeTrack to view your reminder.' : medication ? 'Open LifeTrack to check a scheduled dose.' : 'Open LifeTrack to view the scheduled item.',
    });
  }
  const times = waterTimes(settings);
  const waterGoalMet = times.length > 0 && await waterTotal(db, ...dayRange(today, zone)) >= settings.waterGoal;
  for (let offset = 0; offset < WINDOW_DAYS; offset++) {
    const date = addDays(today, offset);
    const slots = new Set<number>();
    for (const time of offset === 0 && waterGoalMet ? [] : times) {
      const at = epoch(date, time, zone);
      const actual = timeOf(at, zone);
      if (at <= now || isQuiet(actual, settings) || slots.has(at)) continue;
      slots.add(at);
      reminders.push({ key: 'water:' + date + 'T' + time, occurrenceId: null, at, channel: 'hydration', target: 'water',
        title: 'LifeTrack reminder', body: settings.privateAlerts ? 'Open LifeTrack for your routine.' : 'Time for a water break.' });
    }
    for (const [kind, time] of [['bedtime', settings.bedtime], ['wake', settings.wake]] as const) {
      if (!time) continue;
      const at = epoch(date, time, zone);
      if (at > now) reminders.push({ key: kind + ':' + date, occurrenceId: null, at, channel: 'sleep', target: 'sleep',
        title: 'LifeTrack reminder', body: settings.privateAlerts ? 'Open LifeTrack for your routine.' : kind === 'wake' ? 'Wake reminder.' : 'Bedtime reminder.' });
    }
  }
  return reminders.sort((a, b) => a.at - b.at || a.key.localeCompare(b.key));
}

// FNV-1a is only a change detector. The payload contains no user text.
export function fingerprint(reminder: Reminder) {
  const value = JSON.stringify([reminder.at, reminder.channel, reminder.title, reminder.body, reminder.target, reminder.occurrenceId, reminder.reviewWeek ?? null]);
  let hash = 2166136261;
  for (let index = 0; index < value.length; index++) hash = Math.imul(hash ^ value.charCodeAt(index), 16777619);
  return String(hash >>> 0);
}

export async function syncReminders(db: Database, port: ReminderPort, desired: Reminder[], id: () => string, now: number) {
  const planned = new Map(desired.map(job => [job.key, job]));
  await db.atomic(async tx => {
    await tx.runAsync("UPDATE notification_jobs SET desired_state='canceled' WHERE desired_state='scheduled'");
    for (const job of desired) {
      await tx.runAsync(`INSERT INTO notification_jobs
        (id,occurrence_id,logical_key,trigger_at,desired_state,sync_state,revision,updated_at)
        VALUES(?,?,?,?,'scheduled','pending',1,?)
        ON CONFLICT(logical_key) DO UPDATE SET occurrence_id=excluded.occurrence_id,
        trigger_at=excluded.trigger_at,desired_state='scheduled',
        revision=CASE WHEN notification_jobs.trigger_at<>excluded.trigger_at THEN revision+1 ELSE revision END,
        updated_at=excluded.updated_at`, id(), job.occurrenceId, job.key, job.at, now);
    }
  });

  const kept = new Map<string, string>();
  const blocked = new Set<string>();
  let errors = 0;
  for (const native of await port.pending()) {
    const expected = planned.get(native.key);
    if (expected && !kept.has(native.key) && fingerprint(expected) === native.fingerprint) {
      kept.set(native.key, native.id);
      continue;
    }
    try { await port.cancel(native.id); }
    catch { blocked.add(native.key); errors++; }
  }

  const coverage: Partial<Record<Channel, number>> = {};
  for (const job of desired) {
    try {
      if (blocked.has(job.key)) throw new Error('A stale alert could not be canceled.');
      const nativeId = kept.get(job.key) ?? await port.schedule(job, fingerprint(job));
      await db.runAsync("UPDATE notification_jobs SET sync_state='scheduled',native_notification_id=?,last_error=NULL WHERE logical_key=?", nativeId, job.key);
      coverage[job.channel] = Math.max(coverage[job.channel] ?? 0, job.at);
    } catch {
      errors++;
      await db.runAsync("UPDATE notification_jobs SET sync_state='error',last_error='native-sync' WHERE logical_key=?", job.key);
    }
  }
  const stale = await db.getAllAsync<{ logical_key: string }>("SELECT logical_key FROM notification_jobs WHERE desired_state='canceled'");
  for (const row of stale) {
    if (blocked.has(row.logical_key)) await db.runAsync("UPDATE notification_jobs SET sync_state='error',last_error='native-cancel' WHERE logical_key=?", row.logical_key);
    else await db.runAsync('DELETE FROM notification_jobs WHERE logical_key=?', row.logical_key);
  }
  return { errors, coverage };
}
