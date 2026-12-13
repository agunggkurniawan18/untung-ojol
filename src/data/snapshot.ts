import type { Category, Shift, Snapshot, Transaction, Wallet } from '../core/types';
import type { Db } from './db';
import { getRawSettings } from './catalog';
import { listTransactions } from './transactions';
import { listShifts } from './shifts';

export async function loadSnapshot(db: Db): Promise<Snapshot> {
  const wallets = await db.all<{
    id: string;
    name: string;
    kind: Wallet['kind'];
    sort: number;
    archived: number;
    opening_balance: number;
  }>('SELECT id, name, kind, sort, archived, opening_balance FROM wallets ORDER BY sort ASC');

  const categories = await db.all<{
    id: string;
    name: string;
    direction: Category['direction'];
    icon: string;
    system: number;
    sort: number;
  }>('SELECT id, name, direction, icon, system, sort FROM categories ORDER BY sort ASC');

  const transactions: Transaction[] = await listTransactions(db);
  const shifts: Shift[] = await listShifts(db, 10_000);
  const settings = await getRawSettings(db);

  return {
    wallets: wallets.map((row) => ({
      id: row.id,
      name: row.name,
      kind: row.kind,
      sort: row.sort,
      archived: row.archived === 1,
      openingBalance: row.opening_balance,
    })),
    categories: categories.map((row) => ({
      id: row.id,
      name: row.name,
      direction: row.direction,
      icon: row.icon,
      system: row.system === 1,
      sort: row.sort,
    })),
    transactions,
    shifts,
    settings,
  };
}

/** Restores a backup wholesale. Either every row lands, or the old data is untouched. */
export async function replaceAll(db: Db, snapshot: Snapshot): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.exec('DELETE FROM transactions; DELETE FROM shifts; DELETE FROM settings;');
    await tx.exec('DELETE FROM wallets; DELETE FROM categories;');

    for (const wallet of snapshot.wallets) {
      await tx.run(
        'INSERT INTO wallets (id, name, kind, sort, archived, opening_balance) VALUES (?, ?, ?, ?, ?, ?)',
        [
          wallet.id,
          wallet.name,
          wallet.kind,
          wallet.sort,
          wallet.archived ? 1 : 0,
          wallet.openingBalance ?? 0,
        ],
      );
    }

    for (const category of snapshot.categories) {
      await tx.run(
        'INSERT INTO categories (id, name, direction, icon, system, sort) VALUES (?, ?, ?, ?, ?, ?)',
        [
          category.id,
          category.name,
          category.direction,
          category.icon ?? '',
          category.system ? 1 : 0,
          category.sort ?? 0,
        ],
      );
    }

    for (const shift of snapshot.shifts) {
      await tx.run('INSERT INTO shifts (id, started_at, ended_at, note) VALUES (?, ?, ?, ?)', [
        shift.id,
        shift.startedAt,
        shift.endedAt,
        shift.note ?? null,
      ]);
    }

    for (const txRow of snapshot.transactions) {
      await tx.run(
        `INSERT INTO transactions (
          id, kind, amount, wallet_id, wallet_to, category_id, occurred_at, local_date,
          note, source, external_ref, shift_id, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          txRow.id,
          txRow.kind,
          txRow.amount,
          txRow.walletId,
          txRow.walletTo ?? null,
          txRow.categoryId ?? null,
          txRow.occurredAt,
          txRow.localDate,
          txRow.note ?? null,
          txRow.source,
          txRow.externalRef ?? null,
          txRow.shiftId ?? null,
          txRow.createdAt,
        ],
      );
    }

    for (const [key, value] of Object.entries(snapshot.settings)) {
      await tx.run('INSERT INTO settings (key, value) VALUES (?, ?)', [key, value]);
    }
  });
}
