import { DatabaseSync } from 'node:sqlite';
import type { Bind, Database, Sql } from '../src/db/types';

export function sqlite(path = ':memory:') {
  const native = new DatabaseSync(path);
  const sql: Sql = {
    execAsync: async statement => { native.exec(statement); },
    runAsync: async (statement, ...values) => ({ changes: Number(native.prepare(statement).run(...values).changes) }),
    getAllAsync: async <T>(statement: string, ...values: Bind[]) => native.prepare(statement).all(...values).map(row => ({ ...row }) as T),
    getFirstAsync: async <T>(statement: string, ...values: Bind[]) => native.prepare(statement).all(...values).map(row => ({ ...row }) as T)[0] ?? null,
  };
  let tail: Promise<unknown> = Promise.resolve();
  const db: Database = {
    ...sql,
    atomic<T>(operation: (tx: Sql) => Promise<T>) {
      const result = tail.then(async () => {
        native.exec('BEGIN IMMEDIATE');
        try {
          const value = await operation(sql);
          native.exec('COMMIT');
          return value;
        } catch (error) {
          native.exec('ROLLBACK');
          throw error;
        }
      });
      tail = result.catch(() => undefined);
      return result;
    },
  };
  return { db, close: () => native.close() };
}
