import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { migrate } from '../src/db/migrations';
import { parseMoney, inr } from '../src/domain/money';
import { accountBalances, archiveAccount, cashFlow, createAccount, ledger, ledgerBalance, listTransactions, type Posting } from '../src/services/ledger';
import { sqlite } from './sqlite';

test('decimal input stays in integer paise', () => {
  assert.deepEqual(['0.01','150','150.5','150.50'].map(value => parseMoney(value)), [1,15000,15050,15050]);
  for (const value of ['0','-1','1.001','1e3','1000000000','NaN']) assert.throws(() => parseMoney(value));
  assert.equal(inr(-12345678), '−₹1,23,456.78');
});

test('A01/A02: ledger, transfer, duplicate request, rollback, archive and restart', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'lifetrack-ledger-'));
  const path = join(directory, 'life.db');
  const now = Date.UTC(2026, 11, 1);
  const bank = randomUUID();
  const cash = randomUUID();
  let connection = sqlite(path);
  try {
    const { db } = connection;
    await migrate(db);
    await createAccount(db, { id: bank, name: 'Bank', type: 'bank', opening_balance_paise: 1000000, opened_at: now - 1 }, now);
    await createAccount(db, { id: cash, name: 'Cash', type: 'cash', opening_balance_paise: 100000, opened_at: now - 1 }, now);
    const service = ledger(db, randomUUID, () => now);
    const expense: Posting = { kind: 'expense', amount_paise: 25000, from_account_id: bank, to_account_id: null,
      category_id: 'food', reason: 'Food 100%', note: null, occurred_at: now };
    const [expenseId, duplicate] = await (async () => {
      const key = randomUUID();
      return Promise.all([service.create(expense, key), service.create(expense, key)]);
    })();
    assert.equal(expenseId, duplicate);
    await service.create({ ...expense, kind: 'income', amount_paise: 200000, from_account_id: null, to_account_id: bank, category_id: 'salary' }, randomUUID());
    const transfer: Posting = { ...expense, kind: 'transfer', amount_paise: 50000, to_account_id: cash, category_id: null };
    await service.create(transfer, randomUUID());
    assert.deepEqual((await accountBalances(db, now + 1)).map(row => row.balance_paise), [1125000, 150000]);
    assert.deepEqual(await cashFlow(db, now, now + 1), { income: 200000, expense: 25000 });
    assert.equal(await ledgerBalance(db, now + 1), 1275000);
    assert.equal((await listTransactions(db, { search: '100%', kind: 'expense' })).length, 1);
    await db.execAsync("CREATE TRIGGER bad_revision BEFORE INSERT ON transaction_revisions BEGIN SELECT RAISE(ABORT, 'test'); END");
    await assert.rejects(service.create(transfer, randomUUID()));
    assert.deepEqual((await accountBalances(db, now + 1)).map(row => row.balance_paise), [1125000, 150000]);
    await db.execAsync('DROP TRIGGER bad_revision');
    await service.update(expenseId, { ...expense, amount_paise: 30000 });
    assert.equal(await ledgerBalance(db, now + 1), 1270000);
    await archiveAccount(db, bank, now);
    await assert.rejects(service.create(expense, randomUUID()), /active account/);
    await service.remove(expenseId);
    assert.equal(await ledgerBalance(db, now + 1), 1300000);
    connection.close();
    connection = sqlite(path);
    await migrate(connection.db);
    assert.equal(await ledgerBalance(connection.db, now + 1), 1300000);
    assert.equal((await connection.db.getAllAsync('SELECT * FROM transaction_revisions')).length, 5);
  } finally {
    connection.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
