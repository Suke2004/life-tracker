import type { Database, Sql } from '../db/types';
import { addDays, dayOf, dayOfWeek, deviceZone, epoch, parseLocal } from '../domain/time';
import { occurrenceSchema, WINDOW_DAYS, type Due, type Occurrence, type Rule } from './schedule-model';

export const occurrenceKey = (rule: string, day: string, time: string) => rule + ':' + day + 'T' + time;

export function matchesDay(rule: Rule, day: string) {
  if (day < rule.start_local_date || (rule.end_local_date && day > rule.end_local_date)) return false;
  if (rule.frequency === 'once') return day === rule.start_local_date;
  return rule.frequency === 'daily' || Boolean(rule.weekdays_mask & (1 << (dayOfWeek(day) - 1)));
}

function materializationEnd(rule: Rule, horizon: string) {
  if (rule.frequency === 'once') return rule.start_local_date;
  let last = horizon;
  // Keep the first date of a future task series visible and editable even
  // before its alerts fall within the rolling notification horizon.
  if (rule.kind === 'task') {
    for (let offset = 0; offset < 7; offset++) {
      const day = addDays(rule.start_local_date, offset);
      if (!matchesDay(rule, day)) continue;
      if (day > last) last = day;
      break;
    }
  }
  return rule.end_local_date && rule.end_local_date < last ? rule.end_local_date : last;
}

export async function materialize(db: Database, id: () => string, now = Date.now(), zone = deviceZone()) {
  const today = dayOf(now, zone);
  const last = addDays(today, WINDOW_DAYS - 1);
  const earliest = addDays(today, -89);
  await db.atomic(async tx => {
    const rules = await tx.getAllAsync<Rule>('SELECT * FROM schedule_rules WHERE enabled=1');
    for (const rule of rules) {
      const previousZone = rule.timezone_id;
      if (previousZone !== zone) {
        await tx.runAsync('UPDATE schedule_rules SET timezone_id=? WHERE id=?', zone, rule.id);
        const overrides = await tx.getAllAsync<Occurrence>(`SELECT * FROM occurrences
          WHERE rule_id=? AND status='pending' AND override_at>? AND override_date IS NOT NULL`, rule.id, now);
        for (const row of overrides) {
          if (!row.override_date || !row.override_time) continue;
          const due = epoch(row.override_date, row.override_time, zone);
          await tx.runAsync('UPDATE occurrences SET due_at=?,override_at=?,snooze_until=NULL,updated_at=? WHERE id=?',
            due, due, now, row.id);
        }
      }
      const start = rule.generated_through ? addDays(rule.generated_through, 1) : rule.start_local_date;
      // Always consider today onward. A watermark limits repeated historical expansion.
      const first = rule.frequency === 'once' ? rule.start_local_date :
        [start < today ? start : today, earliest, rule.start_local_date].sort().at(-1)!;
      const end = materializationEnd(rule, last);
      const existing = await tx.getAllAsync<Occurrence>('SELECT * FROM occurrences WHERE rule_id=? AND local_date>=?', rule.id, first);
      const byKey = new Map(existing.map(row => [row.occurrence_key, row]));
      const desired = new Set<string>();

      for (let day = first; day <= end; day = addDays(day, 1)) {
        if (!matchesDay(rule, day)) continue;
        const key = occurrenceKey(rule.id, day, rule.local_time);
        const planned = epoch(day, rule.local_time, zone);
        desired.add(key);
        const prior = byKey.get(key);
        if (!prior) {
          if (rule.generated_through && day <= rule.generated_through && planned < now) continue;
          const override = existing.some(row => row.local_date === day && row.override_at !== null && row.status !== 'canceled');
          if (override) continue;
          await tx.runAsync(`INSERT INTO occurrences
            (id,rule_id,occurrence_key,local_date,planned_at,due_at,status,rule_revision,created_at,updated_at,canceled_by_rule)
            VALUES(?,?,?,?,?,?,'pending',?,?,?,0)`, id(), rule.id, key, day, planned, planned, rule.revision, now, now);
          continue;
        }
        if (prior.status !== 'pending' && !prior.canceled_by_rule) continue;
        if (prior.due_at <= now && !prior.canceled_by_rule) continue;
        if (planned < now && prior.canceled_by_rule) continue;
        const overrideAt = previousZone !== zone && prior.override_date && prior.override_time
          ? epoch(prior.override_date, prior.override_time, zone) : prior.override_at;
        const due = overrideAt ?? planned;
        if (prior.canceled_by_rule || prior.planned_at !== planned || prior.rule_revision !== rule.revision || due !== prior.due_at) {
          await tx.runAsync(`UPDATE occurrences SET planned_at=?,due_at=?,override_at=?,status='pending',canceled_by_rule=0,
            rule_revision=?,updated_at=?,snooze_until=CASE WHEN due_at<>? THEN NULL ELSE snooze_until END WHERE id=?`,
          planned, due, overrideAt, rule.revision, now, due, prior.id);
        }
      }
      for (const row of existing) {
        if (!desired.has(row.occurrence_key) && row.status === 'pending' && row.due_at > now && row.override_at === null) {
          await cancelByRule(tx, row.id, now);
        }
      }
      if (!rule.generated_through || rule.generated_through < today) {
        await tx.runAsync('UPDATE schedule_rules SET generated_through=? WHERE id=?', today, rule.id);
      }
    }
  });
}

export async function cancelByRule(tx: Sql, id: string, now: number) {
  await tx.runAsync("UPDATE occurrences SET status='canceled',canceled_by_rule=1,snooze_until=NULL,updated_at=? WHERE id=? AND status='pending'", now, id);
}

const dueSelect = `SELECT o.*, r.kind, r.owner_id, r.title, r.lead_minutes, r.notify, r.enabled AS rule_enabled, m.dose_text, m.instructions, t.description, t.priority
  FROM occurrences o JOIN schedule_rules r ON r.id=o.rule_id
  LEFT JOIN medications m ON r.kind='medication' AND m.id=r.owner_id
  LEFT JOIN tasks t ON r.kind='task' AND t.id=r.owner_id`;

export function getOccurrence(db: Sql, id: string) {
  return db.getFirstAsync<Due>(dueSelect + ' WHERE o.id=?', id);
}

export function listDue(db: Sql, kind: Rule['kind'], filter: 'today' | 'upcoming' | 'overdue' | 'history', start: number, end: number, now: number, grace: number, limit: number) {
  const clauses = {
    today: 'o.due_at>=? AND o.due_at<? AND o.canceled_by_rule=0',
    upcoming: "o.status='pending' AND o.due_at>=? AND o.due_at<?",
    overdue: "o.status='pending' AND o.due_at<?",
    history: "(o.status IN ('taken','skipped','completed') OR (o.status='canceled' AND o.canceled_by_rule=0))",
  };
  const params = filter === 'overdue' ? [now - grace * 60000] : filter === 'history' ? [] : [start, end];
  return db.getAllAsync<Due>(dueSelect + ' WHERE r.kind=? AND ' + clauses[filter] +
    (filter === 'history' || filter === 'overdue' ? ' ORDER BY o.due_at DESC,o.id LIMIT ?' : ' ORDER BY o.due_at,o.id LIMIT ?'), kind, ...params, limit);
}

export function displayStatus(row: Pick<Due,'status' | 'due_at' | 'snooze_until' | 'kind'>, now: number, grace: number) {
  if (row.status !== 'pending') return row.status;
  if (row.snooze_until !== null && row.snooze_until > now) return 'snoozed';
  return row.due_at + (row.kind === 'medication' ? grace * 60000 : 0) < now ? 'overdue' : 'pending';
}

export function setStatus(db: Database, id: string, status: 'taken' | 'skipped' | 'completed' | 'canceled', now: number) {
  return db.atomic(async tx => {
    const row = await getOccurrence(tx, id);
    if (!row || row.status !== 'pending') throw new Error('This occurrence has already been resolved.');
    if (row.kind === 'medication' ? (status !== 'taken' && status !== 'skipped') : (status !== 'completed' && status !== 'canceled')) {
      throw new Error('Choose a status for this kind of occurrence.');
    }
    await tx.runAsync('UPDATE occurrences SET status=?,actual_at=?,snooze_until=NULL,updated_at=? WHERE id=?', status, now, now, id);
  });
}

export function snooze(db: Database, id: string, minutes: number, now: number) {
  return db.atomic(async tx => {
    const row = await getOccurrence(tx, id);
    if (!row || row.status !== 'pending') throw new Error('Only pending occurrences can be snoozed.');
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 120) throw new Error('Choose a snooze from 1 to 120 minutes.');
    if (!row.notify || (row.kind === 'medication' && !row.rule_enabled)) {
      throw new Error('Turn on the reminder to snooze this occurrence.');
    }
    const snoozedTo = now + minutes * 60000;
    const currentAlert = row.snooze_until ?? row.due_at - row.lead_minutes * 60000;
    if (snoozedTo <= currentAlert) throw new Error('Choose a snooze time later than the current reminder.');
    await tx.runAsync('UPDATE occurrences SET snooze_until=?,updated_at=? WHERE id=?', snoozedTo, now, id);
  });
}

export function moveOccurrence(db: Database, id: string, day: string, time: string, now: number, zone = deviceZone()) {
  return db.atomic(async tx => {
    const row = await getOccurrence(tx, id);
    if (!row || row.kind !== 'task' || row.status !== 'pending') throw new Error('Only pending tasks can be rescheduled.');
    const due = parseLocal(day, time, zone);
    occurrenceSchema.parse({ ...row, due_at: due, override_at: due, override_date: day, override_time: time });
    await tx.runAsync('UPDATE occurrences SET due_at=?,override_at=?,override_date=?,override_time=?,snooze_until=NULL,updated_at=? WHERE id=?',
      due, due, day, time, now, id);
  });
}
