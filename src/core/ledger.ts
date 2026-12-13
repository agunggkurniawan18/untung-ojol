import { addDays, eachDay, timeInZone } from './period';
import type { DaySummary, HourBucket, Summary, Transaction, Wallet } from './types';

const EMPTY: Summary = { income: 0, expense: 0, untung: 0, transfer: 0, count: 0 };

export function filterRange(transactions: Transaction[], from: string, to: string): Transaction[] {
  return transactions.filter((tx) => tx.localDate >= from && tx.localDate <= to);
}

export function summarize(transactions: Transaction[]): Summary {
  let income = 0;
  let expense = 0;
  let transfer = 0;

  for (const tx of transactions) {
    if (tx.kind === 'income') income += tx.amount;
    else if (tx.kind === 'expense') expense += tx.amount;
    else transfer += tx.amount;
  }

  return { income, expense, untung: income - expense, transfer, count: transactions.length };
}

export function emptySummary(): Summary {
  return { ...EMPTY };
}

/**
 * Derived wallet balances. Income adds to its wallet, expense subtracts, a transfer
 * moves money between two wallets and changes neither income nor expense.
 */
export function balances(
  transactions: Transaction[],
  wallets: Wallet[],
): Record<string, number> {
  const result: Record<string, number> = {};
  for (const wallet of wallets) result[wallet.id] = wallet.openingBalance;

  for (const tx of transactions) {
    if (!(tx.walletId in result)) result[tx.walletId] = 0;
    if (tx.kind === 'income') {
      result[tx.walletId] += tx.amount;
    } else if (tx.kind === 'expense') {
      result[tx.walletId] -= tx.amount;
    } else {
      result[tx.walletId] -= tx.amount;
      if (tx.walletTo) {
        if (!(tx.walletTo in result)) result[tx.walletTo] = 0;
        result[tx.walletTo] += tx.amount;
      }
    }
  }

  return result;
}

export function dailySeries(
  transactions: Transaction[],
  today: string,
  days: number,
): DaySummary[] {
  const from = addDays(today, -(days - 1));
  const byDay = new Map<string, Transaction[]>();
  for (const day of eachDay(from, today)) byDay.set(day, []);
  for (const tx of transactions) {
    const bucket = byDay.get(tx.localDate);
    if (bucket) bucket.push(tx);
  }

  return eachDay(from, today).map((date) => ({
    date,
    ...summarize(byDay.get(date) ?? []),
  }));
}

export function hourlyUntung(transactions: Transaction[], tzOffsetMinutes: number): HourBucket[] {
  const buckets: HourBucket[] = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    income: 0,
    expense: 0,
    untung: 0,
    count: 0,
  }));

  for (const tx of transactions) {
    if (tx.kind === 'transfer') continue;
    const { hour } = timeInZone(tx.occurredAt, tzOffsetMinutes);
    const bucket = buckets[hour];
    if (tx.kind === 'income') bucket.income += tx.amount;
    else bucket.expense += tx.amount;
    bucket.count += 1;
  }

  for (const bucket of buckets) bucket.untung = bucket.income - bucket.expense;
  return buckets;
}

/** Jam emas: the hour with the highest untung, or null when there is no income at all. */
export function bestHour(buckets: HourBucket[]): HourBucket | null {
  let best: HourBucket | null = null;
  for (const bucket of buckets) {
    if (bucket.income === 0) continue;
    if (!best || bucket.untung > best.untung) best = bucket;
  }
  return best;
}

export function averagePerWorkingDay(
  transactions: Transaction[],
  from: string,
  to: string,
): { average: number; workingDays: number } {
  const inRange = filterRange(transactions, from, to);
  const days = new Set<string>();
  for (const tx of inRange) if (tx.kind === 'income') days.add(tx.localDate);
  const total = summarize(inRange).untung;
  const workingDays = days.size;
  return { average: workingDays === 0 ? 0 : Math.round(total / workingDays), workingDays };
}

export function groupByDay(transactions: Transaction[]): Array<{ date: string; items: Transaction[] }> {
  const map = new Map<string, Transaction[]>();
  for (const tx of transactions) {
    const bucket = map.get(tx.localDate);
    if (bucket) bucket.push(tx);
    else map.set(tx.localDate, [tx]);
  }
  return [...map.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0))
    .map(([date, items]) => ({ date, items }));
}

export function sortNewestFirst(transactions: Transaction[]): Transaction[] {
  return [...transactions].sort((a, b) =>
    b.occurredAt === a.occurredAt ? (b.createdAt > a.createdAt ? 1 : -1) : b.occurredAt - a.occurredAt,
  );
}
