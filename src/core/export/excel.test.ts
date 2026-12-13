import { unzipSync, strFromU8 } from 'fflate';
import { describe, expect, it } from 'vitest';

import type { Category, Shift, Transaction, Wallet } from '../types';
import { buildWorkbook, dailySheet, excelFileName, transactionSheet } from './excel';
import { buildXlsx, bytesToBase64 } from './xlsx';

const wallets: Wallet[] = [
  { id: 'tunai', name: 'Tunai', kind: 'tunai', sort: 1, archived: false, openingBalance: 0 },
  {
    id: 'saldo_aplikasi',
    name: 'Saldo Aplikasi',
    kind: 'saldo',
    sort: 2,
    archived: false,
    openingBalance: 0,
  },
];

const categories: Category[] = [
  { id: 'cat_fuel', name: 'Bensin', direction: 'out', icon: '⛽', system: true, sort: 1 },
  { id: 'cat_gojek', name: 'Order Gojek', direction: 'in', icon: '🛵', system: true, sort: 1 },
];

const shifts: Shift[] = [
  { id: 's1', startedAt: Date.UTC(2026, 2, 11, 1, 0), endedAt: Date.UTC(2026, 2, 11, 10, 0), note: null },
];

const transactions: Transaction[] = [
  {
    id: 't1',
    kind: 'income',
    amount: 120_000,
    walletId: 'saldo_aplikasi',
    walletTo: null,
    categoryId: 'cat_gojek',
    occurredAt: Date.UTC(2026, 2, 11, 1, 30),
    localDate: '2026-03-11',
    note: 'GoRide & GoFood',
    source: 'scan_screenshot',
    externalRef: 'ORD-1',
    shiftId: 's1',
    createdAt: 1,
  },
  {
    id: 't2',
    kind: 'expense',
    amount: 20_000,
    walletId: 'tunai',
    walletTo: null,
    categoryId: 'cat_fuel',
    occurredAt: Date.UTC(2026, 2, 11, 3, 0),
    localDate: '2026-03-11',
    note: '<bensin>',
    source: 'manual',
    externalRef: null,
    shiftId: null,
    createdAt: 2,
  },
  {
    id: 't3',
    kind: 'transfer',
    amount: 100_000,
    walletId: 'saldo_aplikasi',
    walletTo: 'tunai',
    categoryId: null,
    occurredAt: Date.UTC(2026, 2, 11, 4, 0),
    localDate: '2026-03-11',
    note: null,
    source: 'manual',
    externalRef: null,
    shiftId: null,
    createdAt: 3,
  },
];

describe('buildXlsx', () => {
  const bytes = buildXlsx([
    { name: 'Transaksi', rows: [['Tanggal', 'Nominal'], ['2026-03-11', 120_000]], currencyColumns: [1] },
  ]);

  it('produces a zip with the parts Excel requires', () => {
    const files = unzipSync(bytes);
    expect(Object.keys(files).sort()).toEqual(
      [
        '[Content_Types].xml',
        '_rels/.rels',
        'xl/_rels/workbook.xml.rels',
        'xl/styles.xml',
        'xl/workbook.xml',
        'xl/worksheets/sheet1.xml',
      ].sort(),
    );
    expect(strFromU8(files['[Content_Types].xml'])).toContain(
      'spreadsheetml.sheet.main+xml',
    );
    expect(strFromU8(files['xl/workbook.xml'])).toContain('name="Transaksi"');
  });

  it('writes numbers as numbers and strings as inline strings', () => {
    const sheet = strFromU8(unzipSync(bytes)['xl/worksheets/sheet1.xml']);
    expect(sheet).toContain('<v>120000</v>');
    expect(sheet).toContain('t="inlineStr"');
    expect(sheet).toContain('s="1"'); // header style
    expect(sheet).toContain('s="2"'); // rupiah format
    expect(sheet).toContain('state="frozen"');
  });

  it('escapes XML in cell text', () => {
    const escaped = buildXlsx([{ name: 'S', rows: [['a & b < c > d "e"']] }]);
    const sheet = strFromU8(unzipSync(escaped)['xl/worksheets/sheet1.xml']);
    expect(sheet).toContain('a &amp; b &lt; c &gt; d &quot;e&quot;');
    expect(sheet).not.toContain('a & b');
  });

  it('writes every sheet and its relationship', () => {
    const two = buildXlsx([
      { name: 'Satu', rows: [['a']] },
      { name: 'Dua', rows: [['b']] },
    ]);
    const files = unzipSync(two);
    expect(files['xl/worksheets/sheet2.xml']).toBeTruthy();
    const rels = strFromU8(files['xl/_rels/workbook.xml.rels']);
    expect(rels).toContain('sheet1.xml');
    expect(rels).toContain('sheet2.xml');
    expect(rels).toContain('styles.xml');
  });

  it('refuses an empty workbook', () => {
    expect(() => buildXlsx([])).toThrow();
  });
});

describe('bytesToBase64', () => {
  it('matches Buffer for tricky lengths', () => {
    for (const length of [0, 1, 2, 3, 4, 5, 300]) {
      const bytes = Uint8Array.from({ length }, (_, index) => (index * 37) % 256);
      expect(bytesToBase64(bytes)).toBe(Buffer.from(bytes).toString('base64'));
    }
  });
});

describe('transactionSheet', () => {
  const sheet = transactionSheet(transactions, categories, wallets, shifts);

  it('has a header and one row per transaction, oldest first', () => {
    expect(sheet.rows[0][0]).toBe('Tanggal');
    expect(sheet.rows).toHaveLength(4);
    expect(sheet.rows[1][0]).toBe('2026-03-11');
  });

  it('writes expenses as negative and income as positive', () => {
    expect(sheet.rows[1][5]).toBe(120_000);
    expect(sheet.rows[2][5]).toBe(-20_000);
  });

  it('labels a cairkan row with both wallets and keeps the amount positive', () => {
    expect(sheet.rows[3][2]).toBe('Cairkan');
    expect(sheet.rows[3][4]).toBe('Saldo Aplikasi → Tunai');
    expect(sheet.rows[3][5]).toBe(100_000);
  });

  it('carries the category name, source and shift info', () => {
    expect(sheet.rows[1][3]).toBe('Order Gojek');
    expect(sheet.rows[1][7]).toBe('Scan screenshot');
    expect(sheet.rows[1][8]).toMatch(/^\d{2}:\d{2}$/);
    expect(String(sheet.rows[1][9])).toContain('jam');
  });

  it('marks the amount column as currency', () => {
    expect(sheet.currencyColumns).toContain(5);
  });
});

describe('dailySheet', () => {
  const sheet = dailySheet(transactions);

  it('sums per day and excludes cairkan from untung', () => {
    const dayRow = sheet.rows[1];
    expect(dayRow).toEqual(['2026-03-11', 120_000, 20_000, 100_000, 100_000, 3]);
  });

  it('ends with a TOTAL row that matches the sum of the days', () => {
    const total = sheet.rows[sheet.rows.length - 1];
    expect(total[0]).toBe('TOTAL');
    expect(total[1]).toBe(120_000);
    expect(total[2]).toBe(20_000);
    expect(total[3]).toBe(100_000);
    expect(total[5]).toBe(3);
  });

  it('sorts days ascending', () => {
    const twoDays = dailySheet([
      transactions[0],
      { ...transactions[0], id: 't9', localDate: '2026-03-09', occurredAt: 1 },
    ]);
    expect(twoDays.rows[1][0]).toBe('2026-03-09');
    expect(twoDays.rows[2][0]).toBe('2026-03-11');
  });
});

describe('buildWorkbook and file name', () => {
  it('returns the two sheets the driver expects', () => {
    const sheets = buildWorkbook(transactions, categories, wallets, shifts);
    expect(sheets.map((sheet) => sheet.name)).toEqual(['Transaksi', 'Ringkasan Harian']);
  });

  it('names the file with the local date', () => {
    expect(excelFileName('2026-03-11')).toBe('untung-ojol-2026-03-11.xlsx');
  });
});
