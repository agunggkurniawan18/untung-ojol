import * as SQLite from 'expo-sqlite';

import type { Db, SqlValue } from './db';

const DB_NAME = 'untung-ojol.db';

let cached: Promise<Db> | null = null;

export function getDb(): Promise<Db> {
  if (!cached) cached = open();
  return cached;
}

async function open(): Promise<Db> {
  const native = await SQLite.openDatabaseAsync(DB_NAME);
  await native.execAsync('PRAGMA journal_mode = WAL;');
  await native.execAsync('PRAGMA foreign_keys = ON;');

  const db: Db = {
    async exec(sql) {
      await native.execAsync(sql);
    },
    async run(sql, params = []) {
      const result = await native.runAsync(sql, params as SQLite.SQLiteBindValue[]);
      return { changes: result.changes };
    },
    async all<T>(sql: string, params: SqlValue[] = []) {
      return (await native.getAllAsync(sql, params as SQLite.SQLiteBindValue[])) as T[];
    },
    async first<T>(sql: string, params: SqlValue[] = []) {
      return (await native.getFirstAsync(sql, params as SQLite.SQLiteBindValue[])) as T | null;
    },
    async transaction<T>(fn: (tx: Db) => Promise<T>) {
      let value: T | undefined;
      await native.withTransactionAsync(async () => {
        value = await fn(db);
      });
      return value as T;
    },
  };

  return db;
}
