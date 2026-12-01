import { z } from 'zod';
import type { Database, Sql } from '../db/types';
import { addDays, dayOf, deviceZone, parseLocal } from '../domain/time';
import { binary, dayInput, noteText, timeInput, title } from '../domain/input';
import { getOccurrence, materialize, cancelByRule } from './occurrences';
import { medicineSchema, priorities, ruleInput, taskSchema, type Medicine, type Rule, type RuleInput } from './schedule-model';

export const getMedicine = (db: Sql, id: string) => db.getFirstAsync<Medicine>('SELECT * FROM medications WHERE id=?', id);
export const listMedicines = (db: Sql) => db.getAllAsync<Medicine>('SELECT * FROM medications ORDER BY active DESC,name COLLATE NOCASE');
export const ownerRules = (db: Sql, kind: Rule['kind'], id: string) =>
  db.getAllAsync<Rule>('SELECT * FROM schedule_rules WHERE kind=? AND owner_id=? AND enabled=1 ORDER BY local_time', kind, id);

export async function insertRule(tx: Sql, id: string, kind: Rule['kind'], owner: string, label: string, input: RuleInput, zone: string, now: number) {
  await tx.runAsync(`INSERT INTO schedule_rules
    (id,kind,owner_id,title,frequency,local_time,weekdays_mask,start_local_date,end_local_date,timezone_id,lead_minutes,enabled,notify,revision,created_at,updated_at,generated_through)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,1,?,1,?,?,NULL)`, id, kind, owner, label, input.frequency, input.local_time, input.weekdays_mask,
  input.start_local_date, input.end_local_date, zone, input.lead_minutes, input.notify, now, now);
}

async function disableRule(tx: Sql, ruleId: string, now: number, from = now + 1) {
  await tx.runAsync('UPDATE schedule_rules SET enabled=0,revision=revision+1,updated_at=? WHERE id=?', now, ruleId);
  await tx.runAsync(`UPDATE occurrences SET snooze_until=NULL,updated_at=?
    WHERE rule_id=? AND status='pending' AND snooze_until IS NOT NULL
      AND EXISTS (SELECT 1 FROM schedule_rules WHERE id=? AND kind='medication')`, now, ruleId, ruleId);
  const pending = await tx.getAllAsync<{ id: string }>("SELECT id FROM occurrences WHERE rule_id=? AND status='pending' AND due_at>=?", ruleId, from);
  for (const row of pending) await cancelByRule(tx, row.id, now);
}

const medicineInput = z.object({
  name: title, dose_text: title, instructions: noteText, notify: binary,
  start: dayInput, end: dayInput.nullable(), times: z.array(timeInput).min(1, 'Add at least one dose time.').max(12),
  days: z.number().int().min(0).max(127),
}).refine(value => new Set(value.times).size === value.times.length, 'Use distinct dose times.')
  .refine(value => !value.end || value.end >= value.start, 'End date must be on or after the start date.');

const taskInput = z.object({ title, description: noteText, priority: z.enum(priorities), rule: ruleInput });

export function schedules(db: Database, id: () => string, clock = Date.now, zone = deviceZone) {
  return {
    saveMedicine: async (input: z.infer<typeof medicineInput>, existingId?: string) => {
      const data = medicineInput.parse(input);
      const now = clock();
      const localZone = zone();
      await materialize(db, id, now, localZone);
      await db.atomic(async tx => {
        const owner = existingId ?? id();
        if (existingId) {
          const before = await getMedicine(tx, owner);
          if (!before) throw new Error('This medication could not be found.');
          await tx.runAsync('UPDATE medications SET name=?,dose_text=?,instructions=?,active=1,updated_at=? WHERE id=?',
            data.name, data.dose_text, data.instructions, now, owner);
        } else {
          const row = medicineSchema.parse({ id: owner, ...data, active: 1, created_at: now, updated_at: now });
          await tx.runAsync('INSERT INTO medications VALUES(?,?,?,?,?,?,?)', row.id, row.name, row.dose_text, row.instructions, 1, now, now);
        }
        const rules = await ownerRules(tx, 'medication', owner);
        const unused = new Set(rules.map(rule => rule.id));
        for (const time of data.times) {
          const prior = rules.find(rule => rule.local_time === time);
          const today = dayOf(now, localZone);
          const firstFutureDay = parseLocal(today, time, localZone) <= now ? addDays(today, 1) : today;
          const newStart = existingId && !prior && data.start < firstFutureDay ? firstFutureDay : data.start;
          if (!prior && data.end && data.end < newStart) continue;
          const schedule = ruleInput.parse({
            frequency: data.days ? 'weekly' : 'daily', local_time: time, weekdays_mask: data.days,
            start_local_date: newStart, end_local_date: data.end, lead_minutes: 0, notify: data.notify,
          });
          if (prior) {
            unused.delete(prior.id);
            await tx.runAsync(`UPDATE schedule_rules SET title=?,frequency=?,weekdays_mask=?,start_local_date=?,end_local_date=?,
              notify=?,revision=revision+1,updated_at=? WHERE id=?`,
            data.name, schedule.frequency, data.days, data.start, data.end, data.notify, now, prior.id);
            // Cancel future slots outside the amended dates, including slots
            // earlier than the new generation start.
            await tx.runAsync(`UPDATE occurrences SET status='canceled',canceled_by_rule=1,snooze_until=NULL,updated_at=?
              WHERE rule_id=? AND status='pending' AND due_at>? AND (local_date<? OR (? IS NOT NULL AND local_date>?))`,
            now, prior.id, now, data.start, data.end, data.end);
          } else await insertRule(tx, id(), 'medication', owner, data.name, schedule, localZone, now);
        }
        for (const rule of unused) await disableRule(tx, rule, now);
      });
    },
    disableMedicine: async (owner: string) => {
      const now = clock();
      await materialize(db, id, now, zone());
      await db.atomic(async tx => {
        await tx.runAsync('UPDATE medications SET active=0,updated_at=? WHERE id=?', now, owner);
        for (const rule of await ownerRules(tx, 'medication', owner)) await disableRule(tx, rule.id, now);
      });
    },
    saveTask: async (input: z.infer<typeof taskInput>, fromOccurrence?: string) => {
      const data = taskInput.parse(input);
      const now = clock();
      const localZone = zone();
      await materialize(db, id, now, localZone);
      await db.atomic(async tx => {
        const owner = id();
        if (fromOccurrence) {
          const from = await getOccurrence(tx, fromOccurrence);
          if (!from || from.kind !== 'task' || from.status !== 'pending') throw new Error('Choose a pending task.');
          const rule = await tx.getFirstAsync<Rule>('SELECT * FROM schedule_rules WHERE id=? AND enabled=1', from.rule_id);
          if (!rule) throw new Error('This series is archived.');
          const start = parseLocal(data.rule.start_local_date, data.rule.local_time, localZone);
          if (data.rule.start_local_date < from.local_date || start < Math.min(from.planned_at, now)) {
            throw new Error('Start the replacement on or after the selected occurrence date.');
          }
          const completed = await tx.getFirstAsync(`SELECT id FROM occurrences WHERE rule_id=? AND planned_at>=? AND status='completed' LIMIT 1`, rule.id, from.planned_at);
          if (completed) throw new Error('A later occurrence is already complete. Reschedule this occurrence individually.');
          // Earlier pending occurrences remain actionable, including their existing reminders.
          await tx.runAsync(`UPDATE occurrences SET status='canceled',canceled_by_rule=1,snooze_until=NULL,updated_at=?
            WHERE rule_id=? AND planned_at>=? AND status='pending'`, now, rule.id, from.planned_at);
          if (rule.start_local_date < from.local_date) {
            const previous = addDays(from.local_date, -1);
            await tx.runAsync('UPDATE schedule_rules SET end_local_date=?,revision=revision+1,updated_at=? WHERE id=?', previous, now, rule.id);
          } else {
            await disableRule(tx, rule.id, now, from.due_at);
            await tx.runAsync('UPDATE tasks SET archived_at=?,updated_at=? WHERE id=?', now, now, rule.owner_id);
          }
        }
        const row = taskSchema.parse({ id: owner, ...data, archived_at: null, created_at: now, updated_at: now });
        await tx.runAsync('INSERT INTO tasks VALUES(?,?,?,?,?,?,?)', row.id, row.title, row.description, row.priority, null, now, now);
        await insertRule(tx, id(), 'task', owner, row.title, data.rule, localZone, now);
      });
    },
  };
}
