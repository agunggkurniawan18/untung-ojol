import type { Category, ScanProvider, Settings, Wallet } from '../core/types';
import type { Db } from './db';

interface WalletRow {
  id: string;
  name: string;
  kind: Wallet['kind'];
  sort: number;
  archived: number;
  opening_balance: number;
}

interface CategoryRow {
  id: string;
  name: string;
  direction: Category['direction'];
  icon: string;
  system: number;
  sort: number;
}

export async function listWallets(db: Db): Promise<Wallet[]> {
  const rows = await db.all<WalletRow>(
    'SELECT id, name, kind, sort, archived, opening_balance FROM wallets ORDER BY sort ASC',
  );
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    kind: row.kind,
    sort: row.sort,
    archived: row.archived === 1,
    openingBalance: row.opening_balance,
  }));
}

export async function listCategories(db: Db): Promise<Category[]> {
  const rows = await db.all<CategoryRow>(
    'SELECT id, name, direction, icon, system, sort FROM categories ORDER BY direction DESC, sort ASC',
  );
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    direction: row.direction,
    icon: row.icon,
    system: row.system === 1,
    sort: row.sort,
  }));
}

export const DEFAULT_TARGET_HARIAN = 150_000;
export const DEFAULT_MODEL = 'gemini-2.5-flash';
export const DEFAULT_DEEPSEEK_MODEL = 'deepseek-flash';
export const DEFAULT_OPENROUTER_MODEL = 'nvidia/nemotron-3.5-super-vl:free';
export const DEFAULT_SCAN_PROVIDER: ScanProvider = 'gemini';

function parseNumber(raw: string | undefined, fallback: number): number {
  if (raw === undefined) return fallback;
  try {
    const value = JSON.parse(raw);
    return Number.isFinite(value) ? Number(value) : fallback;
  } catch {
    const value = Number(raw);
    return Number.isFinite(value) ? value : fallback;
  }
}

function parseString(raw: string | undefined, fallback: string): string {
  if (raw === undefined) return fallback;
  try {
    const value = JSON.parse(raw);
    return typeof value === 'string' ? value : fallback;
  } catch {
    return raw;
  }
}

function parseProvider(raw: string | undefined): ScanProvider {
  const value = parseString(raw, DEFAULT_SCAN_PROVIDER);
  if (value === 'deepseek' || value === 'openrouter' || value === 'ondevice') return value;
  return 'gemini';
}

export async function getRawSettings(db: Db): Promise<Record<string, string>> {
  const rows = await db.all<{ key: string; value: string }>('SELECT key, value FROM settings');
  const result: Record<string, string> = {};
  for (const row of rows) result[row.key] = row.value;
  return result;
}

export async function loadSettings(db: Db): Promise<Settings> {
  const raw = await getRawSettings(db);
  return {
    targetHarian: parseNumber(raw.target_harian, DEFAULT_TARGET_HARIAN),
    scanProvider: parseProvider(raw.scan_provider),
    geminiModel: parseString(raw.gemini_model, DEFAULT_MODEL),
    deepseekModel: parseString(raw.deepseek_model, DEFAULT_DEEPSEEK_MODEL),
    openrouterModel: parseString(raw.openrouter_model, DEFAULT_OPENROUTER_MODEL),
    lastExportAt: raw.last_export_at ? parseString(raw.last_export_at, '') || null : null,
  };
}

export async function setSetting(db: Db, key: string, value: unknown): Promise<void> {
  await db.run(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, JSON.stringify(value)],
  );
}
