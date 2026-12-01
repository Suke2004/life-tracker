import { openDatabaseAsync } from 'expo-sqlite';
import { migrate } from './migrations';
import type { Database, Sql } from './types';

let opened: Promise<Database> | undefined;

async function connect(): Promise<Database> {
  const native = await openDatabaseAsync('lifetrack.db');
  // All callers share one queue. The transaction callback uses the underlying
  // connection directly so unrelated readers cannot enter its transaction.
  let tail: Promise<unknown> = Promise.resolve();
  function queue<T>(operation: () => Promise<T>): Promise<T> {
    const next = tail.then(operation);
    tail = next.catch(() => undefined);
    return next;
  }
  const db: Database = {
    runAsync: (sql, ...values) => queue(() => native.runAsync(sql, ...values)),
    execAsync: sql => queue(() => native.execAsync(sql)),
    getAllAsync: <T>(sql: string, ...values: Parameters<Sql['runAsync']> extends [string, ...infer V] ? V : never) =>
      queue(() => native.getAllAsync<T>(sql, ...values)),
    getFirstAsync: <T>(sql: string, ...values: Parameters<Sql['runAsync']> extends [string, ...infer V] ? V : never) =>
      queue(() => native.getFirstAsync<T>(sql, ...values)),
    atomic: operation => queue(async () => {
      await native.execAsync('BEGIN IMMEDIATE');
      try {
        const result = await operation(native);
        await native.execAsync('COMMIT');
        return result;
      } catch (error) {
        await native.execAsync('ROLLBACK');
        throw error;
      }
    }),
  };
  try { await migrate(db); return db; }
  catch (error) { await native.closeAsync(); throw error; }
}

export function openDatabase() {
  return opened ??= connect().catch(error => { opened = undefined; throw error; });
}
