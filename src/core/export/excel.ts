import { formatDuration } from '../period';
import type { Category, Shift, Transaction, Wallet } from '../types';
import type { CellValue, SheetSpec } from './xlsx';

const KIND_LABEL: Record<Transaction['kind'], string> = {
  income: 'Pemasukan',
  expense: 'Pengeluaran',
  transfer: 'Cairkan',
};

const SOURCE_LABEL: Record<Transaction['source'], string> = {
  manual: 'Manual',
  scan_screenshot: 'Scan screenshot',
  scan_receipt: 'Scan struk',
};

function clockOf(epochMs: number): string {
  const at = new Date(epochMs);
  const hours = at.getHours();
  const minutes = at.getMinutes();
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function transactionSheet(
  transactions: Transaction[],
  categories: Category[],
  wallets: Wallet[],
  shifts: Shift[],
): SheetSpec {
  const categoryName = new Map(categories.map((category) => [category.id, category.name]));
  const walletName = new Map(wallets.map((wallet) => [wallet.id, wallet.name]));
  const shiftById = new Map(shifts.map((shift) => [shift.id, shift]));

  const rows: CellValue[][] = [
    [
      'Tanggal',
      'Jam',
      'Jenis',
      'Kategori',
      'Dompet',
      'Nominal',
      'Catatan',
      'Sumber',
      'Mulai shift',
      'Durasi shift',
      'Ref order',
    ],
  ];

  const ordered = [...transactions].sort((a, b) =>
    a.localDate === b.localDate ? a.occurredAt - b.occurredAt : a.localDate < b.localDate ? -1 : 1,
  );

  for (const tx of ordered) {
    const shift = tx.shiftId ? shiftById.get(tx.shiftId) : undefined;
    const durationMs = shift ? Math.max(0, (shift.endedAt ?? shift.startedAt) - shift.startedAt) : 0;

    rows.push([
      tx.localDate,
      clockOf(tx.occurredAt),
      KIND_LABEL[tx.kind],
      tx.kind === 'transfer' ? 'Cairkan' : (categoryName.get(tx.categoryId ?? '') ?? 'Tanpa kategori'),
      tx.kind === 'transfer'
        ? `${walletName.get(tx.walletId) ?? tx.walletId} → ${walletName.get(tx.walletTo ?? '') ?? tx.walletTo ?? ''}`
        : (walletName.get(tx.walletId) ?? tx.walletId),
      tx.kind === 'expense' ? -tx.amount : tx.amount,
      tx.note ?? '',
      SOURCE_LABEL[tx.source],
      shift ? clockOf(shift.startedAt) : '',
      durationMs > 0 ? formatDuration(durationMs) : '',
      tx.externalRef ?? '',
    ]);
  }

  return {
    name: 'Transaksi',
    rows,
    columnWidths: [12, 7, 13, 18, 22, 14, 32, 15, 12, 14, 16],
    currencyColumns: [5],
  };
}

export function dailySheet(transactions: Transaction[]): SheetSpec {
  const byDay = new Map<
    string,
    { income: number; expense: number; transfer: number; count: number }
  >();

  for (const tx of transactions) {
    const bucket = byDay.get(tx.localDate) ?? { income: 0, expense: 0, transfer: 0, count: 0 };
    if (tx.kind === 'income') bucket.income += tx.amount;
    else if (tx.kind === 'expense') bucket.expense += tx.amount;
    else bucket.transfer += tx.amount;
    bucket.count += 1;
    byDay.set(tx.localDate, bucket);
  }

  const rows: CellValue[][] = [
    ['Tanggal', 'Pemasukan', 'Pengeluaran', 'Untung', 'Cairkan', 'Jumlah transaksi'],
  ];

  for (const date of [...byDay.keys()].sort()) {
    const bucket = byDay.get(date);
    if (!bucket) continue;
    rows.push([
      date,
      bucket.income,
      bucket.expense,
      bucket.income - bucket.expense,
      bucket.transfer,
      bucket.count,
    ]);
  }

  const total = transactions.reduce(
    (accumulator, tx) => {
      if (tx.kind === 'income') accumulator.income += tx.amount;
      else if (tx.kind === 'expense') accumulator.expense += tx.amount;
      else accumulator.transfer += tx.amount;
      return accumulator;
    },
    { income: 0, expense: 0, transfer: 0 },
  );

  rows.push([
    'TOTAL',
    total.income,
    total.expense,
    total.income - total.expense,
    total.transfer,
    transactions.length,
  ]);

  return {
    name: 'Ringkasan Harian',
    rows,
    columnWidths: [14, 16, 16, 16, 14, 18],
    currencyColumns: [1, 2, 3, 4],
  };
}

export function buildWorkbook(
  transactions: Transaction[],
  categories: Category[],
  wallets: Wallet[],
  shifts: Shift[],
): SheetSpec[] {
  return [
    transactionSheet(transactions, categories, wallets, shifts),
    dailySheet(transactions),
  ];
}

export function excelFileName(today: string): string {
  return `untung-ojol-${today}.xlsx`;
}
