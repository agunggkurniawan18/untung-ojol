import { describe, expect, it } from 'vitest';

import {
  addDays,
  eachDay,
  formatDayLabel,
  formatDuration,
  isValidLocalDate,
  localDateOf,
  monthRangeOf,
  timeInZone,
  weekRangeOf,
  weekdayIndex,
} from './period';

const JAKARTA = 420;

describe('localDateOf', () => {
  it('uses the zone offset, not UTC', () => {
    // 2026-03-10T17:30Z is already 2026-03-11 00:30 in Jakarta.
    const instant = Date.UTC(2026, 2, 10, 17, 30);
    expect(localDateOf(instant, JAKARTA)).toBe('2026-03-11');
    expect(localDateOf(instant, 0)).toBe('2026-03-10');
  });

  it('keeps a late-night transaction on its own day', () => {
    const instant = Date.UTC(2026, 2, 10, 16, 50); // 23:50 Jakarta
    expect(localDateOf(instant, JAKARTA)).toBe('2026-03-10');
    expect(timeInZone(instant, JAKARTA)).toEqual({ hour: 23, minute: 50 });
  });
});

describe('addDays', () => {
  it('crosses month and year boundaries', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
  });
});

describe('weekRangeOf', () => {
  it('starts the week on Monday', () => {
    // 2026-03-11 is a Wednesday.
    expect(weekRangeOf('2026-03-11')).toEqual({ from: '2026-03-09', to: '2026-03-15' });
    expect(weekRangeOf('2026-03-09')).toEqual({ from: '2026-03-09', to: '2026-03-15' });
  });

  it('treats Sunday as the end of the week', () => {
    expect(weekRangeOf('2026-03-15')).toEqual({ from: '2026-03-09', to: '2026-03-15' });
  });
});

describe('monthRangeOf', () => {
  it('covers the whole calendar month', () => {
    expect(monthRangeOf('2026-02-14')).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(monthRangeOf('2024-02-14')).toEqual({ from: '2024-02-01', to: '2024-02-29' });
    expect(monthRangeOf('2026-12-31')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
  });
});

describe('eachDay', () => {
  it('includes both ends', () => {
    expect(eachDay('2026-03-09', '2026-03-11')).toEqual(['2026-03-09', '2026-03-10', '2026-03-11']);
  });
});

describe('formatDayLabel', () => {
  it('names the recent days instead of printing dates', () => {
    expect(formatDayLabel('2026-03-11', '2026-03-11')).toBe('Hari ini');
    expect(formatDayLabel('2026-03-10', '2026-03-11')).toBe('Kemarin');
    expect(formatDayLabel('2026-03-09', '2026-03-11')).toBe('Sen, 9 Mar');
  });
});

describe('formatDuration', () => {
  it('prints hours and minutes', () => {
    expect(formatDuration(0)).toBe('0 mnt');
    expect(formatDuration(45 * 60_000)).toBe('45 mnt');
    expect(formatDuration(7 * 3_600_000 + 5 * 60_000)).toBe('7 jam 05 mnt');
  });
});

describe('isValidLocalDate', () => {
  it('rejects impossible dates', () => {
    expect(isValidLocalDate('2026-03-11')).toBe(true);
    expect(isValidLocalDate('2026-02-30')).toBe(false);
    expect(isValidLocalDate('11-03-2026')).toBe(false);
  });

  it('agrees with weekdayIndex', () => {
    expect(weekdayIndex('2026-03-11')).toBe(3);
  });
});
