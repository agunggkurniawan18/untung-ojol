import { describe, expect, it } from 'vitest';

import {
  extractAmount,
  extractDate,
  extractTime,
  extractTitle,
  groupLinesIntoRows,
  linesFromBlocks,
  rowsFromOcr,
  type OcrLine,
} from './ocr';

const TODAY = '2026-03-11';

function line(text: string, top: number, left = 0, height = 48): OcrLine {
  return { text, top, bottom: top + height, left, right: left + 200 };
}

/** A Gojek-style list: title, time and amount side by side on the same band. */
const sideBySide: OcrLine[] = [
  line('GoRide', 100, 40),
  line('07:15', 100, 320),
  line('Rp 12.500', 100, 520),
  line('GoFood', 220, 40),
  line('12:40', 220, 320),
  line('Rp 28.000', 220, 520),
  line('Potongan biaya layanan', 340, 40),
  line('Rp 2.000', 340, 520),
];

/** The same data stacked in three lines per item. */
const stacked: OcrLine[] = [
  line('GoRide', 100, 40, 40),
  line('07:15', 145, 40, 40),
  line('Rp 12.500', 190, 40, 40),
  line('GoFood', 260, 40, 40),
  line('12:40', 305, 40, 40),
  line('Rp 28.000', 350, 40, 40),
];

describe('linesFromBlocks', () => {
  it('flattens blocks into lines and drops empty ones', () => {
    const lines = linesFromBlocks([
      {
        lines: [
          { text: '  GoRide  ', frame: { top: 1, bottom: 9, left: 0, right: 10 } },
          { text: '   ', frame: { top: 10, bottom: 18, left: 0, right: 10 } },
        ],
      },
      { lines: [{ text: 'Rp 12.500', frame: { top: 2, bottom: 10, left: 20, right: 60 } }] },
    ]);
    expect(lines.map((item) => item.text)).toEqual(['GoRide', 'Rp 12.500']);
  });
});

describe('groupLinesIntoRows', () => {
  it('keeps side-by-side lines in one row', () => {
    const rows = groupLinesIntoRows(sideBySide);
    expect(rows).toHaveLength(3);
    expect(rows[0].map((item) => item.text)).toEqual(['GoRide', '07:15', 'Rp 12.500']);
  });

  it('separates stacked lines into their own bands', () => {
    const rows = groupLinesIntoRows(stacked);
    expect(rows).toHaveLength(6);
  });
});

describe('extractAmount', () => {
  it('reads grouped and plain rupiah, ignoring times and dates', () => {
    expect(extractAmount('GoRide 07:15 Rp 12.500')).toBe(12_500);
    expect(extractAmount('Rp28.000')).toBe(28_000);
    expect(extractAmount('12500')).toBe(12_500);
    expect(extractAmount('Rp 1.250.000')).toBe(1_250_000);
    expect(extractAmount('2026-03-11 08:30')).toBeNull();
    expect(extractAmount('GoRide')).toBeNull();
  });

  it('prefers the largest plausible number in the row', () => {
    expect(extractAmount('Total 3 item Rp 35.000')).toBe(35_000);
    expect(extractAmount('Ongkir 8.000 + tip 2.000 menjadi 10.000')).toBe(10_000);
  });

  it('rejects numbers that cannot be rupiah amounts', () => {
    expect(extractAmount('order 42')).toBeNull();
    expect(extractAmount('Rp 99')).toBeNull();
    expect(extractAmount('123456789')).toBeNull();
  });
});

describe('extractTime and extractDate', () => {
  it('reads the clock', () => {
    expect(extractTime('07:15')).toBe('07:15');
    expect(extractTime('7.05 pagi')).toBe('07:05');
    expect(extractTime('tanpa jam')).toBeNull();
  });

  it('reads day-first dates and falls back to today', () => {
    expect(extractDate('11/03/2026', TODAY)).toBe('2026-03-11');
    expect(extractDate('9-3-26', TODAY)).toBe('2026-03-09');
    expect(extractDate('2026-03-10', TODAY)).toBe('2026-03-10');
    expect(extractDate('Hari ini', TODAY)).toBe(TODAY);
    expect(extractDate('GoRide', TODAY)).toBeNull();
  });
});

describe('extractTitle', () => {
  it('removes the numbers and keeps the words', () => {
    expect(extractTitle('GoRide 07:15 Rp 12.500')).toBe('GoRide');
    expect(extractTitle('Potongan biaya layanan Rp 2.000')).toBe('Potongan biaya layanan');
    expect(extractTitle('Rp 12.500')).toBe('');
  });
});

describe('rowsFromOcr — screenshot', () => {
  it('builds one row per transaction with amount, time and direction', () => {
    const rows = rowsFromOcr(sideBySide, { source: 'screenshot', today: TODAY });

    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ amount: 12_500, time: '07:15', direction: 'income' });
    expect(rows[0].title).toContain('GoRide');
    expect(rows[1]).toMatchObject({ amount: 28_000, time: '12:40', direction: 'income' });
    expect(rows[2]).toMatchObject({ amount: 2_000, direction: 'expense' });
  });

  it('keeps the title when the row is stacked in separate lines', () => {
    const rows = rowsFromOcr(stacked, { source: 'screenshot', today: TODAY });
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ amount: 12_500, direction: 'income' });
    expect(rows[0].title).toContain('GoRide');
    expect(rows[1].title).toContain('GoFood');
  });

  it('drops lines that carry no amount', () => {
    const rows = rowsFromOcr(
      [line('Riwayat transaksi', 10), line('GoRide', 100), line('Rp 12.500', 100, 200)],
      { source: 'screenshot', today: TODAY },
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].amount).toBe(12_500);
  });
});

describe('rowsFromOcr — receipt', () => {
  const receipt: OcrLine[] = [
    line('PERTAMINA 34.123', 40),
    line('Pertalite 3.5 L', 100),
    line('Rp 35.000', 100, 400),
    line('Biaya admin', 160),
    line('Rp 1.000', 160, 400),
    line('TOTAL', 220),
    line('Rp 36.000', 220, 400),
  ];

  it('returns one expense row using the TOTAL line', () => {
    const rows = rowsFromOcr(receipt, { source: 'receipt', today: TODAY });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ amount: 36_000, direction: 'expense' });
    expect(rows[0].title?.toLowerCase()).toContain('total');
  });

  it('falls back to the largest amount when no total is printed', () => {
    const rows = rowsFromOcr(receipt.filter((item) => item.text !== 'TOTAL'), {
      source: 'receipt',
      today: TODAY,
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].amount).toBe(36_000);
  });

  it('returns nothing when the photo has no readable amount', () => {
    expect(rowsFromOcr([line('teks tidak jelas', 10)], { source: 'receipt', today: TODAY })).toEqual(
      [],
    );
  });
});
