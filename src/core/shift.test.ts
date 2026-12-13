import { describe, expect, it } from 'vitest';

import { perHour, shiftDurationMs, summarizeShift } from './shift';
import type { Shift, Transaction } from './types';

const start = Date.UTC(2026, 2, 11, 1, 0); // 08:00 Jakarta
const shift: Shift = { id: 's1', startedAt: start, endedAt: null, note: null };

function tx(partial: Partial<Transaction> & Pick<Transaction, 'kind' | 'amount'>): Transaction {
  return {
    id: Math.random().toString(36),
    walletId: 'tunai',
    walletTo: null,
    categoryId: null,
    occurredAt: start + 3_600_000,
    localDate: '2026-03-11',
    note: null,
    source: 'manual',
    externalRef: null,
    shiftId: 's1',
    createdAt: 1,
    ...partial,
  };
}

describe('shiftDurationMs', () => {
  it('runs against the clock while open', () => {
    expect(shiftDurationMs(shift, start + 2 * 3_600_000)).toBe(2 * 3_600_000);
  });

  it('freezes once closed', () => {
    const closed = { ...shift, endedAt: start + 90 * 60_000 };
    expect(shiftDurationMs(closed, start + 10 * 3_600_000)).toBe(90 * 60_000);
  });

  it('never goes negative', () => {
    expect(shiftDurationMs(shift, start - 1000)).toBe(0);
  });
});

describe('perHour', () => {
  it('is null under ten minutes so we never show a wild number', () => {
    expect(perHour(50_000, 9 * 60_000)).toBeNull();
    expect(perHour(50_000, 0)).toBeNull();
  });

  it('rounds to whole rupiah per hour', () => {
    expect(perHour(100_000, 2 * 3_600_000)).toBe(50_000);
    expect(perHour(150_000, 1.5 * 3_600_000)).toBe(100_000);
  });
});

describe('summarizeShift', () => {
  it('only counts transactions attributed to the shift', () => {
    const summary = summarizeShift(
      shift,
      [
        tx({ kind: 'income', amount: 100_000 }),
        tx({ kind: 'expense', amount: 25_000 }),
        tx({ kind: 'income', amount: 500_000, shiftId: null }),
        tx({ kind: 'transfer', amount: 70_000, walletTo: 'tunai' }),
      ],
      start + 2 * 3_600_000,
    );

    expect(summary.income).toBe(100_000);
    expect(summary.expense).toBe(25_000);
    expect(summary.untung).toBe(75_000);
    expect(summary.perHour).toBe(37_500);
    expect(summary.count).toBe(2);
    expect(summary.running).toBe(true);
  });
});
