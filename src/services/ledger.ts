import { z } from 'zod';
import type { Database, Sql } from '../db/types';
import { instant, noteText, positivePaise, signedPaise, title, uuid } from '../domain/input';

export const accountTypes = ['cash', 'bank', 'wallet', 'other'] as const;
export const kinds = ['income', 'expense', 'transfer'] as const;
export const accountSchema = z.object({
  id: uuid, name: title, type: z.enum(accountTypes), opening_balance_paise: signedPaise,
  opened_at: instant, archived_at: instant.nullable(), created_at: instant, updated_at: instant,
});
export const categorySchema = z.object({
  id: z.string().min(1).max(100), name: title, kind: z.enum(['income', 'expense']), archived_at: instant.nullable(),
});
export const postingSchema = z.object({
  kind: z.enum(kinds), amount_paise: positivePaise, from_account_id: uuid.nullable(), to_account_id: uuid.nullable(),
  category_id: z.string().min(1).max(100).nullable(), reason: title, note: noteText, occurred_at: instant,
}).superRefine((posting, context) => {
  const { kind, from_account_id: from, to_account_id: to, category_id: category } = posting;
  const valid = kind === 'transfer' ? from && to && from !== to && !category
    : category && (kind === 'income' ? !from && to : from && !to);
  if (!valid) context.addIssue({ code: 'custom', message: 'Choose the required accounts and a matching category. Transfers need two different accounts.' });
});
export const transactionSchema = z.object({
  ...postingSchema.shape, id: uuid, client_request_id: uuid, created_at: instant, updated_at: instant, deleted_at: instant.nullable(),
}).superRefine((value, context) => {
  if (!postingSchema.safeParse(value).success) context.addIssue({ code: 'custom', message: 'Invalid transaction direction.' });
});
export const revisionSchema = z.object({
  id: uuid, transaction_id: uuid, operation: z.enum(['create', 'update', 'delete']),
  before_json: z.string().max(10000).nullable(), after_json: z.string().max(10000).nullable(), created_at: instant,
});
export type Account = z.infer<typeof accountSchema>;
export type Category = z.infer<typeof categorySchema>;
export type Posting = z.infer<typeof postingSchema>;
export type Transaction = z.infer<typeof transactionSchema>;
export type HistoryRow = Transaction & { from_name: string | null; to_name: string | null; category_name: string | null };
type Balance = Account & { balance_paise: number };

export async function createAccount(db: Sql, account: Pick<Account, 'id' | 'name' | 'type' | 'opening_balance_paise' | 'opened_at'>, now: number) {
  const data = accountSchema.parse({ ...account, archived_at: null, created_at: now, updated_at: now });
  if (data.opened_at > now) throw new Error('Account opening cannot be in the future.');
  await db.runAsync('INSERT INTO accounts VALUES(?,?,?,?,?,?,?,?)', data.id, data.name, data.type,
    data.opening_balance_paise, data.opened_at, null, now, now);
}

export async function renameAccount(db: Sql, id: string, name: string, now: number) {
  await db.runAsync('UPDATE accounts SET name=?, updated_at=? WHERE id=?', title.parse(name), now, id);
}

export async function archiveAccount(db: Sql, id: string, now: number) {
  await db.runAsync('UPDATE accounts SET archived_at=?, updated_at=? WHERE id=? AND archived_at IS NULL', now, now, id);
}

export function accountBalances(db: Sql, before: number) {
  return db.getAllAsync<Balance>(`
    SELECT a.*, a.opening_balance_paise + COALESCE(SUM(
      CASE WHEN t.to_account_id=a.id THEN t.amount_paise ELSE 0 END -
      CASE WHEN t.from_account_id=a.id THEN t.amount_paise ELSE 0 END
    ),0) AS balance_paise
    FROM accounts a LEFT JOIN transactions t ON
      (t.from_account_id=a.id OR t.to_account_id=a.id) AND t.deleted_at IS NULL AND t.occurred_at<?
    WHERE a.opened_at<? GROUP BY a.id ORDER BY a.archived_at IS NOT NULL, a.name COLLATE NOCASE
  `, before, before);
}

export async function ledgerBalance(db: Sql, before: number) {
  const row = await db.getFirstAsync<{ total: number }>('SELECT COALESCE(SUM(opening_balance_paise),0) AS total FROM accounts WHERE opened_at<?', before);
  // Every included transfer has equal debits and credits. The aggregate
  // therefore needs only opening balances and external cash flow.
  const flow = await cashFlow(db, -Number.MAX_SAFE_INTEGER, before);
  return (row?.total ?? 0) + flow.income - flow.expense;
}

export async function cashFlow(db: Sql, start: number, end: number) {
  return (await db.getFirstAsync<{ income: number; expense: number }>(`
    SELECT COALESCE(SUM(CASE WHEN kind='income' THEN amount_paise END),0) AS income,
           COALESCE(SUM(CASE WHEN kind='expense' THEN amount_paise END),0) AS expense
    FROM transactions WHERE deleted_at IS NULL AND occurred_at>=? AND occurred_at<?
  `, start, end)) ?? { income: 0, expense: 0 };
}

const historySelect = `SELECT t.*, a.name AS from_name, b.name AS to_name, c.name AS category_name
  FROM transactions t LEFT JOIN accounts a ON a.id=t.from_account_id
  LEFT JOIN accounts b ON b.id=t.to_account_id LEFT JOIN categories c ON c.id=t.category_id`;

export function listTransactions(db: Sql, filters: {
  search?: string; kind?: Posting['kind']; account?: string; category?: string; start?: number; end?: number; limit?: number; offset?: number;
} = {}) {
  const search = '%' + (filters.search ?? '').replace(/[\\%_]/g, '\\$&') + '%';
  return db.getAllAsync<HistoryRow>(`${historySelect}
    WHERE t.deleted_at IS NULL AND (t.reason LIKE ? ESCAPE '\\' OR COALESCE(t.note,'') LIKE ? ESCAPE '\\')
      AND (? IS NULL OR t.kind=?) AND (? IS NULL OR t.from_account_id=? OR t.to_account_id=?)
      AND (? IS NULL OR t.category_id=?) AND t.occurred_at>=? AND t.occurred_at<?
    ORDER BY t.occurred_at DESC,t.created_at DESC,t.id LIMIT ? OFFSET ?
  `, search, search, filters.kind ?? null, filters.kind ?? null, filters.account ?? null, filters.account ?? null,
  filters.account ?? null, filters.category ?? null, filters.category ?? null, filters.start ?? -Number.MAX_SAFE_INTEGER, filters.end ?? Number.MAX_SAFE_INTEGER,
  filters.limit ?? -1, filters.offset ?? 0);
}

export const getPosting = (db: Sql, id: string) => db.getFirstAsync<Transaction>('SELECT * FROM transactions WHERE id=? AND deleted_at IS NULL', id);

async function checkPosting(db: Sql, posting: Posting, now: number, existing?: Transaction) {
  if (posting.occurred_at > now) throw new Error('Choose a transaction time at or before now.');
  for (const id of [posting.from_account_id, posting.to_account_id]) {
    if (!id) continue;
    const account = await db.getFirstAsync<Account>('SELECT * FROM accounts WHERE id=?', id);
    if (!account || (account.archived_at !== null && id !== existing?.from_account_id && id !== existing?.to_account_id)) {
      throw new Error('Choose an active account.');
    }
    if (posting.occurred_at < account.opened_at) throw new Error('Transaction time is before the account opened.');
  }
  if (posting.category_id) {
    const category = await db.getFirstAsync<Category>('SELECT * FROM categories WHERE id=?', posting.category_id);
    if (!category || category.kind !== posting.kind || (category.archived_at !== null && category.id !== existing?.category_id)) {
      throw new Error('Choose a category matching the transaction type.');
    }
  }
}

export function ledger(db: Database, id: () => string, now = Date.now) {
  async function revision(tx: Sql, operation: 'create' | 'update' | 'delete', before: Transaction | null, after: Transaction) {
    await tx.runAsync('INSERT INTO transaction_revisions VALUES(?,?,?,?,?,?)',
      id(), after.id, operation, before ? JSON.stringify(before) : null, JSON.stringify(after), after.updated_at);
  }
  return {
    create: (input: Posting, requestId: string) => db.atomic(async tx => {
      const prior = await tx.getFirstAsync<Transaction>('SELECT * FROM transactions WHERE client_request_id=?', uuid.parse(requestId));
      if (prior) return prior.id;
      const posting = postingSchema.parse(input);
      const timestamp = now();
      await checkPosting(tx, posting, timestamp);
      const row: Transaction = { ...posting, id: id(), client_request_id: requestId, created_at: timestamp, updated_at: timestamp, deleted_at: null };
      await tx.runAsync(`INSERT INTO transactions
        (id,kind,amount_paise,from_account_id,to_account_id,category_id,reason,note,occurred_at,created_at,updated_at,deleted_at,client_request_id)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`, row.id, row.kind, row.amount_paise, row.from_account_id, row.to_account_id,
      row.category_id, row.reason, row.note, row.occurred_at, row.created_at, row.updated_at, null, row.client_request_id);
      await revision(tx, 'create', null, row);
      return row.id;
    }),
    update: (postingId: string, input: Posting) => db.atomic(async tx => {
      const before = await getPosting(tx, postingId);
      if (!before) throw new Error('This transaction no longer exists.');
      const posting = postingSchema.parse(input);
      const timestamp = now();
      await checkPosting(tx, posting, timestamp, before);
      await tx.runAsync(`UPDATE transactions SET kind=?,amount_paise=?,from_account_id=?,to_account_id=?,category_id=?,
        reason=?,note=?,occurred_at=?,updated_at=? WHERE id=?`, posting.kind, posting.amount_paise, posting.from_account_id,
      posting.to_account_id, posting.category_id, posting.reason, posting.note, posting.occurred_at, timestamp, postingId);
      await revision(tx, 'update', before, { ...before, ...posting, updated_at: timestamp });
    }),
    remove: (postingId: string) => db.atomic(async tx => {
      const before = await getPosting(tx, postingId);
      if (!before) return;
      const timestamp = now();
      await tx.runAsync('UPDATE transactions SET deleted_at=?,updated_at=? WHERE id=?', timestamp, timestamp, postingId);
      await revision(tx, 'delete', before, { ...before, deleted_at: timestamp, updated_at: timestamp });
    }),
  };
}
