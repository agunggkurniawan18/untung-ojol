const GROUP = /\B(?=(\d{3})+(?!\d))/g;

function groupThousands(value: number): string {
  return String(Math.abs(Math.round(value))).replace(GROUP, '.');
}

function trimDecimal(value: number): string {
  const fixed = value.toFixed(1).replace('.', ',');
  return fixed.endsWith(',0') ? fixed.slice(0, -2) : fixed;
}

export function formatRupiah(value: number): string {
  if (!Number.isFinite(value)) return 'Rp 0';
  const rounded = Math.round(value);
  const sign = rounded < 0 ? '-' : '';
  return `${sign}Rp ${groupThousands(rounded)}`;
}

export function formatRupiahShort(value: number): string {
  if (!Number.isFinite(value)) return 'Rp 0';
  const rounded = Math.round(value);
  const sign = rounded < 0 ? '-' : '';
  const abs = Math.abs(rounded);
  if (abs >= 1_000_000_000) return `${sign}Rp ${trimDecimal(abs / 1_000_000_000)} M`;
  if (abs >= 1_000_000) return `${sign}Rp ${trimDecimal(abs / 1_000_000)} jt`;
  if (abs >= 10_000) return `${sign}Rp ${Math.round(abs / 1_000)} rb`;
  return formatRupiah(rounded);
}

const SUFFIX = /(miliar|milyar|juta|ribu|jt|rb|k|m)\s*$/;
const SUFFIX_VALUES: Record<string, number> = {
  miliar: 1_000_000_000,
  milyar: 1_000_000_000,
  m: 1_000_000_000,
  juta: 1_000_000,
  jt: 1_000_000,
  ribu: 1_000,
  rb: 1_000,
  k: 1_000,
};

/**
 * Reads a rupiah amount out of free text as produced by a human, a receipt, or an
 * OCR pass. Returns an integer number of rupiah, or null when nothing numeric is
 * present. Indonesian grouping: "." is thousands, "," is decimal.
 */
export function parseRupiahText(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  if (typeof input === 'number') {
    return Number.isFinite(input) ? Math.round(input) : null;
  }

  let text = input.trim().toLowerCase();
  if (!text) return null;

  const negative = /^\s*-/.test(text) || /^\(.*\)$/.test(text);
  text = text.replace(/[()]/g, ' ').replace(/^[\s-]+/, '');
  text = text.replace(/rp\.?/g, ' ').trim();

  let multiplier = 1;
  const suffix = SUFFIX.exec(text);
  if (suffix) {
    // Only treat it as a shorthand when something numeric comes before it.
    const head = text.slice(0, suffix.index).trim();
    if (/\d/.test(head)) {
      multiplier = SUFFIX_VALUES[suffix[1]] ?? 1;
      text = head;
    }
  }

  text = text.replace(/[^\d.,]/g, '').trim();
  if (!text) return null;

  let numeric: string;
  if (multiplier > 1) {
    numeric = text.replace(/,/g, '.');
    if ((numeric.match(/\./g) ?? []).length > 1) numeric = numeric.replace(/\./g, '');
  } else if (text.includes(',')) {
    numeric = text.replace(/\./g, '').replace(',', '.');
  } else {
    numeric = text.replace(/\./g, '');
  }

  const parsed = Number.parseFloat(numeric);
  if (!Number.isFinite(parsed)) return null;

  const value = Math.round(parsed * multiplier);
  return negative ? -value : value;
}

export function sumRupiah(values: number[]): number {
  return values.reduce((total, value) => total + Math.round(value), 0);
}
