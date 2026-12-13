import { describe, expect, it } from 'vitest';

import {
  averagePerWorkingDay,
  balances,
  bestHour,
  dailySeries,
  filterRange,
  groupByDay,
  hourlyUntung,
  summarize,
} from './ledger';
import { localDateOf } from './period';
import type { Transaction, Wallet } from './types';

const TZ = 420;
const DAY = '2026-03-11';
const at = (date: string, hour: number, minute = 0) =>
  Date.UTC(
    Number(date.slice(0, 4)),
    Number(date.slice(5, 7)) - 1,
    Number(date.slice(8, 10)),
    hour,
    minute,
  ) -
  TZ * 60_000;

const wallets: Wallet[] = [
  { id: 'tunai', name: 'Tunai', kind: 'tunai', sort: 1, archived: false, openingBalance: 0 },
  {
    id: 'saldo_aplikasi',
    name: 'Saldo Aplikasi',
    kind: 'saldo',
    sort: 2,
    archived: false,
    openingBalance: 0,
  },
];

let seq = 0;
function tx(partial: Partial<Transaction> & Pick<Transaction, 'kind' | 'amount'>): Transaction {
  seq += 1;
  return {
    id: `t${seq}`,
    walletId: 'tunai',
    walletTo: null,
    categoryId: null,
    occurredAt: at(DAY, 10),
    localDate: DAY,
    note: null,
    source: 'manual',
    externalRef: null,
    shiftId: null,
    createdAt: 1,
    ...partial,
  };
}

describe('summarize', () => {
  it('computes untung as income minus expense', () => {
    const summary = summarize([
      tx({ kind: 'income', amount: 150_000 }),
      tx({ kind: 'income', amount: 25_000 }),
      tx({ kind: 'expense', amount: 20_000 }),
    ]);
    expect(summary).toEqual({
      income: 175_000,
      expense: 20_000,
      untung: 155_000,
      transfer: 0,
      count: 3,
    });
  });

  it('excludes transfers from pemasukan and pengeluaran', () => {
    const summary = summarize([
      tx({ kind: 'income', amount: 100_000, walletId: 'saldo_aplikasi' }),
      tx({ kind: 'transfer', amount: 100_000, walletId: 'saldo_aplikasi', walletTo: 'tunai' }),
    ]);
    expect(summary.income).toBe(100_000);
    expect(summary.expense).toBe(0);
    expect(summary.untung).toBe(100_000);
    expect(summary.transfer).toBe(100_000);
  });
});

describe('balances', () => {
  it('moves money between wallets on cairkan without creating untung', () => {
    const transactions = [
      tx({ kind: 'income', amount: 200_000, walletId: 'saldo_aplikasi' }),
      tx({ kind: 'expense', amount: 30_000, walletId: 'saldo_aplikasi' }),
      tx({ kind: 'transfer', amount: 150_000, walletId: 'saldo_aplikasi', walletTo: 'tunai' }),
      tx({ kind: 'expense', amount: 20_000, walletId: 'tunai' }),
    ];

    expect(balances(transactions, wallets)).toEqual({
      tunai: 130_000,
      saldo_aplikasi: 20_000,
    });
    expect(summarize(transactions).untung).toBe(150_000);
  });

  it('includes opening balances and allows a negative cash wallet', () => {
    const withOpening = wallets.map((w) =>
      w.id === 'tunai' ? { ...w, openingBalance: 50_000 } : w,
    );
    const transactions = [tx({ kind: 'expense', amount: 80_000, walletId: 'tunai' })];
    expect(balances(transactions, withOpening).tunai).toBe(-30_000);
  });
});

describe('filterRange and dailySeries', () => {
  const transactions = [
    tx({ kind: 'income', amount: 100_000, localDate: '2026-03-09', occurredAt: at('2026-03-09', 9) }),
    tx({ kind: 'income', amount: 50_000, localDate: '2026-03-11', occurredAt: at('2026-03-11', 9) }),
    tx({ kind: 'expense', amount: 10_000, localDate: '2026-03-11', occurredAt: at('2026-03-11', 9) }),
  ];

  it('is inclusive on both ends', () => {
    expect(filterRange(transactions, '2026-03-09', '2026-03-11')).toHaveLength(3);
    expect(filterRange(transactions, '2026-03-10', '2026-03-10')).toHaveLength(0);
  });

  it('returns one entry per day, oldest first, including empty days', () => {
    const series = dailySeries(transactions, '2026-03-11', 3);
    expect(series.map((day) => day.date)).toEqual(['2026-03-09', '2026-03-10', '2026-03-11']);
    expect(series[0].untung).toBe(100_000);
    expect(series[1].untung).toBe(0);
    expect(series[2].untung).toBe(40_000);
  });

  it('works across a month boundary', () => {
    const series = dailySeries([], '2026-03-02', 3);
    expect(series.map((day) => day.date)).toEqual(['2026-02-28', '2026-03-01', '2026-03-02']);
  });
});

describe('hourlyUntung', () => {
  it('buckets in local time and ignores transfers', () => {
    const transactions = [
      tx({ kind: 'income', amount: 40_000, occurredAt: at(DAY, 7), localDate: DAY }),
      tx({ kind: 'income', amount: 60_000, occurredAt: at(DAY, 7, 30), localDate: DAY }),
      tx({ kind: 'income', amount: 30_000, occurredAt: at(DAY, 17), localDate: DAY }),
      tx({
        kind: 'transfer',
        amount: 99_000,
        occurredAt: at(DAY, 7),
        localDate: DAY,
        walletId: 'saldo_aplikasi',
        walletTo: 'tunai',
      }),
    ];

    const buckets = hourlyUntung(transactions, TZ);
    expect(buckets).toHaveLength(24);
    expect(buckets[7]).toMatchObject({ income: 100_000, untung: 100_000, count: 2 });
    expect(buckets[17]).toMatchObject({ income: 30_000, count: 1 });
    expect(buckets.reduce((total, b) => total + b.count, 0)).toBe(3);
    expect(bestHour(buckets)?.hour).toBe(7);
  });

  it('returns null for the best hour when there is no income', () => {
    expect(bestHour(hourlyUntung([], TZ))).toBeNull();
  });
});

describe('averagePerWorkingDay', () => {
  it('divides by days that actually earned, not calendar days', () => {
    const transactions = [
      tx({ kind: 'income', amount: 200_000, localDate: DAY }),
      tx({ kind: 'expense', amount: 50_000, localDate: DAY }),
      tx({ kind: 'income', amount: 100_000, localDate: '2026-03-12' }),
    ];
    expect(averagePerWorkingDay(transactions, '2026-03-09', '2026-03-15')).toEqual({
      average: 125_000,
      workingDays: 2,
    });
  });

  it('is zero when nothing was earned', () => {
    expect(averagePerWorkingDay([], '2026-03-09', '2026-03-15')).toEqual({
      average: 0,
      workingDays: 0,
    });
  });
});

describe('groupByDay', () => {
  it('groups newest day first', () => {
    const groups = groupByDay([
      tx({ kind: 'income', amount: 1, localDate: '2026-03-10', occurredAt: at('2026-03-10', 9) }),
      tx({ kind: 'income', amount: 2, localDate: '2026-03-11', occurredAt: at('2026-03-11', 9) }),
    ]);
    expect(groups.map((group) => group.date)).toEqual(['2026-03-11', '2026-03-10']);
  });
});

describe('round trip with period', () => {
  it('buckets a 23:50 transaction into its own local day', () => {
    const instant = at(DAY, 23, 50);
    expect(localDateOf(instant, TZ)).toBe(DAY);
    expect(hourlyUntung([tx({ kind: 'income', amount: 1, occurredAt: instant })], TZ)[23].count).toBe(1);
  });
});
