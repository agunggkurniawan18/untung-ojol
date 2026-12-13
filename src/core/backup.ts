import { isValidLocalDate } from './period';
import type { Category, Shift, Snapshot, Transaction, TxSource, Wallet } from './types';

export const EXPORT_APP = 'untung-ojol';
export const EXPORT_VERSION = 1;

export interface ExportFile {
  app: typeof EXPORT_APP;
  version: number;
  exportedAt: string;
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  shifts: Shift[];
  settings: Record<string, string>;
}

export type ParseExportResult =
  | { ok: true; snapshot: Snapshot; exportedAt: string }
  | { ok: false; error: string };

const KINDS = new Set(['income', 'expense', 'transfer']);
const SOURCES = new Set<TxSource>(['manual', 'scan_screenshot', 'scan_receipt']);

export function buildExport(snapshot: Snapshot, exportedAt: string): ExportFile {
  return {
    app: EXPORT_APP,
    version: EXPORT_VERSION,
    exportedAt,
    wallets: snapshot.wallets,
    categories: snapshot.categories,
    transactions: snapshot.transactions,
    shifts: snapshot.shifts,
    settings: snapshot.settings,
  };
}

export function serializeExport(file: ExportFile): string {
  return JSON.stringify(file, null, 2);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function looksLikeTransaction(value: unknown): value is Transaction {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.kind === 'string' &&
    KINDS.has(value.kind) &&
    typeof value.amount === 'number' &&
    Number.isFinite(value.amount) &&
    value.amount > 0 &&
    typeof value.walletId === 'string' &&
    typeof value.occurredAt === 'number' &&
    typeof value.localDate === 'string' &&
    isValidLocalDate(value.localDate) &&
    typeof value.createdAt === 'number'
  );
}

function coerceTransaction(value: unknown): Transaction | null {
  if (!looksLikeTransaction(value)) return null;
  const row = value as unknown as Record<string, unknown>;
  return {
    id: row.id as string,
    kind: row.kind as Transaction['kind'],
    amount: Math.round(row.amount as number),
    walletId: row.walletId as string,
    walletTo: typeof row.walletTo === 'string' ? row.walletTo : null,
    categoryId: typeof row.categoryId === 'string' ? row.categoryId : null,
    occurredAt: row.occurredAt as number,
    localDate: row.localDate as string,
    note: typeof row.note === 'string' ? row.note : null,
    source: SOURCES.has(row.source as TxSource) ? (row.source as TxSource) : 'manual',
    externalRef: typeof row.externalRef === 'string' ? row.externalRef : null,
    shiftId: typeof row.shiftId === 'string' ? row.shiftId : null,
    createdAt: row.createdAt as number,
  };
}

export function parseExport(text: string): ParseExportResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'File rusak atau bukan JSON' };
  }

  if (!isRecord(raw)) return { ok: false, error: 'File rusak' };
  if (raw.app !== EXPORT_APP) return { ok: false, error: 'Bukan file Untung Ojol' };
  if (typeof raw.version !== 'number' || raw.version > EXPORT_VERSION) {
    return { ok: false, error: 'Versi file tidak didukung' };
  }
  if (!Array.isArray(raw.transactions)) return { ok: false, error: 'File rusak: transaksi hilang' };

  const transactions: Transaction[] = [];
  for (const item of raw.transactions) {
    const transaction = coerceTransaction(item);
    if (!transaction) return { ok: false, error: 'File rusak: ada transaksi tidak valid' };
    transactions.push(transaction);
  }

  const wallets = Array.isArray(raw.wallets) ? (raw.wallets as Wallet[]) : [];
  const categories = Array.isArray(raw.categories) ? (raw.categories as Category[]) : [];
  const shifts = Array.isArray(raw.shifts) ? (raw.shifts as Shift[]) : [];
  const settings = isRecord(raw.settings) ? (raw.settings as Record<string, string>) : {};

  return {
    ok: true,
    exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : new Date(0).toISOString(),
    snapshot: { wallets, categories, transactions, shifts, settings },
  };
}

export function exportFileName(localDate: string): string {
  return `untung-ojol-${localDate}.json`;
}
