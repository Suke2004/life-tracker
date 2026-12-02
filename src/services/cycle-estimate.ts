import type { Sql } from '../db/types';
import { addDays } from '../domain/time';
import { daysBetween } from './wellness';

const recentStarts = 7;

export function estimateCycle(starts: readonly string[]) {
  const dates = [...new Set(starts)].sort().slice(-recentStarts);
  const lastStart = dates.at(-1);
  if (!lastStart) return null;

  const gaps = dates.slice(1).map((date, index) => daysBetween(dates[index], date)).sort((a, b) => a - b);
  const middle = Math.floor(gaps.length / 2);
  const cycleDays = gaps.length ? Math.round((gaps[middle] + gaps[Math.floor((gaps.length - 1) / 2)]) / 2) : 28;
  // A planning window based on observed variation, with room either side for sparse or identical logs.
  const earliestGap = gaps.length ? Math.max(1, Math.min(gaps[0], cycleDays - 3)) : 21;
  const latestGap = gaps.length ? Math.max(gaps.at(-1)!, cycleDays + 3) : 35;
  return {
    date: addDays(lastStart, cycleDays), earliest: addDays(lastStart, earliestGap), latest: addDays(lastStart, latestGap),
    lastStart, cycleDays, gaps: gaps.length,
  };
}

export async function readCycleEstimate(db: Sql, today: string) {
  const rows = await db.getAllAsync<{ start_date: string }>(
    'SELECT start_date FROM period_logs WHERE start_date<=? ORDER BY start_date DESC LIMIT ?', today, recentStarts);
  return estimateCycle(rows.map(row => row.start_date));
}

export type CycleEstimate = NonNullable<ReturnType<typeof estimateCycle>>;
