import { DatabaseSync } from 'node:sqlite';

import type { Db, SqlValue } from './db';

/**
 * Test/adapter for the same SQL the app runs on expo-sqlite. Node 22 ships node:sqlite,
 * which lets migrations and money queries be exercised without a device.
 */
export function createNodeDb(): Db & { close: () => void } {
  const native = new DatabaseSync(':memory:');

  const db: Db = {
    async exec(sql) {
      native.exec(sql);
    },
    async run(sql, params: SqlValue[] = []) {
      const result = native.prepare(sql).run(...params);
      return { changes: Number(result.changes) };
    },
    async all<T>(sql: string, params: SqlValue[] = []) {
      return native.prepare(sql).all(...params) as T[];
    },
    async first<T>(sql: string, params: SqlValue[] = []) {
      const row = native.prepare(sql).get(...params) as T | undefined;
      return row ?? null;
    },
    async transaction<T>(fn: (tx: Db) => Promise<T>) {
      native.exec('BEGIN');
      try {
        const value = await fn(db);
        native.exec('COMMIT');
        return value;
      } catch (error) {
        native.exec('ROLLBACK');
        throw error;
      }
    },
  };

  return {
    ...db,
    close() {
      native.close();
    },
  };
}
