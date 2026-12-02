import { z } from 'zod';
import type { Database, Sql } from '../db/types';
import { dayInput, instant, noteText, uuid } from '../domain/input';
import { addDays, dayOf, dayRange } from '../domain/time';

const record = { id: uuid, created_at: instant, updated_at: instant };
const waterInput = z.object({ volume_ml: z.number().int().min(1, 'Enter at least 1 ml.').max(20000), occurred_at: instant });
const sleepInput = z.object({ started_at: instant, ended_at: instant, note: noteText }).refine(
  item => item.ended_at > item.started_at, 'Wake time must be after bedtime.');
const periodInput = z.object({ start_date: dayInput, end_date: dayInput.nullable(), note: noteText }).refine(
  item => !item.end_date || item.end_date >= item.start_date, 'End date must be on or after the start date.');
export const waterSchema = waterInput.extend(record);
export const sleepSchema = sleepInput.safeExtend(record);
export const periodSchema = periodInput.safeExtend(record);
export type Water = z.infer<typeof waterSchema>;
export type Sleep = z.infer<typeof sleepSchema>;
export type Period = z.infer<typeof periodSchema>;

type Log = 'water' | 'sleep' | 'period';
const tables = { water: 'water_logs', sleep: 'sleep_logs', period: 'period_logs' } as const;

export function getLog<T extends Water | Sleep | Period>(db: Sql, kind: Log, id: string) {
  return db.getFirstAsync<T>('SELECT * FROM ' + tables[kind] + ' WHERE id=?', id);
}

export function deleteLog(db: Sql, kind: Log, id: string) {
  return db.runAsync('DELETE FROM ' + tables[kind] + ' WHERE id=?', id);
}

export async function saveWater(db: Sql, id: string, input: z.infer<typeof waterInput>, now: number, editing = false) {
  const row = waterInput.parse(input);
  if (row.occurred_at > now) throw new Error('Water time cannot be in the future.');
  if (editing) await db.runAsync('UPDATE water_logs SET volume_ml=?, occurred_at=?, updated_at=? WHERE id=?', row.volume_ml, row.occurred_at, now, id);
  else await db.runAsync('INSERT INTO water_logs VALUES(?,?,?,?,?)', id, row.volume_ml, row.occurred_at, now, now);
}

export async function saveSleep(db: Database, id: string, input: z.infer<typeof sleepInput>, now: number, editing = false) {
  const row = sleepInput.parse(input);
  if (row.ended_at > now) throw new Error('Wake time cannot be in the future.');
  await db.atomic(async tx => {
    const overlap = await tx.getFirstAsync('SELECT id FROM sleep_logs WHERE started_at<? AND ended_at>? AND id<>?', row.ended_at, row.started_at, id);
    if (overlap) throw new Error('These times overlap another sleep entry.');
    if (editing) await tx.runAsync('UPDATE sleep_logs SET started_at=?, ended_at=?, note=?, updated_at=? WHERE id=?', row.started_at, row.ended_at, row.note, now, id);
    else await tx.runAsync('INSERT INTO sleep_logs VALUES(?,?,?,?,?,?)', id, row.started_at, row.ended_at, row.note, now, now);
  });
}

export async function writePeriod(tx: Sql, id: string, input: z.infer<typeof periodInput>, now: number, editing = false) {
  const row = periodInput.parse(input);
  if (row.start_date > dayOf(now) || (row.end_date && row.end_date > dayOf(now))) throw new Error('Choose dates at or before today.');
  const overlap = await tx.getFirstAsync(`SELECT id FROM period_logs WHERE id<>?
      AND (end_date IS NULL OR end_date>=?) AND (? IS NULL OR start_date<=?)`, id, row.start_date, row.end_date, row.end_date);
  if (overlap) throw new Error('These dates overlap another period. Add an end date to any open period first.');
  if (editing) await tx.runAsync('UPDATE period_logs SET start_date=?, end_date=?, note=?, updated_at=? WHERE id=?', row.start_date, row.end_date, row.note, now, id);
  else await tx.runAsync('INSERT INTO period_logs VALUES(?,?,?,?,?,?)', id, row.start_date, row.end_date, row.note, now, now);
}

export function savePeriod(db: Database, id: string, input: z.infer<typeof periodInput>, now: number, editing = false) {
  return db.atomic(tx => writePeriod(tx, id, input, now, editing));
}

export async function waterTotal(db: Sql, start: number, end: number) {
  const row = await db.getFirstAsync<{ total: number }>('SELECT COALESCE(SUM(volume_ml),0) AS total FROM water_logs WHERE occurred_at>=? AND occurred_at<?', start, end);
  return row?.total ?? 0;
}

export function waterHistory(db: Sql, limit: number) {
  return db.getAllAsync<Water>('SELECT * FROM water_logs ORDER BY occurred_at DESC, id LIMIT ?', limit);
}

export function sleepHistory(db: Sql, limit: number) {
  return db.getAllAsync<Sleep>('SELECT * FROM sleep_logs ORDER BY ended_at DESC, id LIMIT ?', limit);
}

export function periodHistory(db: Sql, limit: number) {
  return db.getAllAsync<Period>('SELECT * FROM period_logs ORDER BY start_date DESC LIMIT ?', limit);
}

export async function sleepDayTotals(db: Sql, start: number, end: number, zone: string) {
  const rows = await db.getAllAsync<Pick<Sleep, 'started_at' | 'ended_at'>>('SELECT started_at,ended_at FROM sleep_logs WHERE ended_at>=? AND ended_at<? ORDER BY ended_at', start, end);
  const days = new Map<string, number>();
  for (const row of rows) {
    const day = dayOf(row.ended_at, zone);
    days.set(day, (days.get(day) ?? 0) + row.ended_at - row.started_at);
  }
  return days;
}

export function sevenSleepDays(db: Sql, today: string, zone: string) {
  return sleepDayTotals(db, dayRange(addDays(today, -6), zone)[0], dayRange(today, zone)[1], zone);
}

export function sleepAverage(days: Map<string, number>) {
  return days.size ? [...days.values()].reduce((sum, value) => sum + value, 0) / days.size : null;
}
