import { describe, expect, it } from 'vitest';

import type { Category } from '../types';
import {
  epochFromLocal,
  guessCategory,
  normalizeScanRows,
  parseDateHint,
  parseTimeHint,
} from './normalize';

const TZ = 420;
const TODAY = '2026-03-11';

const categories: Category[] = [
  { id: 'in-gojek', name: 'Order Gojek', direction: 'in', icon: '🛵', system: true, sort: 1 },
  { id: 'in-grab', name: 'Order Grab', direction: 'in', icon: '🟢', system: true, sort: 2 },
  { id: 'in-tip', name: 'Tip & Bonus', direction: 'in', icon: '✨', system: true, sort: 3 },
  { id: 'in-other', name: 'Lain-lain', direction: 'in', icon: '•', system: true, sort: 9 },
  { id: 'out-fuel', name: 'Bensin', direction: 'out', icon: '⛽', system: true, sort: 1 },
  { id: 'out-servis', name: 'Servis & Oli', direction: 'out', icon: '🔧', system: true, sort: 2 },
  { id: 'out-quota', name: 'Kuota & Data', direction: 'out', icon: '📶', system: true, sort: 3 },
  { id: 'out-parkir', name: 'Parkir', direction: 'out', icon: '🅿️', system: true, sort: 4 },
  {
    id: 'out-makan',
    name: 'Makan & Minum',
    direction: 'out',
    icon: '🍚',
    system: true,
    sort: 5,
  },
  { id: 'out-other', name: 'Lain-lain', direction: 'out', icon: '•', system: true, sort: 9 },
];

const ctx = { today: TODAY, tzOffsetMinutes: TZ, categories };

describe('parseDateHint', () => {
  it('reads the shapes found in ojol screenshots and receipts', () => {
    expect(parseDateHint('2026-03-09', TODAY)).toBe('2026-03-09');
    expect(parseDateHint('09/03/2026', TODAY)).toBe('2026-03-09');
    expect(parseDateHint('09-03-26', TODAY)).toBe('2026-03-09');
    expect(parseDateHint('09/03', TODAY)).toBe('2026-03-09');
    expect(parseDateHint('20260309', TODAY)).toBe('2026-03-09');
    expect(parseDateHint('Hari ini', TODAY)).toBe(TODAY);
    expect(parseDateHint('kemarin', TODAY)).toBe('2026-03-10');
  });

  it('returns null instead of inventing a date', () => {
    expect(parseDateHint('', TODAY)).toBeNull();
    expect(parseDateHint('32/13/2026', TODAY)).toBeNull();
    expect(parseDateHint(null, TODAY)).toBeNull();
  });
});

describe('parseTimeHint', () => {
  it('reads 24h and 12h clocks', () => {
    expect(parseTimeHint('07:05')).toEqual({ hour: 7, minute: 5 });
    expect(parseTimeHint('17.30')).toEqual({ hour: 17, minute: 30 });
    expect(parseTimeHint('7:05 PM')).toEqual({ hour: 19, minute: 5 });
    expect(parseTimeHint('12:15 am')).toEqual({ hour: 0, minute: 15 });
  });

  it('returns null for garbage', () => {
    expect(parseTimeHint('25:00')).toBeNull();
    expect(parseTimeHint('pagi')).toBeNull();
  });
});

describe('epochFromLocal', () => {
  it('anchors the local wall clock to the zone', () => {
    expect(epochFromLocal('2026-03-11', 8, 0, TZ)).toBe(Date.UTC(2026, 2, 11, 1, 0));
  });
});

describe('guessCategory', () => {
  it('picks the expense category that matches the title', () => {
    expect(guessCategory('Pertalite SPBU 34-123', 'expense', categories)?.id).toBe('out-fuel');
    expect(guessCategory('Ganti oli + servis', 'expense', categories)?.id).toBe('out-servis');
    expect(guessCategory('Paket data Telkomsel', 'expense', categories)?.id).toBe('out-quota');
  });

  it('respects direction so a fuel word never lands on an income category', () => {
    expect(guessCategory('Order Gojek', 'income', categories)?.id).toBe('in-gojek');
    expect(guessCategory('Bonus insentif', 'income', categories)?.id).toBe('in-tip');
    expect(guessCategory('Parkir mall', 'income', categories)?.id).toBe('in-other');
  });

  it('falls back to Lain-lain in the right direction', () => {
    expect(guessCategory('Sesuatu yang aneh', 'expense', categories)?.id).toBe('out-other');
  });
});

describe('normalizeScanRows', () => {
  it('normalises amounts, direction, date and time', () => {
    const [draft] = normalizeScanRows(
      [{ date: '2026-03-10', time: '17:30', amount: 'Rp 12.500', direction: 'income', title: 'GoRide' }],
      ctx,
    );

    expect(draft.amount).toBe(12_500);
    expect(draft.kind).toBe('income');
    expect(draft.localDate).toBe('2026-03-10');
    expect(draft.occurredAt).toBe(epochFromLocal('2026-03-10', 17, 30, TZ));
    expect(draft.categoryId).toBe('in-gojek');
    expect(draft.selected).toBe(true);
    expect(draft.errors).toEqual([]);
  });

  it('treats a negative amount as an expense', () => {
    const [draft] = normalizeScanRows(
      [{ amount: '-Rp12.500', title: 'Potongan biaya layanan' }],
      ctx,
    );
    expect(draft.kind).toBe('expense');
    expect(draft.amount).toBe(12_500);
  });

  it('keeps an unreadable row but unselects it with a reason', () => {
    const [draft] = normalizeScanRows([{ amount: null, title: 'Alien' }], ctx);
    expect(draft.amount).toBe(0);
    expect(draft.selected).toBe(false);
    expect(draft.errors[0]).toMatch(/Nominal/);
  });

  it('defaults to today and noon when date or time are missing', () => {
    const [draft] = normalizeScanRows([{ amount: 20_000, direction: 'in', title: 'GoFood' }], ctx);
    expect(draft.localDate).toBe(TODAY);
    expect(draft.occurredAt).toBe(epochFromLocal(TODAY, 12, 0, TZ));
    expect(draft.warnings.join(' ')).toMatch(/Tanggal/);
    expect(draft.warnings.join(' ')).toMatch(/Jam/);
  });

  it('warns instead of guessing silently when the direction is missing', () => {
    const [income] = normalizeScanRows([{ amount: 50_000, title: 'Sesuatu' }], ctx);
    expect(income.kind).toBe('income');
    expect(income.warnings.join(' ')).toMatch(/Arah/);

    const [expense] = normalizeScanRows([{ amount: 50_000, title: 'Beli bensin' }], ctx);
    expect(expense.kind).toBe('expense');
  });

  it('carries the order id as external ref and keeps confidence in range', () => {
    const [draft] = normalizeScanRows(
      [{ amount: 10_000, direction: 'in', title: 'Gojek', order_id: '  ORD-9 ', confidence: 4 }],
      ctx,
    );
    expect(draft.externalRef).toBe('ORD-9');
    expect(draft.confidence).toBe(1);
  });
});
