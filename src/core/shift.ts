import { summarize } from './ledger';
import type { Shift, Transaction } from './types';

export const MIN_SHIFT_MS = 10 * 60_000;

export interface ShiftSummary {
  id: string;
  running: boolean;
  durationMs: number;
  income: number;
  expense: number;
  untung: number;
  perHour: number | null;
  count: number;
}

export function shiftDurationMs(shift: Shift, now: number): number {
  const end = shift.endedAt ?? now;
  return Math.max(0, end - shift.startedAt);
}

export function shiftTransactions(shift: Shift, transactions: Transaction[]): Transaction[] {
  return transactions.filter((tx) => tx.shiftId === shift.id);
}

/** Rp/jam, or null while a shift is too short for the number to mean anything. */
export function perHour(untung: number, durationMs: number): number | null {
  if (durationMs < MIN_SHIFT_MS) return null;
  return Math.round(untung / (durationMs / 3_600_000));
}

export function summarizeShift(
  shift: Shift,
  transactions: Transaction[],
  now: number,
): ShiftSummary {
  const own = shiftTransactions(shift, transactions);
  const summary = summarize(own);
  const durationMs = shiftDurationMs(shift, now);
  return {
    id: shift.id,
    running: shift.endedAt === null,
    durationMs,
    income: summary.income,
    expense: summary.expense,
    untung: summary.untung,
    perHour: perHour(summary.untung, durationMs),
    count: own.filter((tx) => tx.kind !== 'transfer').length,
  };
}
