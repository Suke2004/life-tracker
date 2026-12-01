export type Bind = string | number | null;
export interface Sql {
  runAsync(sql: string, ...params: Bind[]): Promise<{ changes: number }>;
  getAllAsync<T>(sql: string, ...params: Bind[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, ...params: Bind[]): Promise<T | null>;
  execAsync(sql: string): Promise<void>;
}
export interface Database extends Sql {
  atomic<T>(operation: (tx: Sql) => Promise<T>): Promise<T>;
}
