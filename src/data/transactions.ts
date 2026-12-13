import { newId } from '../core/ids';
import type { Transaction, TxKind, TxSource } from '../core/types';
import type { Db } from './db';

interface TransactionRow {
  id: string;
  kind: TxKind;
  amount: number;
  wallet_id: string;
  wallet_to: string | null;
  category_id: string | null;
  occurred_at: number;
  local_date: string;
  note: string | null;
  source: TxSource;
  external_ref: string | null;
  shift_id: string | null;
  created_at: number;
}

export function mapTransaction(row: TransactionRow): Transaction {
  return {
    id: row.id,
    kind: row.kind,
    amount: row.amount,
    walletId: row.wallet_id,
    walletTo: row.wallet_to,
    categoryId: row.category_id,
    occurredAt: row.occurred_at,
    localDate: row.local_date,
    note: row.note,
    source: row.source,
    externalRef: row.external_ref,
    shiftId: row.shift_id,
    createdAt: row.created_at,
  };
}

export interface NewTransaction {
  id?: string;
  kind: TxKind;
  amount: number;
  walletId: string;
  walletTo?: string | null;
  categoryId?: string | null;
  occurredAt: number;
  localDate: string;
  note?: string | null;
  source: TxSource;
  externalRef?: string | null;
  shiftId?: string | null;
  createdAt?: number;
}

export interface TransactionFilter {
  from?: string;
  to?: string;
  kind?: TxKind | 'all';
  query?: string;
  shiftId?: string;
  limit?: number;
}

const SELECT = `SELECT id, kind, amount, wallet_id, wallet_to, category_id, occurred_at,
  local_date, note, source, external_ref, shift_id, created_at FROM transactions`;

export async function listTransactions(
  db: Db,
  filter: TransactionFilter = {},
): Promise<Transaction[]> {
  const where: string[] = [];
  const params: Array<string | number> = [];

  if (filter.from) {
    where.push('local_date >= ?');
    params.push(filter.from);
  }
  if (filter.to) {
    where.push('local_date <= ?');
    params.push(filter.to);
  }
  if (filter.kind && filter.kind !== 'all') {
    where.push('kind = ?');
    params.push(filter.kind);
  }
  if (filter.shiftId) {
    where.push('shift_id = ?');
    params.push(filter.shiftId);
  }
  if (filter.query && filter.query.trim()) {
    where.push('(note LIKE ? OR category_id LIKE ?)');
    const needle = `%${filter.query.trim()}%`;
    params.push(needle, needle);
  }

  const clause = where.length ? ` WHERE ${where.join(' AND ')}` : '';
  const limit = filter.limit ? ` LIMIT ${Math.max(1, Math.floor(filter.limit))}` : '';
  const rows = await db.all<TransactionRow>(
    `${SELECT}${clause} ORDER BY occurred_at DESC, created_at DESC${limit}`,
    params,
  );
  return rows.map(mapTransaction);
}

export async function getTransaction(db: Db, id: string): Promise<Transaction | null> {
  const row = await db.first<TransactionRow>(`${SELECT} WHERE id = ?`, [id]);
  return row ? mapTransaction(row) : null;
}

/** Inserts in one SQL transaction. Duplicate external refs are skipped, not fatal. */
export async function insertTransactions(
  db: Db,
  inputs: NewTransaction[],
): Promise<{ inserted: number }> {
  if (inputs.length === 0) return { inserted: 0 };

  return db.transaction(async (tx) => {
    let inserted = 0;
    for (const input of inputs) {
      const now = Date.now();
      const result = await tx.run(
        `INSERT INTO transactions (
          id, kind, amount, wallet_id, wallet_to, category_id, occurred_at, local_date,
          note, source, external_ref, shift_id, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT DO NOTHING`,
        [
          input.id ?? newId(),
          input.kind,
          Math.round(input.amount),
          input.walletId,
          input.walletTo ?? null,
          input.categoryId ?? null,
          input.occurredAt,
          input.localDate,
          input.note ?? null,
          input.source,
          input.externalRef ?? null,
          input.shiftId ?? null,
          input.createdAt ?? now,
        ],
      );
      inserted += result.changes;
    }
    return { inserted };
  });
}

export interface TransactionPatch {
  kind?: TxKind;
  amount?: number;
  walletId?: string;
  walletTo?: string | null;
  categoryId?: string | null;
  occurredAt?: number;
  localDate?: string;
  note?: string | null;
  shiftId?: string | null;
}

const COLUMNS: Record<keyof TransactionPatch, string> = {
  kind: 'kind',
  amount: 'amount',
  walletId: 'wallet_id',
  walletTo: 'wallet_to',
  categoryId: 'category_id',
  occurredAt: 'occurred_at',
  localDate: 'local_date',
  note: 'note',
  shiftId: 'shift_id',
};

export async function updateTransaction(
  db: Db,
  id: string,
  patch: TransactionPatch,
): Promise<void> {
  const assignments: string[] = [];
  const params: Array<string | number | null> = [];

  for (const [key, column] of Object.entries(COLUMNS) as Array<[keyof TransactionPatch, string]>) {
    if (!(key in patch)) continue;
    assignments.push(`${column} = ?`);
    const value = patch[key];
    params.push(typeof value === 'number' ? Math.round(value) : value ?? null);
  }

  if (assignments.length === 0) return;
  params.push(id);
  await db.run(`UPDATE transactions SET ${assignments.join(', ')} WHERE id = ?`, params);
}

export async function deleteTransaction(db: Db, id: string): Promise<void> {
  await db.run('DELETE FROM transactions WHERE id = ?', [id]);
}

export async function walletBalances(db: Db): Promise<Record<string, number>> {
  const rows = await db.all<{ id: string; balance: number }>(
    `SELECT w.id AS id,
       w.opening_balance + COALESCE(SUM(
         CASE
           WHEN t.kind = 'income' AND t.wallet_id = w.id THEN t.amount
           WHEN t.kind = 'expense' AND t.wallet_id = w.id THEN -t.amount
           WHEN t.kind = 'transfer' AND t.wallet_to = w.id THEN t.amount
           WHEN t.kind = 'transfer' AND t.wallet_id = w.id THEN -t.amount
           ELSE 0
         END
       ), 0) AS balance
     FROM wallets w
     LEFT JOIN transactions t ON (t.wallet_id = w.id OR t.wallet_to = w.id)
     GROUP BY w.id`,
  );
  const result: Record<string, number> = {};
  for (const row of rows) result[row.id] = Number(row.balance ?? 0);
  return result;
}

export async function countTransactions(db: Db): Promise<number> {
  const row = await db.first<{ total: number }>('SELECT COUNT(*) AS total FROM transactions');
  return Number(row?.total ?? 0);
}
