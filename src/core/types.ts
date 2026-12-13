export type WalletKind = 'tunai' | 'saldo';

export interface Wallet {
  id: string;
  name: string;
  kind: WalletKind;
  sort: number;
  archived: boolean;
  openingBalance: number;
}

export type Direction = 'in' | 'out';

export interface Category {
  id: string;
  name: string;
  direction: Direction;
  icon: string;
  system: boolean;
  sort: number;
}

export type TxKind = 'income' | 'expense' | 'transfer';
export type TxSource = 'manual' | 'scan_screenshot' | 'scan_receipt';

export interface Transaction {
  id: string;
  kind: TxKind;
  amount: number;
  walletId: string;
  walletTo: string | null;
  categoryId: string | null;
  occurredAt: number;
  localDate: string;
  note: string | null;
  source: TxSource;
  externalRef: string | null;
  shiftId: string | null;
  createdAt: number;
}

export interface Shift {
  id: string;
  startedAt: number;
  endedAt: number | null;
  note: string | null;
}

export interface ScannedRow {
  date?: string | null;
  time?: string | null;
  amount?: number | string | null;
  direction?: string | null;
  title?: string | null;
  order_id?: string | null;
  confidence?: number | null;
}

export interface ScanDraft {
  id: string;
  amount: number;
  kind: 'income' | 'expense';
  categoryId: string | null;
  occurredAt: number;
  localDate: string;
  title: string;
  externalRef: string | null;
  confidence: number;
  warnings: string[];
  errors: string[];
  selected: boolean;
  duplicateOf: string | null;
}

export type ScanProvider = 'gemini' | 'deepseek' | 'openrouter' | 'ondevice';

export interface Settings {
  targetHarian: number;
  scanProvider: ScanProvider;
  geminiModel: string;
  deepseekModel: string;
  openrouterModel: string;
  lastExportAt: string | null;
}

export interface Snapshot {
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  shifts: Shift[];
  settings: Record<string, string>;
}

export interface Summary {
  income: number;
  expense: number;
  untung: number;
  transfer: number;
  count: number;
}

export interface DaySummary extends Summary {
  date: string;
}

export interface HourBucket {
  hour: number;
  income: number;
  expense: number;
  untung: number;
  count: number;
}
