import { create } from 'zustand';

import { balances as computeBalances } from '../core/ledger';
import { localDateOf, tzOffsetMinutesNow } from '../core/period';
import type { Category, Settings, Shift, Transaction, Wallet } from '../core/types';
import {
  DEFAULT_DEEPSEEK_MODEL,
  DEFAULT_MODEL,
  DEFAULT_OPENROUTER_MODEL,
  DEFAULT_SCAN_PROVIDER,
  DEFAULT_TARGET_HARIAN,
  listCategories,
  listWallets,
  loadSettings,
  setSetting,
} from '../data/catalog';
import { getDb } from '../data/expo-db';
import { migrate } from '../data/schema';
import {
  endShift as endShiftRow,
  getOpenShift,
  listShifts,
  startShift as startShiftRow,
} from '../data/shifts';
import {
  deleteTransaction,
  insertTransactions,
  listTransactions,
  updateTransaction as updateRow,
  type NewTransaction,
  type TransactionPatch,
} from '../data/transactions';

export const DEFAULT_SETTINGS: Settings = {
  targetHarian: DEFAULT_TARGET_HARIAN,
  scanProvider: DEFAULT_SCAN_PROVIDER,
  geminiModel: DEFAULT_MODEL,
  deepseekModel: DEFAULT_DEEPSEEK_MODEL,
  openrouterModel: DEFAULT_OPENROUTER_MODEL,
  lastExportAt: null,
};

export function currentLocalDate(now = Date.now()): string {
  return localDateOf(now, tzOffsetMinutesNow(now));
}

interface LedgerState {
  status: 'loading' | 'ready' | 'error';
  error: string | null;
  today: string;
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  openShift: Shift | null;
  shifts: Shift[];
  settings: Settings;
  balances: Record<string, number>;
  busy: boolean;
  init: () => Promise<void>;
  reload: () => Promise<void>;
  addTransactions: (inputs: NewTransaction[]) => Promise<number>;
  editTransaction: (id: string, patch: TransactionPatch) => Promise<void>;
  removeTransaction: (id: string) => Promise<void>;
  startShift: () => Promise<void>;
  stopShift: () => Promise<void>;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
}

export function describeError(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'Ada yang gagal. Coba lagi.';
}

export const useLedger = create<LedgerState>((set, get) => ({
  status: 'loading',
  error: null,
  today: currentLocalDate(),
  wallets: [],
  categories: [],
  transactions: [],
  openShift: null,
  shifts: [],
  settings: DEFAULT_SETTINGS,
  balances: {},
  busy: false,

  init: async () => {
    try {
      const db = await getDb();
      await migrate(db);
      const [wallets, categories, transactions, openShift, shifts, settings] = await Promise.all([
        listWallets(db),
        listCategories(db),
        listTransactions(db),
        getOpenShift(db),
        listShifts(db, 60),
        loadSettings(db),
      ]);
      set({
        status: 'ready',
        error: null,
        today: currentLocalDate(),
        wallets,
        categories,
        transactions,
        openShift,
        shifts,
        settings,
        balances: computeBalances(transactions, wallets),
      });
    } catch (error) {
      set({ status: 'error', error: describeError(error) });
    }
  },

  reload: async () => {
    const db = await getDb();
    const [wallets, categories, transactions, openShift, shifts, settings] = await Promise.all([
      listWallets(db),
      listCategories(db),
      listTransactions(db),
      getOpenShift(db),
      listShifts(db, 60),
      loadSettings(db),
    ]);
    set({
      today: currentLocalDate(),
      wallets,
      categories,
      transactions,
      openShift,
      shifts,
      settings,
      balances: computeBalances(transactions, wallets),
      error: null,
    });
  },

  addTransactions: async (inputs) => {
    set({ busy: true });
    try {
      const db = await getDb();
      // Only today's rows belong to the running shift: a scanned screenshot from last
      // week must not inflate this shift's Rp/jam.
      const shift = get().openShift;
      const today = currentLocalDate();
      const rows = inputs.map((input) => ({
        ...input,
        shiftId:
          input.shiftId ?? (shift && input.localDate === today ? shift.id : null),
      }));
      const { inserted } = await insertTransactions(db, rows);
      await get().reload();
      return inserted;
    } catch (error) {
      set({ error: describeError(error) });
      throw error;
    } finally {
      set({ busy: false });
    }
  },

  editTransaction: async (id, patch) => {
    set({ busy: true });
    try {
      const db = await getDb();
      await updateRow(db, id, patch);
      await get().reload();
    } catch (error) {
      set({ error: describeError(error) });
      throw error;
    } finally {
      set({ busy: false });
    }
  },

  removeTransaction: async (id) => {
    set({ busy: true });
    try {
      const db = await getDb();
      await deleteTransaction(db, id);
      await get().reload();
    } catch (error) {
      set({ error: describeError(error) });
      throw error;
    } finally {
      set({ busy: false });
    }
  },

  startShift: async () => {
    set({ busy: true });
    try {
      const db = await getDb();
      const shift = await startShiftRow(db, Date.now());
      set({ openShift: shift, error: null });
    } catch (error) {
      set({ error: describeError(error) });
      throw error;
    } finally {
      set({ busy: false });
    }
  },

  stopShift: async () => {
    const shift = get().openShift;
    if (!shift) return;
    set({ busy: true });
    try {
      const db = await getDb();
      await endShiftRow(db, shift.id, Date.now());
      await get().reload();
    } catch (error) {
      set({ error: describeError(error) });
      throw error;
    } finally {
      set({ busy: false });
    }
  },

  updateSettings: async (patch) => {
    const db = await getDb();
    if (patch.targetHarian !== undefined) {
      await setSetting(db, 'target_harian', Math.max(0, Math.round(patch.targetHarian)));
    }
    if (patch.scanProvider !== undefined) {
      await setSetting(db, 'scan_provider', patch.scanProvider);
    }
    if (patch.geminiModel !== undefined) {
      await setSetting(db, 'gemini_model', patch.geminiModel);
    }
    if (patch.deepseekModel !== undefined) {
      await setSetting(db, 'deepseek_model', patch.deepseekModel);
    }
    if (patch.openrouterModel !== undefined) {
      await setSetting(db, 'openrouter_model', patch.openrouterModel);
    }
    if (patch.lastExportAt !== undefined) {
      await setSetting(db, 'last_export_at', patch.lastExportAt ?? '');
    }
    await get().reload();
  },
}));
