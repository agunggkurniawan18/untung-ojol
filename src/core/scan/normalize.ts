import { newId } from '../ids';
import { parseRupiahText } from '../money';
import { addDays, isValidLocalDate } from '../period';
import type { Category, ScanDraft, ScannedRow } from '../types';

export interface NormalizeContext {
  today: string;
  tzOffsetMinutes: number;
  categories: Category[];
}

export const EXPENSE_HINTS = [
  'bensin',
  'bbm',
  'pertalite',
  'pertamax',
  'spbu',
  'shell',
  'servis',
  'service',
  'oli',
  'bengkel',
  'ban',
  'parkir',
  'cuci',
  'kuota',
  'pulsa',
  'paket data',
  'makan',
  'minum',
  'kopi',
  'warung',
  'potongan',
  'biaya',
  'denda',
  'setoran',
  'sewa',
  'cicilan',
  'angsuran',
];

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  'Order Gojek': ['gojek', 'goride', 'go ride', 'gofood', 'gosend', 'gopay'],
  'Order Grab': ['grab', 'grabfood', 'grabexpress', 'grabbike'],
  'Tip & Bonus': ['tip', 'bonus', 'insentif', 'tunjangan', 'reward', 'promo'],
  Bensin: ['bensin', 'bbm', 'pertalite', 'pertamax', 'spbu', 'shell', 'pertamina'],
  'Servis & Oli': ['servis', 'service', 'oli', 'bengkel', 'ban', 'rem', 'tune up'],
  'Kuota & Data': ['kuota', 'pulsa', 'paket data', 'internet', 'telkomsel', 'indosat', 'xl'],
  Parkir: ['parkir'],
  'Makan & Minum': ['makan', 'minum', 'kopi', 'warung', 'nasi', 'ayam', 'food'],
  Setoran: ['setoran', 'sewa motor', 'rental'],
  Cicilan: ['cicilan', 'angsuran', 'kredit'],
  'Cuci Motor': ['cuci', 'steam'],
};

function pad(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

function localDateFromParts(year: number, month: number, day: number): string | null {
  const candidate = `${year}-${pad(month)}-${pad(day)}`;
  return isValidLocalDate(candidate) ? candidate : null;
}

export function parseDateHint(raw: string | null | undefined, today: string): string | null {
  if (!raw) return null;
  const text = raw.trim().toLowerCase();
  if (!text) return null;
  if (/^(hari ini|today)$/.test(text)) return today;
  if (/^(kemarin|yesterday)$/.test(text)) return addDays(today, -1);

  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
  if (iso) return localDateFromParts(Number(iso[1]), Number(iso[2]), Number(iso[3]));

  const compact = /^(\d{4})(\d{2})(\d{2})$/.exec(text);
  if (compact) return localDateFromParts(Number(compact[1]), Number(compact[2]), Number(compact[3]));

  const dmy = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/.exec(text);
  if (dmy) {
    const year = Number(dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3]);
    return localDateFromParts(year, Number(dmy[2]), Number(dmy[1]));
  }

  const dm = /^(\d{1,2})[/\-.](\d{1,2})$/.exec(text);
  if (dm) {
    const year = Number(today.slice(0, 4));
    return localDateFromParts(year, Number(dm[2]), Number(dm[1]));
  }

  return null;
}

export function parseTimeHint(raw: string | null | undefined): { hour: number; minute: number } | null {
  if (!raw) return null;
  const match = /^(\d{1,2})[:.](\d{2})(?::\d{2})?\s*(am|pm)?$/.exec(raw.trim().toLowerCase());
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const meridiem = match[3];
  if (meridiem === 'pm' && hour < 12) hour += 12;
  if (meridiem === 'am' && hour === 12) hour = 0;
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
}

export function epochFromLocal(date: string, hour: number, minute: number, tzOffsetMinutes: number): number {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const day = Number(date.slice(8, 10));
  return Date.UTC(year, month - 1, day, hour, minute) - tzOffsetMinutes * 60_000;
}

function normalizeDirection(raw: string | null | undefined, amount: number, title: string): {
  kind: 'income' | 'expense';
  warning: string | null;
} {
  const text = (raw ?? '').trim().toLowerCase();
  if (/^(in|income|masuk|pemasukan|kredit|credit|debit_in)$/.test(text)) {
    return { kind: 'income', warning: null };
  }
  if (/^(out|expense|keluar|pengeluaran|debit|biaya)$/.test(text)) {
    return { kind: 'expense', warning: null };
  }
  if (amount < 0) return { kind: 'expense', warning: null };

  const haystack = title.toLowerCase();
  if (EXPENSE_HINTS.some((hint) => haystack.includes(hint))) {
    return { kind: 'expense', warning: 'Arah transaksi ditebak dari judul' };
  }
  return { kind: 'income', warning: 'Arah transaksi tidak jelas, dianggap pemasukan' };
}

export function guessCategory(
  title: string,
  kind: 'income' | 'expense',
  categories: Category[],
): Category | null {
  const haystack = title.toLowerCase();
  const direction = kind === 'income' ? 'in' : 'out';

  for (const [name, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    if (!keywords.some((keyword) => haystack.includes(keyword))) continue;
    const hit = categories.find((c) => c.name === name && c.direction === direction);
    if (hit) return hit;
  }

  return categories.find((c) => c.name === 'Lain-lain' && c.direction === direction) ?? null;
}

/**
 * Turns whatever the vision model returned into drafts a human can approve.
 * Never throws: a row it cannot understand comes back with `errors` set and unselected.
 */
export function normalizeScanRows(rows: ScannedRow[], ctx: NormalizeContext): ScanDraft[] {
  return rows.map((row) => normalizeRow(row, ctx));
}

function normalizeRow(row: ScannedRow, ctx: NormalizeContext): ScanDraft {
  const warnings: string[] = [];
  const errors: string[] = [];

  const parsedAmount = parseRupiahText(row.amount ?? null);
  const amount = parsedAmount === null ? 0 : Math.abs(parsedAmount);
  if (amount === 0) errors.push('Nominal tidak terbaca');

  const title = (row.title ?? '').trim();
  const { kind, warning } = normalizeDirection(row.direction ?? null, parsedAmount ?? 0, title);
  if (warning) warnings.push(warning);

  const resolvedDate = parseDateHint(row.date ?? null, ctx.today);
  if (!resolvedDate) warnings.push('Tanggal tidak terbaca, dipakai hari ini');
  const localDate = resolvedDate ?? ctx.today;

  const time = parseTimeHint(row.time ?? null);
  if (!time) warnings.push('Jam tidak terbaca, dipakai 12:00');
  const occurredAt = epochFromLocal(
    localDate,
    time?.hour ?? 12,
    time?.minute ?? 0,
    ctx.tzOffsetMinutes,
  );

  const category = guessCategory(title, kind, ctx.categories);
  if (!category) warnings.push('Kategori tidak dikenali');

  const rawConfidence = typeof row.confidence === 'number' ? row.confidence : 0.8;
  const confidence = Math.min(1, Math.max(0, rawConfidence));

  const externalRef = (row.order_id ?? '').trim() || null;

  return {
    id: newId(),
    amount,
    kind,
    categoryId: category?.id ?? null,
    occurredAt,
    localDate,
    title: title || (category?.name ?? 'Transaksi'),
    externalRef,
    confidence,
    warnings,
    errors,
    selected: errors.length === 0,
    duplicateOf: null,
  };
}
