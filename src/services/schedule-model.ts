import { z } from 'zod';
import { binary, dayInput, instant, noteText, timeInput, title, uuid } from '../domain/input';

const record = { id: uuid, created_at: instant, updated_at: instant };
export const priorities = ['low','normal','high'] as const;
export const medicineSchema = z.object({ ...record, name: title, dose_text: title, instructions: noteText, active: binary });
export const taskSchema = z.object({
  ...record, title, description: noteText, priority: z.enum(priorities), archived_at: instant.nullable(),
});
export const ruleInput = z.object({
  frequency: z.enum(['once','daily','weekly']),
  local_time: timeInput, weekdays_mask: z.number().int().min(0).max(127),
  start_local_date: dayInput, end_local_date: dayInput.nullable(),
  lead_minutes: z.number().int().min(0).max(1440), notify: binary,
}).refine(value => value.frequency !== 'weekly' || value.weekdays_mask > 0, 'Select at least one weekday.')
  .refine(value => !value.end_local_date || value.end_local_date >= value.start_local_date, 'End date must be on or after the start date.');

export const ruleSchema = ruleInput.safeExtend({
  ...record, kind: z.enum(['medication','task']), owner_id: uuid, title,
  timezone_id: z.string().refine(zone => {
    try { new Intl.DateTimeFormat('en', { timeZone: zone }); return true; } catch { return false; }
  }, 'Invalid time zone.'),
  enabled: binary, revision: z.number().int().min(1), generated_through: dayInput.nullable(),
});

export const occurrenceSchema = z.object({
  ...record, rule_id: uuid, occurrence_key: z.string().min(1).max(100), local_date: dayInput,
  planned_at: instant, due_at: instant, status: z.enum(['pending','taken','skipped','completed','canceled']),
  actual_at: instant.nullable(), snooze_until: instant.nullable(), note: noteText,
  rule_revision: z.number().int().min(1), override_at: instant.nullable(),
  override_date: dayInput.nullable(), override_time: timeInput.nullable(), canceled_by_rule: binary,
}).refine(value => {
  const explicit = value.status !== 'pending' && !value.canceled_by_rule;
  return (value.actual_at !== null) === explicit &&
    (value.override_at !== null) === (value.override_date !== null && value.override_time !== null) &&
    (value.override_date === null) === (value.override_time === null) &&
    (value.status === 'pending' || value.snooze_until === null) &&
    (!value.canceled_by_rule || value.status === 'canceled');
}, 'Invalid occurrence state.');

export type Medicine = z.infer<typeof medicineSchema>;
export type Task = z.infer<typeof taskSchema>;
export type RuleInput = z.infer<typeof ruleInput>;
export type Rule = z.infer<typeof ruleSchema>;
export type Occurrence = z.infer<typeof occurrenceSchema>;
export type Due = Occurrence & {
  kind: Rule['kind']; owner_id: string; title: string; dose_text: string | null;
  lead_minutes: number; notify: 0 | 1; rule_enabled: 0 | 1;
  instructions: string | null; description: string | null; priority: Task['priority'] | null;
};

export const weekdayOptions = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
export const WINDOW_DAYS = 14;
