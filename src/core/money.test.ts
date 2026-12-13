import { describe, expect, it } from 'vitest';

import { formatRupiah, formatRupiahShort, parseRupiahText, sumRupiah } from './money';

describe('formatRupiah', () => {
  it('groups thousands with dots and keeps integer rupiah', () => {
    expect(formatRupiah(1250000)).toBe('Rp 1.250.000');
    expect(formatRupiah(0)).toBe('Rp 0');
    expect(formatRupiah(999)).toBe('Rp 999');
    expect(formatRupiah(12500.4)).toBe('Rp 12.500');
  });

  it('puts the sign in front of the currency marker', () => {
    expect(formatRupiah(-5000)).toBe('-Rp 5.000');
  });

  it('falls back to zero for non-finite input', () => {
    expect(formatRupiah(Number.NaN)).toBe('Rp 0');
  });
});

describe('formatRupiahShort', () => {
  it('shortens large amounts for tight spaces', () => {
    expect(formatRupiahShort(1250000)).toBe('Rp 1,3 jt');
    expect(formatRupiahShort(125000)).toBe('Rp 125 rb');
    expect(formatRupiahShort(15000000)).toBe('Rp 15 jt');
    expect(formatRupiahShort(1200000000)).toBe('Rp 1,2 M');
    expect(formatRupiahShort(9000)).toBe('Rp 9.000');
  });

  it('keeps the sign', () => {
    expect(formatRupiahShort(-1250000)).toBe('-Rp 1,3 jt');
  });
});

describe('parseRupiahText', () => {
  it('reads plain and grouped numbers', () => {
    expect(parseRupiahText('12500')).toBe(12500);
    expect(parseRupiahText('12.500')).toBe(12500);
    expect(parseRupiahText('Rp 1.250.000')).toBe(1250000);
    expect(parseRupiahText('Rp12.500')).toBe(12500);
    expect(parseRupiahText('1.250.000,00')).toBe(1250000);
  });

  it('expands ribuan and jutaan shorthands', () => {
    expect(parseRupiahText('150rb')).toBe(150000);
    expect(parseRupiahText('12,5rb')).toBe(12500);
    expect(parseRupiahText('12.5 rb')).toBe(12500);
    expect(parseRupiahText('1,2jt')).toBe(1200000);
    expect(parseRupiahText('1.2jt')).toBe(1200000);
    expect(parseRupiahText('2 juta')).toBe(2000000);
  });

  it('keeps a negative sign, which callers use to mean an expense', () => {
    expect(parseRupiahText('-Rp12.500')).toBe(-12500);
    expect(parseRupiahText('- 12.500')).toBe(-12500);
  });

  it('accepts numbers directly', () => {
    expect(parseRupiahText(12500.6)).toBe(12501);
  });

  it('returns null when there is nothing to read', () => {
    expect(parseRupiahText('')).toBeNull();
    expect(parseRupiahText('gratis')).toBeNull();
    expect(parseRupiahText(null)).toBeNull();
  });
});

describe('sumRupiah', () => {
  it('sums integers only', () => {
    expect(sumRupiah([12500.4, 500.6])).toBe(13001);
    expect(sumRupiah([])).toBe(0);
  });
});
