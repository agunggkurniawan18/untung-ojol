import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { balances } from '../core/ledger';
import { CATEGORY_IDS, LATEST_SCHEMA_VERSION, migrate, WALLET_SALDO, WALLET_TUNAI } from './schema';
import { getRawSettings, listCategories, listWallets, loadSettings, setSetting } from './catalog';
import { createNodeDb } from './node-db';
import type { Db } from './db';
import { loadSnapshot, replaceAll } from './snapshot';
import { endShift, getOpenShift, ShiftAlreadyOpenError, startShift } from './shifts';
import {
  countTransactions,
  deleteTransaction,
  getTransaction,
  insertTransactions,
  listTransactions,
  updateTransaction,
  walletBalances,
} from './transactions';

const DAY = '2026-03-11';
const HOUR = 3_600_000;
const NOON = Date.UTC(2026, 2, 11, 5, 0); // 12:00 Jakarta

let db: Db & { close: () => void };

beforeEach(async () => {
  db = createNodeDb();
  await migrate(db);
});

afterEach(() => {
  db.close();
});

describe('migrations', () => {
  it('seeds the two dompet and the thirteen categories', async () => {
    const wallets = await listWallets(db);
    expect(wallets.map((wallet) => wallet.id)).toEqual([WALLET_TUNAI, WALLET_SALDO]);
    expect(wallets[0].openingBalance).toBe(0);

    const categories = await listCategories(db);
    expect(categories).toHaveLength(13);
    expect(categories.filter((c) => c.direction === 'in').map((c) => c.name)).toEqual([
      'Order Gojek',
      'Order Grab',
      'Tip & Bonus',
      'Lain-lain',
    ]);
    expect(categories.some((c) => c.id === CATEGORY_IDS.fuel && c.name === 'Bensin')).toBe(true);
  });

  it('is idempotent when run again', async () => {
    await migrate(db);
    expect(await listWallets(db)).toHaveLength(2);
    expect(await listCategories(db)).toHaveLength(13);
    const version = await db.first<{ user_version: number }>('PRAGMA user_version');
    expect(version?.user_version).toBe(LATEST_SCHEMA_VERSION);
  });

  it('seeds default settings', async () => {
    const settings = await loadSettings(db);
    expect(settings.targetHarian).toBe(150_000);
    expect(settings.geminiModel).toBe('gemini-2.5-flash');
    expect(settings.scanProvider).toBe('gemini');
    expect(settings.deepseekModel).toBe('deepseek-flash');
    expect(settings.openrouterModel).toBe('nvidia/nemotron-3.5-super-vl:free');
    expect(settings.lastExportAt).toBeNull();
  });
});

describe('transactions', () => {
  it('stores income, expense and cairkan, and derives balances that match the core', async () => {
    await insertTransactions(db, [
      {
        kind: 'income',
        amount: 200_000,
        walletId: WALLET_SALDO,
        categoryId: CATEGORY_IDS.gojek,
        occurredAt: NOON,
        localDate: DAY,
        source: 'manual',
        note: 'Order Gojek',
      },
      {
        kind: 'expense',
        amount: 30_000,
        walletId: WALLET_SALDO,
        categoryId: CATEGORY_IDS.fuel,
        occurredAt: NOON + HOUR,
        localDate: DAY,
        source: 'manual',
      },
      {
        kind: 'transfer',
        amount: 150_000,
        walletId: WALLET_SALDO,
        walletTo: WALLET_TUNAI,
        occurredAt: NOON + 2 * HOUR,
        localDate: DAY,
        source: 'manual',
      },
    ]);

    const stored = await listTransactions(db);
    expect(stored).toHaveLength(3);

    const sqlBalances = await walletBalances(db);
    const wallets = await listWallets(db);
    expect(sqlBalances).toEqual(balances(stored, wallets));
    expect(sqlBalances[WALLET_TUNAI]).toBe(150_000);
    expect(sqlBalances[WALLET_SALDO]).toBe(20_000);
  });

  it('skips a duplicate external ref instead of exploding', async () => {
    const row = {
      kind: 'income' as const,
      amount: 12_000,
      walletId: WALLET_SALDO,
      occurredAt: NOON,
      localDate: DAY,
      source: 'scan_screenshot' as const,
      externalRef: 'ORD-1',
    };
    expect(await insertTransactions(db, [row])).toEqual({ inserted: 1 });
    expect(await insertTransactions(db, [row])).toEqual({ inserted: 0 });
    expect(await countTransactions(db)).toBe(1);
  });

  it('rejects a cairkan to the same wallet and a zero amount', async () => {
    await expect(
      insertTransactions(db, [
        {
          kind: 'transfer',
          amount: 10_000,
          walletId: WALLET_TUNAI,
          walletTo: WALLET_TUNAI,
          occurredAt: NOON,
          localDate: DAY,
          source: 'manual',
        },
      ]),
    ).rejects.toThrow();

    await expect(
      insertTransactions(db, [
        {
          kind: 'income',
          amount: 0,
          walletId: WALLET_TUNAI,
          occurredAt: NOON,
          localDate: DAY,
          source: 'manual',
        },
      ]),
    ).rejects.toThrow();
  });

  it('filters by day range, kind and note text', async () => {
    await insertTransactions(db, [
      {
        kind: 'income',
        amount: 50_000,
        walletId: WALLET_TUNAI,
        occurredAt: NOON,
        localDate: '2026-03-09',
        source: 'manual',
        note: 'Order pagi',
      },
      {
        kind: 'expense',
        amount: 20_000,
        walletId: WALLET_TUNAI,
        occurredAt: NOON,
        localDate: DAY,
        source: 'manual',
        note: 'Bensin pertalite',
      },
      {
        kind: 'expense',
        amount: 5_000,
        walletId: WALLET_TUNAI,
        occurredAt: NOON,
        localDate: DAY,
        source: 'manual',
        note: 'Parkir',
      },
    ]);

    expect(await listTransactions(db, { from: DAY, to: DAY })).toHaveLength(2);
    expect(await listTransactions(db, { kind: 'expense' })).toHaveLength(2);
    expect(await listTransactions(db, { query: 'bensin' })).toHaveLength(1);
    expect(await listTransactions(db, { kind: 'income', query: 'pagi' })).toHaveLength(1);
  });

  it('updates the local date so a late entry moves to the right day', async () => {
    const { inserted } = await insertTransactions(db, [
      {
        kind: 'income',
        amount: 40_000,
        walletId: WALLET_TUNAI,
        occurredAt: NOON,
        localDate: DAY,
        source: 'manual',
        note: 'Telat catat',
      },
    ]);
    expect(inserted).toBe(1);

    const before = await listTransactions(db);
    await updateTransaction(db, before[0].id, { localDate: '2026-03-10', amount: 45_000 });

    const updated = await getTransaction(db, before[0].id);
    expect(updated?.localDate).toBe('2026-03-10');
    expect(updated?.amount).toBe(45_000);
    expect(await listTransactions(db, { from: '2026-03-10', to: '2026-03-10' })).toHaveLength(1);
    expect(await walletBalances(db)).toEqual({ [WALLET_TUNAI]: 45_000, [WALLET_SALDO]: 0 });
  });

  it('deletes a transaction and restores the balance', async () => {
    await insertTransactions(db, [
      {
        kind: 'expense',
        amount: 25_000,
        walletId: WALLET_TUNAI,
        occurredAt: NOON,
        localDate: DAY,
        source: 'manual',
      },
    ]);
    const [row] = await listTransactions(db);
    await deleteTransaction(db, row.id);

    expect(await countTransactions(db)).toBe(0);
    expect((await walletBalances(db))[WALLET_TUNAI]).toBe(0);
  });

  it('attributes transactions to a shift and filters by it', async () => {
    const shift = await startShift(db, NOON);
    await insertTransactions(db, [
      {
        kind: 'income',
        amount: 70_000,
        walletId: WALLET_TUNAI,
        occurredAt: NOON + HOUR,
        localDate: DAY,
        source: 'manual',
        shiftId: shift.id,
      },
      {
        kind: 'income',
        amount: 90_000,
        walletId: WALLET_TUNAI,
        occurredAt: NOON,
        localDate: DAY,
        source: 'manual',
      },
    ]);

    expect(await listTransactions(db, { shiftId: shift.id })).toHaveLength(1);
  });
});

describe('shifts', () => {
  it('keeps at most one shift open and allows a new one after stopping', async () => {
    const first = await startShift(db, NOON);
    await expect(startShift(db, NOON + HOUR)).rejects.toBeInstanceOf(ShiftAlreadyOpenError);

    await endShift(db, first.id, NOON + 2 * HOUR);
    expect(await getOpenShift(db)).toBeNull();

    const second = await startShift(db, NOON + 3 * HOUR);
    expect(second.endedAt).toBeNull();
    expect((await getOpenShift(db))?.id).toBe(second.id);
  });
});

describe('settings', () => {
  it('writes values that survive a reload', async () => {
    await setSetting(db, 'target_harian', 200_000);
    await setSetting(db, 'gemini_model', 'gemini-2.5-pro');
    await setSetting(db, 'last_export_at', '2026-03-11T00:00:00.000Z');

    const settings = await loadSettings(db);
    expect(settings.targetHarian).toBe(200_000);
    expect(settings.geminiModel).toBe('gemini-2.5-pro');
    expect(settings.lastExportAt).toBe('2026-03-11T00:00:00.000Z');
    expect((await getRawSettings(db)).target_harian).toBe('200000');
  });
});

describe('snapshot', () => {
  it('restores a backup exactly, balances included', async () => {
    const shift = await startShift(db, NOON);
    await insertTransactions(db, [
      {
        kind: 'income',
        amount: 123_000,
        walletId: WALLET_SALDO,
        occurredAt: NOON,
        localDate: DAY,
        source: 'scan_screenshot',
        note: 'Order Gojek',
        externalRef: 'ORD-9',
        shiftId: shift.id,
      },
      {
        kind: 'expense',
        amount: 20_000,
        walletId: WALLET_TUNAI,
        occurredAt: NOON,
        localDate: DAY,
        source: 'manual',
        note: 'Bensin',
      },
      {
        kind: 'transfer',
        amount: 100_000,
        walletId: WALLET_SALDO,
        walletTo: WALLET_TUNAI,
        occurredAt: NOON,
        localDate: DAY,
        source: 'manual',
      },
    ]);

    const before = await loadSnapshot(db);
    const beforeBalances = await walletBalances(db);

    await replaceAll(db, before);

    const after = await loadSnapshot(db);
    expect(after.transactions).toHaveLength(3);
    expect(after.shifts).toHaveLength(1);
    expect(after.wallets).toHaveLength(2);
    expect(await walletBalances(db)).toEqual(beforeBalances);
    expect(after.transactions.find((tx) => tx.externalRef === 'ORD-9')?.shiftId).toBe(shift.id);
  });
});
