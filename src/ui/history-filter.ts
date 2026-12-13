import { groupByDay, sortNewestFirst, summarize } from '../core/ledger';
import type { Transaction, TxKind } from '../core/types';

/**
 * Pure filtering/grouping for the Riwayat tab. No React, no react-native import, so the
 * behaviour (which transactions are visible, in which order, with which untung) can be
 * asserted in Vitest without a device.
 */

export type HistoryFilterValue = 'all' | TxKind;

export const HISTORY_FILTERS: readonly { value: HistoryFilterValue; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: 'income', label: 'Pemasukan' },
  { value: 'expense', label: 'Pengeluaran' },
  { value: 'transfer', label: 'Cairkan' },
];

export interface HistoryDay {
  /** Local day, `YYYY-MM-DD`. */
  date: string;
  /** Newest transaction first. */
  items: Transaction[];
  income: number;
  expense: number;
  /** Pemasukan minus pengeluaran of `items`; transfers never count. */
  untung: number;
  count: number;
}

export interface HistoryTotals {
  count: number;
  days: number;
  income: number;
  expense: number;
  untung: number;
}

/** Lowercase + trimmed search needle. Empty means "match everything". */
export function normalizeQuery(query: string): string {
  return query.trim().toLowerCase();
}

export function matchesFilter(transaction: Transaction, filter: HistoryFilterValue): boolean {
  return filter === 'all' || transaction.kind === filter;
}

/** Search matches the note only, case-insensitively; a transaction without a note never matches. */
export function matchesQuery(transaction: Transaction, query: string): boolean {
  const needle = normalizeQuery(query);
  if (!needle) return true;
  const note = transaction.note?.toLowerCase() ?? '';
  return note.includes(needle);
}

export function matchesHistory(
  transaction: Transaction,
  filter: HistoryFilterValue,
  query: string,
): boolean {
  return matchesFilter(transaction, filter) && matchesQuery(transaction, query);
}

/**
 * Groups transactions per local day: days newest first, rows newest first inside a day.
 * Each day carries its own pemasukan, pengeluaran, and untung (transfers excluded).
 * Run this once per transaction list, then filter the result — filtering a grouped
 * list keeps the expensive sort out of the keystroke path.
 */
export function groupHistory(transactions: Transaction[]): HistoryDay[] {
  return groupByDay(transactions).map((group) => {
    const items = sortNewestFirst(group.items);
    const { income, expense, untung, count } = summarize(items);
    return { date: group.date, items, income, expense, untung, count };
  });
}

/**
 * Applies a kind filter and a note search to already-grouped days. Days with no
 * surviving row disappear; the remaining day stats describe the visible rows.
 */
export function filterHistory(
  days: HistoryDay[],
  filter: HistoryFilterValue,
  query: string,
): HistoryDay[] {
  const result: HistoryDay[] = [];

  for (const day of days) {
    const items = day.items.filter((transaction) => matchesHistory(transaction, filter, query));
    if (items.length === 0) continue;
    const { income, expense, untung, count } = summarize(items);
    result.push({ date: day.date, items, income, expense, untung, count });
  }

  return result;
}

/** Totals of the visible set, for the header above the list. */
export function historyTotals(days: HistoryDay[]): HistoryTotals {
  let income = 0;
  let expense = 0;
  let count = 0;

  for (const day of days) {
    income += day.income;
    expense += day.expense;
    count += day.count;
  }

  return { count, days: days.length, income, expense, untung: income - expense };
}

/** Per-day untung keyed by date, taken from every transaction of that day. */
export function untungByDay(days: HistoryDay[]): Record<string, number> {
  const result: Record<string, number> = {};
  for (const day of days) result[day.date] = day.untung;
  return result;
}
