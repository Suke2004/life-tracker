import { z } from 'zod';
import { positivePaise, timeInput, uuid } from '../domain/input';
import type { Database, Sql } from '../db/types';

export const paletteOptions = [
  { key: 'orchid', label: 'Orchid' }, { key: 'tide', label: 'Tide' }, { key: 'peach', label: 'Peach' },
] as const;
export const homeOptions = [
  { key: 'health', label: 'Health' }, { key: 'money', label: 'Money' }, { key: 'schedule', label: 'Schedule' },
] as const;

export const settingsSchema = z.object({
  currency: z.literal('INR'),
  onboarded: z.boolean(),
  theme: z.enum(['system', 'light', 'dark']),
  waterGoal: z.number().int().min(1).max(20000),
  waterInterval: z.number().int().min(15).max(720),
  quietStart: timeInput,
  quietEnd: timeInput,
  waterAlerts: z.boolean(),
  bedtime: timeInput.nullable(),
  wake: timeInput.nullable(),
  medicineGrace: z.number().int().min(0).max(1440),
  privateAlerts: z.boolean(),
  cycleAlerts: z.boolean().default(false),
  cycleLeadDays: z.number().int().min(1).max(7).default(2),
  weeklyMoneyAlerts: z.boolean().default(false),
  savingsGoal: z.object({ accountId: uuid, targetPaise: positivePaise }).nullable().default(null),
  palette: z.enum(['orchid', 'tide', 'peach']).default('orchid'),
  displayName: z.string().trim().max(30).default(''),
  motion: z.enum(['system', 'off']).default('system'),
  homeSections: z.object({ health: z.boolean(), money: z.boolean(), schedule: z.boolean() })
    .default({ health: true, money: true, schedule: true }),
  privateHome: z.boolean().default(false),
  screenProtection: z.boolean().default(false),
  emergencyRegion: z.enum(['india', 'custom']).default('india'),
  emergencyNumber: z.string().regex(/^\d{2,8}$|^$/, 'Enter a 2–8 digit emergency number.').default(''),
});
export type Settings = z.infer<typeof settingsSchema>;

export const defaults: Settings = {
  currency: 'INR', onboarded: false, theme: 'system', waterGoal: 2000, waterInterval: 120,
  quietStart: '22:00', quietEnd: '07:00', waterAlerts: false, bedtime: null, wake: null,
  medicineGrace: 30, privateAlerts: true,
  cycleAlerts: false, cycleLeadDays: 2, weeklyMoneyAlerts: false, savingsGoal: null,
  palette: 'orchid', displayName: '', motion: 'system',
  homeSections: { health: true, money: true, schedule: true }, privateHome: false,
  screenProtection: false, emergencyRegion: 'india', emergencyNumber: '',
};

export async function readSettings(db: Sql) {
  const row = await db.getFirstAsync<{ value_json: string }>("SELECT value_json FROM settings WHERE key='preferences'");
  return row ? settingsSchema.parse(JSON.parse(row.value_json)) : defaults;
}

export async function writeSettings(db: Sql, settings: Settings) {
  const parsed = settingsSchema.parse(settings);
  await db.runAsync("INSERT INTO settings(key,value_json) VALUES('preferences',?) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json", JSON.stringify(parsed));
}

export function updateSettings(db: Database, changes: Partial<Settings>) {
  return db.atomic(async tx => writeSettings(tx, { ...(await readSettings(tx)), ...changes }));
}

export async function readDeviceLock(db: Sql) {
  const row = await db.getFirstAsync<{ value_json: string }>("SELECT value_json FROM settings WHERE key='deviceLock'");
  return row?.value_json === 'true';
}

export async function writeDeviceLock(db: Sql, enabled: boolean) {
  await db.runAsync("INSERT INTO settings(key,value_json) VALUES('deviceLock',?) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json", String(enabled));
}
