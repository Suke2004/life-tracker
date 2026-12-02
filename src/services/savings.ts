import type { Database } from '../db/types';
import { accountSchema } from './ledger';
import { readSettings, settingsSchema, writeSettings, type Settings } from './settings';

export const savingsLevels = [
  { percent: 0, name: 'Starter' },
  { percent: 25, name: 'Builder' },
  { percent: 50, name: 'Halfway' },
  { percent: 75, name: 'Final stretch' },
  { percent: 100, name: 'Goal reached' },
] as const;

export function savingsProgress(balance: number, target: number) {
  const saved = Math.max(0, balance);
  const thresholds = savingsLevels.map(level => ({ ...level, amount: Math.ceil(target * level.percent / 100) }));
  const level = thresholds.findLastIndex(step => saved >= step.amount);
  const next = thresholds[level + 1];
  return { level, thresholds, next, remaining: next ? next.amount - saved : 0, fraction: Math.min(saved / target, 1) };
}

export function setSavingsGoal(db: Database, value: Settings['savingsGoal']) {
  const goal = settingsSchema.shape.savingsGoal.parse(value);
  return db.atomic(async tx => {
    if (goal) {
      const account = await tx.getFirstAsync<{ id: string }>(
        'SELECT id FROM accounts WHERE id=? AND archived_at IS NULL', accountSchema.shape.id.parse(goal.accountId));
      if (!account) throw new Error('Choose an active account for this goal.');
    }
    await writeSettings(tx, { ...(await readSettings(tx)), savingsGoal: goal });
  });
}
