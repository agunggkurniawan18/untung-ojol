import { describe, expect, it } from 'vitest';

import {
  buildExport,
  EXPORT_VERSION,
  exportFileName,
  parseExport,
  serializeExport,
} from './backup';
import { balances } from './ledger';
import type { Category, Shift, Snapshot, Transaction, Wallet } from './types';

const wallets: Wallet[] = [
  { id: 'tunai', name: 'Tunai', kind: 'tunai', sort: 1, archived: false, openingBalance: 25_000 },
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
  { id: 'in-gojek', name: 'Order Gojek', direction: 'in', icon: '🛵', system: true, sort: 1 },
];

const transactions: Transaction[] = [
  {
    id: 't1',
    kind: 'income',
    amount: 120_000,
    walletId: 'saldo_aplikasi',
    walletTo: null,
    categoryId: 'in-gojek',
    occurredAt: 1_772_000_000_000,
    localDate: '2026-03-11',
    note: 'Order Gojek',
    source: 'scan_screenshot',
    externalRef: 'ORD-1',
    shiftId: 's1',
    createdAt: 1_772_000_000_000,
  },
  {
    id: 't2',
    kind: 'expense',
    amount: 20_000,
    walletId: 'tunai',
    walletTo: null,
    categoryId: null,
    occurredAt: 1_772_000_000_000,
    localDate: '2026-03-11',
    note: 'Bensin',
    source: 'manual',
    externalRef: null,
    shiftId: null,
    createdAt: 1_772_000_000_000,
  },
  {
    id: 't3',
    kind: 'transfer',
    amount: 100_000,
    walletId: 'saldo_aplikasi',
    walletTo: 'tunai',
    categoryId: null,
    occurredAt: 1_772_000_000_000,
    localDate: '2026-03-11',
    note: null,
    source: 'manual',
    externalRef: null,
    shiftId: null,
    createdAt: 1_772_000_000_000,
  },
];

const shifts: Shift[] = [{ id: 's1', startedAt: 1, endedAt: 2, note: null }];
const snapshot: Snapshot = {
  wallets,
  categories,
  transactions,
  shifts,
  settings: { target_harian: '150000' },
};

describe('export and import round trip', () => {
  it('reproduces the same balances', () => {
    const file = buildExport(snapshot, '2026-03-11T10:00:00.000Z');
    expect(file.app).toBe('untung-ojol');
    expect(file.version).toBe(EXPORT_VERSION);

    const parsed = parseExport(serializeExport(file));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.snapshot.transactions).toHaveLength(3);
    expect(balances(parsed.snapshot.transactions, parsed.snapshot.wallets)).toEqual(
      balances(transactions, wallets),
    );
    expect(parsed.snapshot.settings.target_harian).toBe('150000');
    expect(parsed.snapshot.transactions[0].source).toBe('scan_screenshot');
  });

  it('names the file with the local date', () => {
    expect(exportFileName('2026-03-11')).toBe('untung-ojol-2026-03-11.json');
  });
});

describe('rejects unsafe imports', () => {
  it('rejects non-JSON', () => {
    expect(parseExport('bukan json')).toEqual({ ok: false, error: 'File rusak atau bukan JSON' });
  });

  it('rejects a foreign file', () => {
    const parsed = parseExport(JSON.stringify({ app: 'lain', version: 1, transactions: [] }));
    expect(parsed).toEqual({ ok: false, error: 'Bukan file Untung Ojol' });
  });

  it('rejects a newer version', () => {
    const parsed = parseExport(
      JSON.stringify({ app: 'untung-ojol', version: EXPORT_VERSION + 1, transactions: [] }),
    );
    expect(parsed).toEqual({ ok: false, error: 'Versi file tidak didukung' });
  });

  it('rejects a file with a broken transaction instead of dropping it silently', () => {
    const parsed = parseExport(
      JSON.stringify({
        app: 'untung-ojol',
        version: 1,
        transactions: [{ id: 'x', kind: 'income', amount: -5, walletId: 'tunai' }],
      }),
    );
    expect(parsed.ok).toBe(false);
  });
});
