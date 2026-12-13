import type { ScannedRow } from '../types';
import { EXPENSE_HINTS } from './normalize';

export interface OcrLine {
  text: string;
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface OcrBlockLike {
  lines: { text: string; frame: { top: number; bottom: number; left: number; right: number } }[];
}

const TIME_PATTERN = /\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/;
const DATE_PATTERN = /\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/;
const ISO_DATE_PATTERN = /\b(\d{4})-(\d{2})-(\d{2})\b/;
const DIGIT_RUN = /\d[\d.,]*/g;
const GROUPED_AMOUNT = /^\d{1,3}(?:[.,]\d{3})+$/;
const PLAIN_AMOUNT = /^\d{4,7}$/;
const NOISE_LINE =
  /^(riwayat( transaksi)?|transaksi|filter|semua|pendapatan|pengeluaran|hari ini|kemarin)$/i;
const TOTAL_HINT = /\b(total|jumlah|grand\s*total|tagihan)\b/i;

export function linesFromBlocks(blocks: OcrBlockLike[]): OcrLine[] {
  const lines: OcrLine[] = [];
  for (const block of blocks) {
    for (const line of block.lines ?? []) {
      const text = line.text.replace(/\s+/g, ' ').trim();
      if (!text || NOISE_LINE.test(text)) continue;
      lines.push({
        text,
        top: line.frame.top,
        bottom: line.frame.bottom,
        left: line.frame.left,
        right: line.frame.right,
      });
    }
  }
  return lines;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/**
 * ML Kit returns paragraphs, but a transaction row is a horizontal band of lines.
 * Cluster by vertical centre so a row split across columns stays together.
 */
export function groupLinesIntoRows(lines: OcrLine[]): OcrLine[][] {
  if (lines.length === 0) return [];

  const heights = lines.map((line) => Math.max(1, line.bottom - line.top));
  const tolerance = Math.max(6, median(heights) * 0.6);

  const sorted = [...lines].sort((a, b) => a.top - b.top || a.left - b.left);
  const rows: OcrLine[][] = [];

  for (const line of sorted) {
    const current = rows[rows.length - 1];
    if (current) {
      const top = Math.min(...current.map((item) => item.top));
      const bottom = Math.max(...current.map((item) => item.bottom));
      const distance = Math.abs((line.top + line.bottom) / 2 - (top + bottom) / 2);
      if (distance <= tolerance) {
        current.push(line);
        continue;
      }
    }
    rows.push([line]);
  }

  return rows.map((row) => [...row].sort((a, b) => a.left - b.left));
}

export function rowText(row: OcrLine[]): string {
  return row
    .map((line) => line.text)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Largest rupiah-looking number in a row, ignoring the time and date parts. */
export function extractAmount(text: string): number | null {
  const cleaned = text
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, ' ')
    .replace(/\b\d{1,2}[:.]\d{2}(?::\d{2})?\b/g, ' ')
    .replace(/\b\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?\b/g, ' ');

  let best: number | null = null;
  for (const match of cleaned.matchAll(DIGIT_RUN)) {
    const raw = match[0].replace(/[.,]$/, '');
    // "12.500" is rupiah grouping; "3.5" is a measurement; "123456789" is not money.
    if (!GROUPED_AMOUNT.test(raw) && !PLAIN_AMOUNT.test(raw)) continue;
    const value = Number.parseInt(raw.replace(/[.,]/g, ''), 10);
    if (!Number.isFinite(value) || value < 100 || value > 100_000_000) continue;
    if (best === null || value > best) best = value;
  }
  return best;
}

export function extractTime(text: string): string | null {
  const match = TIME_PATTERN.exec(text);
  if (!match) return null;
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}

export function extractDate(text: string, today: string): string | null {
  const iso = ISO_DATE_PATTERN.exec(text);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;

  if (/\b(hari ini|today)\b/i.test(text)) return today;

  const dmy = DATE_PATTERN.exec(text);
  if (!dmy) return null;
  const [, a, b, year] = dmy;
  const first = Number(a);
  const second = Number(b);
  // 07/03 and 7-3: the app writes day first.
  const day = first > 12 ? first : second > 12 ? second : first;
  const month = first > 12 ? second : second > 12 ? first : second;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const resolvedYear = year ? (year.length === 2 ? `20${year}` : year) : today.slice(0, 4);
  return `${resolvedYear}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function extractTitle(text: string): string {
  return text
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, ' ')
    .replace(/\b\d{1,2}[:.]\d{2}(?::\d{2})?\b/g, ' ')
    .replace(DIGIT_RUN, (match) =>
      GROUPED_AMOUNT.test(match) || PLAIN_AMOUNT.test(match) ? ' ' : match,
    )
    .replace(/\brp\.?/gi, ' ')
    .replace(/\b(hari ini|today)\b/gi, ' ')
    .replace(/[•·|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[-–—:.\s]+|[-–—:.\s]+$/g, '')
    .trim()
    .slice(0, 60);
}

function directionOf(title: string): 'income' | 'expense' {
  const haystack = title.toLowerCase();
  return EXPENSE_HINTS.some((hint) => haystack.includes(hint)) ? 'expense' : 'income';
}

/**
 * Turns raw OCR lines into candidate rows for the existing scan pipeline. Rows without a
 * readable rupiah amount are dropped: a transaction without a nominal is noise.
 */
interface RowCandidate {
  row: OcrLine[];
  text: string;
  amount: number | null;
  top: number;
  bottom: number;
}

/**
 * A list can be laid out two ways: title/time/amount side by side on one band, or stacked
 * as three lines. Group bands first, then attach amount-less bands to the nearest band that
 * has an amount, so the title survives in both layouts.
 */
function buildRowCandidates(lines: OcrLine[]): RowCandidate[] {
  const bands = groupLinesIntoRows(lines);
  const medianHeight = median(lines.map((line) => Math.max(1, line.bottom - line.top)));
  // A stacked item spans three lines, so the window has to cover title + time + amount.
  const window = Math.max(24, medianHeight * 2.6);

  const candidates: RowCandidate[] = bands.map((row) => ({
    row,
    text: rowText(row),
    amount: extractAmount(rowText(row)),
    top: Math.min(...row.map((line) => line.top)),
    bottom: Math.max(...row.map((line) => line.bottom)),
  }));

  const centre = (candidate: RowCandidate) => (candidate.top + candidate.bottom) / 2;
  const consumed = new Set<RowCandidate>();

  for (const candidate of candidates) {
    if (candidate.amount !== null) continue;

    // Titles sit above their amount, so prefer the nearest band below; fall back to above.
    let best: RowCandidate | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;
    let fallback: RowCandidate | null = null;
    let fallbackDistance = Number.POSITIVE_INFINITY;

    for (const target of candidates) {
      if (target.amount === null || target === candidate) continue;
      const delta = centre(target) - centre(candidate);
      const distance = Math.abs(delta);
      if (distance > window) continue;
      if (delta > 0 && distance < bestDistance) {
        best = target;
        bestDistance = distance;
      } else if (delta < 0 && distance < fallbackDistance) {
        fallback = target;
        fallbackDistance = distance;
      }
    }

    best = best ?? fallback;

    if (best) {
      best.row = [...best.row, ...candidate.row].sort((a, b) => a.left - b.left);
      best.text = rowText(best.row);
      consumed.add(candidate);
    }
  }

  return candidates.filter((candidate) => !consumed.has(candidate));
}

export function rowsFromOcr(
  lines: OcrLine[],
  options: { source: 'screenshot' | 'receipt'; today: string },
): ScannedRow[] {
  const rows = buildRowCandidates(lines).filter(
    (row): row is RowCandidate & { amount: number } => row.amount !== null,
  );

  if (rows.length === 0) return [];

  if (options.source === 'receipt') {
    const totalRow = rows.find((row) => TOTAL_HINT.test(row.text));
    const picked = totalRow ?? rows.reduce((best, row) => (row.amount > best.amount ? row : best));
    const title = extractTitle(picked.text) || 'Struk';
    return [
      {
        date: extractDate(picked.text, options.today),
        time: extractTime(picked.text),
        amount: picked.amount,
        // A receipt is money going out, always.
        direction: 'expense',
        title,
        order_id: null,
        confidence: totalRow ? 0.85 : 0.6,
      },
    ];
  }

  return rows.map((row) => {
    const title = extractTitle(row.text) || 'Transaksi';
    return {
      date: extractDate(row.text, options.today),
      time: extractTime(row.text),
      amount: row.amount,
      direction: directionOf(title),
      title,
      order_id: null,
      confidence: 0.8,
    };
  });
}
