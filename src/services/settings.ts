import { z } from 'zod';
import { timeInput } from '../domain/input';
import type { Sql } from '../db/types';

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
});
export type Settings = z.infer<typeof settingsSchema>;

export const defaults: Settings = {
  currency: 'INR', onboarded: false, theme: 'system', waterGoal: 2000, waterInterval: 120,
  quietStart: '22:00', quietEnd: '07:00', waterAlerts: false, bedtime: null, wake: null,
  medicineGrace: 30, privateAlerts: true,
};

export async function readSettings(db: Sql) {
  const row = await db.getFirstAsync<{ value_json: string }>("SELECT value_json FROM settings WHERE key='preferences'");
  return row ? settingsSchema.parse(JSON.parse(row.value_json)) : defaults;
}

export async function writeSettings(db: Sql, settings: Settings) {
  const parsed = settingsSchema.parse(settings);
  await db.runAsync("INSERT INTO settings(key,value_json) VALUES('preferences',?) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json", JSON.stringify(parsed));
}
