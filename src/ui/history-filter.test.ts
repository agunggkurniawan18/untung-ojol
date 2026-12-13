import { describe, expect, it } from 'vitest';

import {
  HISTORY_FILTERS,
  filterHistory,
  groupHistory,
  historyTotals,
  matchesQuery,
  normalizeQuery,
  untungByDay,
} from './history-filter';
import type { Transaction } from '../core/types';

const TZ = 420;
const DAY_A = '2026-03-09';
const DAY_B = '2026-03-10';
const DAY_C = '2026-03-11';

/** Instant for a local hour in the given day, in the device zone (UTC+7). */
const at = (date: string, hour: number, minute = 0) =>
  Date.UTC(
    Number(date.slice(0, 4)),
    Number(date.slice(5, 7)) - 1,
    Number(date.slice(8, 10)),
    hour,
    minute,
  ) -
  TZ * 60_000;

let seq = 0;

function tx(
  partial: Partial<Transaction> & Pick<Transaction, 'kind' | 'amount' | 'localDate'>,
): Transaction {
  seq += 1;
  return {
    id: `tx-${seq}`,
    walletId: 'tunai',
    walletTo: null,
    categoryId: null,
    occurredAt: at(partial.localDate, 9),
    note: null,
    source: 'manual',
    externalRef: null,
    shiftId: null,
    createdAt: 1,
    ...partial,
  };
}

const income = (date: string, amount: number, note: string | null = null, hour = 9) =>
  tx({ kind: 'income', amount, localDate: date, note, occurredAt: at(date, hour) });

const expense = (date: string, amount: number, note: string | null = null, hour = 9) =>
  tx({ kind: 'expense', amount, localDate: date, note, occurredAt: at(date, hour) });

const cairkan = (date: string, amount: number, note: string | null = null, hour = 9) =>
  tx({
    kind: 'transfer',
    amount,
    localDate: date,
    note,
    occurredAt: at(date, hour),
    walletId: 'saldo_aplikasi',
    walletTo: 'tunai',
  });

describe('HISTORY_FILTERS', () => {
  it('offers Semua, Pemasukan, Pengeluaran, Cairkan', () => {
    expect(HISTORY_FILTERS.map((entry) => entry.label)).toEqual([
      'Semua',
      'Pemasukan',
      'Pengeluaran',
      'Cairkan',
    ]);
    expect(HISTORY_FILTERS.map((entry) => entry.value)).toEqual([
      'all',
      'income',
      'expense',
      'transfer',
    ]);
  });
});

describe('groupHistory', () => {
  it('groups by day, newest day first and newest transaction first inside a day', () => {
    const morning = income(DAY_B, 20_000, 'order pagi', 8);
    const evening = income(DAY_B, 30_000, 'order malam', 20);
    const older = expense(DAY_A, 15_000, 'bensin');

    const days = groupHistory([morning, older, evening]);

    expect(days.map((day) => day.date)).toEqual([DAY_B, DAY_A]);
    expect(days[0].items.map((item) => item.id)).toEqual([evening.id, morning.id]);
    expect(days[1].items.map((item) => item.id)).toEqual([older.id]);
  });

  it('computes per-day pemasukan, pengeluaran, and untung, ignoring transfers', () => {
    const days = groupHistory([
      income(DAY_A, 120_000),
      expense(DAY_A, 25_000),
      cairkan(DAY_A, 100_000),
      income(DAY_B, 80_000),
    ]);

    const [dayB, dayA] = days;
    expect(dayB).toMatchObject({ income: 80_000, expense: 0, untung: 80_000, count: 1 });
    expect(dayA).toMatchObject({ income: 120_000, expense: 25_000, untung: 95_000, count: 3 });
  });

  it('keeps a day at zero untung when it only holds a transfer', () => {
    const [day] = groupHistory([cairkan(DAY_C, 200_000)]);

    expect(day.untung).toBe(0);
    expect(day.count).toBe(1);
  });

  it('does not reorder the caller array', () => {
    const older = income(DAY_A, 1_000, null, 7);
    const newer = income(DAY_B, 2_000, null, 7);
    const input = [older, newer];

    groupHistory(input);

    expect(input).toEqual([older, newer]);
  });

  it('groups several transactions on the same day without splitting them', () => {
    const days = groupHistory([
      income(DAY_C, 5_000, 'a', 7),
      expense(DAY_C, 2_000, 'b', 12),
      income(DAY_C, 3_000, 'c', 18),
    ]);

    expect(days).toHaveLength(1);
    expect(days[0].items).toHaveLength(3);
    expect(days[0].untung).toBe(6_000);
  });
});

describe('normalizeQuery / matchesQuery', () => {
  it('trims and lowercases the needle', () => {
    expect(normalizeQuery('  Bensin  ')).toBe('bensin');
  });

  it('matches the note case-insensitively, anywhere in the text', () => {
    const item = income(DAY_A, 10_000, 'Bensin Shell Pondok Indah');
    expect(matchesQuery(item, 'shell')).toBe(true);
    expect(matchesQuery(item, 'BENSIN')).toBe(true);
    expect(matchesQuery(item, '  pondok  ')).toBe(true);
    expect(matchesQuery(item, 'pertamax')).toBe(false);
  });

  it('matches everything on an empty query and nothing when the note is empty', () => {
    expect(matchesQuery(expense(DAY_A, 1_000, null), '   ')).toBe(true);
    expect(matchesQuery(expense(DAY_A, 1_000, null), 'bensin')).toBe(false);
    expect(matchesQuery(expense(DAY_A, 1_000, '   '), 'bensin')).toBe(false);
  });
});

describe('filterHistory', () => {
  const days = groupHistory([
    income(DAY_C, 50_000, 'Order Gojek'),
    income(DAY_C, 20_000, 'Tip'),
    expense(DAY_C, 15_000, 'Bensin'),
    cairkan(DAY_C, 100_000, 'Cairkan Gojek'),
    income(DAY_B, 40_000, 'Order Grab'),
    expense(DAY_B, 10_000, 'Parkir'),
  ]);

  it('filters by kind and keeps day order', () => {
    expect(filterHistory(days, 'income', '').map((day) => day.date)).toEqual([DAY_C, DAY_B]);
    expect(filterHistory(days, 'income', '')[0].items).toHaveLength(2);
    expect(filterHistory(days, 'expense', '')[0].items).toHaveLength(1);
    expect(filterHistory(days, 'transfer', '')).toHaveLength(1);
    expect(filterHistory(days, 'transfer', '')[0].items[0].kind).toBe('transfer');
  });

  it('drops a day when nothing in it matches', () => {
    const onlyB = filterHistory(days, 'expense', 'parkir');
    expect(onlyB).toHaveLength(1);
    expect(onlyB[0].date).toBe(DAY_B);
  });

  it('combines kind filter and note search', () => {
    const result = filterHistory(days, 'income', 'gojek');

    expect(result).toHaveLength(1);
    expect(result[0].date).toBe(DAY_C);
    expect(result[0].items.map((item) => item.note)).toEqual(['Order Gojek']);
  });

  it('recomputes day stats from the visible rows only', () => {
    const incomeOnly = filterHistory(days, 'income', '');
    const dayC = incomeOnly[0];

    expect(dayC).toMatchObject({ income: 70_000, expense: 0, untung: 70_000, count: 2 });
  });

  it('returns nothing when the search matches no note', () => {
    expect(filterHistory(days, 'all', 'servis')).toEqual([]);
  });

  it('keeps every row for Semua with an empty query', () => {
    const all = filterHistory(days, 'all', '');
    expect(all.flatMap((day) => day.items)).toHaveLength(6);
  });
});

describe('historyTotals', () => {
  it('counts rows, days, and the untung of the visible set', () => {
    const days = filterHistory(
      groupHistory([
        income(DAY_C, 50_000, 'Order Gojek'),
        expense(DAY_C, 15_000, 'Bensin'),
        cairkan(DAY_C, 100_000),
        expense(DAY_B, 10_000, 'Parkir'),
      ]),
      'all',
      '',
    );

    expect(historyTotals(days)).toEqual({
      count: 4,
      days: 2,
      income: 50_000,
      expense: 25_000,
      untung: 25_000,
    });
  });

  it('reports zeroes for an empty result', () => {
    expect(historyTotals([])).toEqual({ count: 0, days: 0, income: 0, expense: 0, untung: 0 });
  });
});

describe('untungByDay', () => {
  it('maps every day to its untung, including days hidden by a filter', () => {
    const days = groupHistory([
      income(DAY_C, 60_000),
      expense(DAY_C, 10_000),
      expense(DAY_B, 5_000),
    ]);

    expect(untungByDay(days)).toEqual({ [DAY_C]: 50_000, [DAY_B]: -5_000 });
  });
});
