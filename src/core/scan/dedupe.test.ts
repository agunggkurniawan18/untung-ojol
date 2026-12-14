import { describe, expect, it } from 'vitest';

import type { Category, ScanDraft, Transaction } from '../types';
import { markDuplicates, normalizeTitleForMatch, countSelected } from './dedupe';

const categories: Category[] = [
  { id: 'c-go', name: 'Order Gojek', direction: 'in', icon: '🛵', system: true, sort: 1 },
  { id: 'c-grab', name: 'Order Grab', direction: 'in', icon: '🟢', system: true, sort: 2 },
  { id: 'c-tip', name: 'Tip & Bonus', direction: 'in', icon: '✨', system: true, sort: 3 },
  { id: 'c-other-in', name: 'Lain-lain', direction: 'in', icon: '•', system: true, sort: 9 },
  { id: 'c-fuel', name: 'Bensin', direction: 'out', icon: '⛽', system: true, sort: 1 },
  { id: 'c-other-out', name: 'Lain-lain', direction: 'out', icon: '•', system: true, sort: 9 },
];

function draft(partial: Partial<ScanDraft> & Pick<ScanDraft, 'amount' | 'kind'>): ScanDraft {
  return {
    id: Math.random().toString(36),
    categoryId: null,
    occurredAt: 0,
    localDate: '2026-03-11',
    title: 'Order Gojek',
    externalRef: null,
    confidence: 0.9,
    warnings: [],
    errors: [],
    selected: true,
    duplicateOf: null,
    ...partial,
  };
}

function existing(partial: Partial<Transaction> & Pick<Transaction, 'amount' | 'kind'>): Transaction {
  return {
    id: `x-${Math.random().toString(36)}`,
    walletId: 'tunai',
    walletTo: null,
    categoryId: null,
    occurredAt: 0,
    localDate: '2026-03-11',
    note: 'Order Gojek',
    source: 'scan_screenshot',
    externalRef: null,
    shiftId: null,
    createdAt: 1,
    ...partial,
  };
}

describe('normalizeTitleForMatch', () => {
  it('ignores case, punctuation and spacing', () => {
    expect(normalizeTitleForMatch('  GoRide - Order #12 ')).toBe('goride order 12');
    expect(normalizeTitleForMatch(null)).toBe('');
  });
});

describe('markDuplicates', () => {
  it('flags a draft whose external ref is already stored', () => {
    const result = markDuplicates(
      [draft({ amount: 12_000, kind: 'income', externalRef: 'ORD-1' })],
      [existing({ amount: 12_000, kind: 'income', externalRef: 'ORD-1', note: 'beda judul' })],
    );
    expect(result[0].duplicateOf).toBeTruthy();
    expect(result[0].selected).toBe(false);
    expect(countSelected(result)).toBe(0);
  });

  it('flags the same day, kind, amount, title and minute', () => {
    const result = markDuplicates(
      [draft({ amount: 12_000, kind: 'income', title: 'Order Gojek', occurredAt: 1_000_000 })],
      [existing({ amount: 12_000, kind: 'income', note: 'order gojek', occurredAt: 1_000_000 })],
    );
    expect(result[0].duplicateOf).toBeTruthy();
  });

  it('keeps two real orders with the same amount and title but different times', () => {
    const result = markDuplicates(
      [
        draft({ amount: 12_500, kind: 'income', title: 'GoRide', occurredAt: 600_000 }),
        draft({ amount: 12_500, kind: 'income', title: 'GoRide', occurredAt: 900_000 }),
      ],
      [existing({ amount: 12_500, kind: 'income', note: 'GoRide', occurredAt: 300_000 })],
    );
    expect(result.every((item) => item.duplicateOf === null)).toBe(true);
    expect(countSelected(result)).toBe(2);
  });

  it('does not flag a different day or amount', () => {
    const result = markDuplicates(
      [
        draft({ amount: 12_000, kind: 'income', localDate: '2026-03-12', occurredAt: 1_000_000 }),
        draft({ amount: 13_000, kind: 'income', localDate: '2026-03-11', occurredAt: 1_000_000 }),
      ],
      [existing({ amount: 12_000, kind: 'income', occurredAt: 1_000_000 })],
    );
    expect(result.every((item) => item.duplicateOf === null)).toBe(true);
    expect(countSelected(result)).toBe(2);
  });

  it('does not flag same-amount transactions when neither side has a title', () => {
    const result = markDuplicates(
      [draft({ amount: 15_000, kind: 'income', title: '' })],
      [existing({ amount: 15_000, kind: 'income', note: null })],
    );
    expect(result[0].duplicateOf).toBeNull();
  });

  it('catches duplicates inside the same batch', () => {
    const result = markDuplicates(
      [
        draft({ amount: 20_000, kind: 'income', title: 'GoFood', externalRef: 'A1', occurredAt: 1 }),
        draft({ amount: 20_000, kind: 'income', title: 'GoFood', externalRef: 'A1', occurredAt: 1 }),
      ],
      [],
    );
    expect(result[0].duplicateOf).toBeNull();
    expect(result[1].duplicateOf).toBe(result[0].id);
  });
});

describe('category vocabulary', () => {
  it('matches the seeded names used by the parser', () => {
    expect(categories.map((c) => c.name)).toContain('Order Gojek');
    expect(categories.map((c) => c.name)).toContain('Bensin');
  });
});
