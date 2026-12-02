import { z } from 'zod';
import type { Database, Sql } from '../db/types';
import { dayInput, instant, noteText, uuid } from '../domain/input';
import { addDays, dayOf, monthRange, shiftMonth } from '../domain/time';
import type { Period } from './health';

export const moods = [
  { key: 'low', label: 'Low', icon: 'rainy-outline' },
  { key: 'uneasy', label: 'Uneasy', icon: 'thunderstorm-outline' },
  { key: 'okay', label: 'Okay', icon: 'cloud-outline' },
  { key: 'good', label: 'Good', icon: 'partly-sunny-outline' },
  { key: 'bright', label: 'Bright', icon: 'sunny-outline' },
] as const;
export const flows = [
  { key: 'none', label: 'None' }, { key: 'spotting', label: 'Spotting' },
  { key: 'light', label: 'Light' }, { key: 'medium', label: 'Medium' }, { key: 'heavy', label: 'Heavy' },
] as const;
export const symptomLabels = {
  cramps: 'Cramps', bloating: 'Bloating', headache: 'Headache', fatigue: 'Fatigue',
  acne: 'Acne', tenderness: 'Breast tenderness', backache: 'Backache', nausea: 'Nausea',
  digestion: 'Digestive changes', discharge: 'Discharge',
};
type Symptom = keyof typeof symptomLabels;
const symptomKeys = Object.keys(symptomLabels) as Symptom[];
const symptomsInput = z.array(z.enum(symptomKeys)).max(symptomKeys.length)
  .refine(values => new Set(values).size === values.length);

const wellnessInput = z.object({
  local_date: dayInput,
  mood: z.enum(moods.map(item => item.key)).nullable(),
  energy: z.number().int().min(1).max(3).nullable(),
  stress: z.number().int().min(1).max(3).nullable(),
  flow: z.enum(flows.map(item => item.key)).nullable(),
  pain: z.number().int().min(0).max(10).nullable(),
  symptoms: symptomsInput,
  note: noteText,
});
export const wellnessSchema = wellnessInput.extend({
  id: uuid, symptoms: z.string().max(256), created_at: instant, updated_at: instant,
}).refine(row => {
  try { return symptomsInput.safeParse(JSON.parse(row.symptoms)).success; }
  catch { return false; }
});
type WellnessRow = z.infer<typeof wellnessSchema>;
export type WellnessInput = z.infer<typeof wellnessInput>;
export type Wellness = WellnessInput & Pick<WellnessRow, 'id' | 'created_at' | 'updated_at'>;

function fromRow(row: WellnessRow): Wellness {
  return { ...row, symptoms: symptomsInput.parse(JSON.parse(row.symptoms)) };
}

export async function getWellness(db: Sql, date: string) {
  const row = await db.getFirstAsync<WellnessRow>('SELECT * FROM wellness_logs WHERE local_date=?', date);
  return row ? fromRow(row) : null;
}

export async function wellnessHistory(db: Sql, limit: number, before?: string) {
  const rows = before
    ? await db.getAllAsync<WellnessRow>('SELECT * FROM wellness_logs WHERE local_date<? ORDER BY local_date DESC LIMIT ?', before, limit)
    : await db.getAllAsync<WellnessRow>('SELECT * FROM wellness_logs ORDER BY local_date DESC LIMIT ?', limit);
  return rows.map(fromRow);
}

export function recentWellness(db: Sql, first: string, last: string) {
  return db.getAllAsync<Pick<Wellness, 'local_date' | 'mood'>>(
    'SELECT local_date,mood FROM wellness_logs WHERE local_date>=? AND local_date<=? ORDER BY local_date', first, last);
}

export async function saveWellness(db: Database, id: string, input: WellnessInput, now: number, editing = false) {
  const row = wellnessInput.parse(input);
  if (row.local_date > dayOf(now)) throw new Error('Choose a date at or before today.');
  const { local_date, mood, energy, stress, flow, pain, symptoms, note } = row;
  if ([mood, energy, stress, flow, pain, note?.trim() || null].every(value => value === null) && !symptoms.length) {
    throw new Error('Add a mood, symptom or note before saving.');
  }
  await db.atomic(async tx => {
    const existing = await tx.getFirstAsync<{ id: string }>('SELECT id FROM wellness_logs WHERE local_date=?', local_date);
    if (existing && existing.id !== id) throw new Error('This date already has an entry. Open it from your history to edit it.');
    if (editing && !existing) throw new Error('This check-in was removed.');
    if (existing) {
      await tx.runAsync(`UPDATE wellness_logs SET mood=?, energy=?, stress=?, flow=?, pain=?, symptoms=?, note=?, updated_at=? WHERE id=?`,
        mood, energy, stress, flow, pain, JSON.stringify(symptoms), note, now, id);
    } else {
      await tx.runAsync(`INSERT INTO wellness_logs(id,local_date,mood,energy,stress,flow,pain,symptoms,note,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)`,
        id, local_date, mood, energy, stress, flow, pain, JSON.stringify(symptoms), note, now, now);
    }
  });
}

export function deleteWellness(db: Sql, id: string) {
  return db.runAsync('DELETE FROM wellness_logs WHERE id=?', id);
}

export async function cycleMonth(db: Sql, month: string) {
  const start = month + '-01';
  const next = shiftMonth(month, 1) + '-01';
  const periods = await db.getAllAsync<Period>(
    'SELECT * FROM period_logs WHERE start_date<? AND (end_date IS NULL OR end_date>=?)', next, start);
  const details = await db.getAllAsync<Pick<Wellness, 'local_date' | 'flow' | 'pain'>>(
    `SELECT local_date,flow,pain FROM wellness_logs WHERE local_date>=? AND local_date<?
      AND ((flow IS NOT NULL AND flow<>'none') OR pain IS NOT NULL OR symptoms<>'[]')`, start, next);
  return { periods, details: new Map(details.map(row => [row.local_date, row])) };
}

export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

export function monthDays(month: string) {
  const first = month + '-01';
  const [start, end] = monthRange(month, 'UTC');
  return Array.from({ length: (end - start) / 86_400_000 }, (_, offset) => addDays(first, offset));
}

export function describeDay(date: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) {
  return new Date(date + 'T00:00:00Z').toLocaleDateString('en-IN', { ...options, timeZone: 'UTC' });
}
