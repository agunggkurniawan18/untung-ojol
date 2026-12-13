import { describe, expect, it, vi } from 'vitest';

import { hourRangeLabel } from './stats-ui';

// The helper under test is pure; these mocks only keep the surrounding RN imports out of Node.
vi.mock('react-native', () => ({
  StyleSheet: { create: (styles: unknown) => styles },
  View: () => null,
  Platform: { select: (options: Record<string, unknown>) => options.default ?? options.android },
}));
vi.mock('./primitives', () => ({
  AppText: () => null,
  Card: () => null,
  Money: () => null,
  ProgressBar: () => null,
}));

describe('hourRangeLabel', () => {
  it('names the hour range a bucket covers', () => {
    expect(hourRangeLabel(7)).toBe('07:00–08:00');
    expect(hourRangeLabel(17)).toBe('17:00–18:00');
  });

  it('wraps at midnight', () => {
    expect(hourRangeLabel(0)).toBe('00:00–01:00');
    expect(hourRangeLabel(23)).toBe('23:00–00:00');
  });
});
