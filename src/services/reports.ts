import type { Database, Sql } from '../db/types';
import { decimal } from '../domain/money';
import { addDays, deviceZone, dayOf, dayRange, monthRange, shiftMonth } from '../domain/time';
import { cashFlow, ledgerBalance, listTransactions, type HistoryRow } from './ledger';
import { sleepAverage, sleepDayTotals } from './health';

type DailyExpense = { day: string; amount: number };
type CategoryExpense = { id: string; name: string; amount: number };

function bounds(month: string, now: number, zone: string) {
  if (!/^\d{4}-\d{2}$/.test(month) || month > dayOf(now, zone).slice(0, 7)) throw new Error('Choose a current or past month.');
  const [start, end] = monthRange(month, zone);
  return { start, end: Math.min(now + 1, end), partial: end > now + 1 };
}

async function dailyExpenses(db: Sql, month: string, cutoff: number, zone: string) {
  const days: [string, number, number][] = [];
  for (let day = month + '-01'; day.startsWith(month); day = addDays(day, 1)) {
    const [start, end] = dayRange(day, zone);
    if (start >= cutoff) break;
    days.push([day, start, Math.min(end, cutoff)]);
  }
  if (!days.length) return [];
  return db.getAllAsync<DailyExpense>(`WITH days(day, start_at, end_at) AS (VALUES ${days.map(() => '(?,?,?)').join(',')})
    SELECT days.day,COALESCE(SUM(t.amount_paise),0) AS amount FROM days
    LEFT JOIN transactions t ON t.occurred_at>=days.start_at AND t.occurred_at<days.end_at
      AND t.deleted_at IS NULL AND t.kind='expense' GROUP BY days.day ORDER BY days.day`, ...days.flat());
}

function expenseCategories(db: Sql, start: number, end: number) {
  return db.getAllAsync<CategoryExpense>(`SELECT c.id,c.name,SUM(t.amount_paise) AS amount
    FROM transactions t JOIN categories c ON c.id=t.category_id
    WHERE t.kind='expense' AND t.deleted_at IS NULL AND t.occurred_at>=? AND t.occurred_at<?
    GROUP BY c.id ORDER BY amount DESC,c.name`, start, end);
}

export function monthFlowSummary(db: Database, month: string, now = Date.now(), zone = deviceZone()) {
  const { start, end } = bounds(month, now, zone);
  return db.atomic(async tx => {
    const flow = await cashFlow(tx, start, end);
    return { ...flow, net: flow.income - flow.expense, categories: await expenseCategories(tx, start, end) };
  });
}

export function monthReport(db: Database, month: string, now = Date.now(), zone = deviceZone()) {
  const { start, end, partial } = bounds(month, now, zone);
  return db.atomic(async tx => {
    const [previousStart, previousEnd] = monthRange(shiftMonth(month, -1), zone);
    const flow = await cashFlow(tx, start, end);
    const previous = await cashFlow(tx, previousStart, previousEnd);
    const previousCount = await tx.getFirstAsync<{ n: number }>(
      "SELECT COUNT(*) AS n FROM transactions WHERE deleted_at IS NULL AND kind<>'transfer' AND occurred_at>=? AND occurred_at<?", previousStart, previousEnd);
    const opening = await ledgerBalance(tx, start);
    const closing = await ledgerBalance(tx, end);
    const adjustments = await tx.getFirstAsync<{ total: number }>(
      'SELECT COALESCE(SUM(opening_balance_paise),0) AS total FROM accounts WHERE opened_at>=? AND opened_at<?', start, end);
    const categories = await expenseCategories(tx, start, end);
    const daily = await dailyExpenses(tx, month, end, zone);
    const sleep = await sleepDayTotals(tx, start, end, zone);
    return { ...flow, net: flow.income - flow.expense, opening, closing, adjustment: adjustments?.total ?? 0,
      categories, daily, partial, previous: previousCount?.n ? previous : null, sleep: sleepAverage(sleep), sleepDays: sleep.size };
  });
}

export function csvCell(value: string, userText = false) {
  const safe = userText && (/^[\s\p{Cf}]*[=+\-@＝＋－＠]/u.test(value) || /^[\t\r\n]/.test(value)) ? "'" + value : value;
  return '"' + safe.replace(/"/g, '""') + '"';
}

export function expenseCsv(rows: HistoryRow[], zone: string) {
  const fields = rows.map(row => [
    csvCell(new Date(row.occurred_at).toISOString()), csvCell(zone), csvCell(row.kind),
    decimal(row.amount_paise), csvCell(row.from_name ?? '', true), csvCell(row.category_name ?? '', true),
    csvCell(row.reason, true), csvCell(row.note ?? '', true),
  ].join(','));
  return ['timestamp_utc,reporting_timezone,type,amount_inr,account,category,reason,note', ...fields].join('\r\n') + '\r\n';
}

export async function exportMonth(db: Database, month: string, now = Date.now(), zone = deviceZone()) {
  const { start, end } = bounds(month, now, zone);
  return expenseCsv(await listTransactions(db, { kind: 'expense', start, end }), zone);
}
