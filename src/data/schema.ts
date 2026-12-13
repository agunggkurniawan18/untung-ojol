import type { Db } from './db';

export const WALLET_TUNAI = 'tunai';
export const WALLET_SALDO = 'saldo_aplikasi';

export const CATEGORY_IDS = {
  gojek: 'cat_gojek',
  grab: 'cat_grab',
  tip: 'cat_tip',
  otherIn: 'cat_out_in',
  fuel: 'cat_fuel',
  servis: 'cat_servis',
  quota: 'cat_quota',
  parkir: 'cat_parkir',
  makan: 'cat_makan',
  setoran: 'cat_setoran',
  cicilan: 'cat_cicilan',
  cuci: 'cat_cuci',
  otherOut: 'cat_out_out',
} as const;

const MIGRATION_001 = `
CREATE TABLE wallets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('tunai', 'saldo')),
  sort INTEGER NOT NULL DEFAULT 0,
  archived INTEGER NOT NULL DEFAULT 0,
  opening_balance INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('in', 'out')),
  icon TEXT NOT NULL DEFAULT '',
  system INTEGER NOT NULL DEFAULT 0,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE shifts (
  id TEXT PRIMARY KEY,
  started_at INTEGER NOT NULL,
  ended_at INTEGER,
  note TEXT
);

CREATE INDEX idx_shifts_open ON shifts (ended_at);

CREATE TABLE transactions (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('income', 'expense', 'transfer')),
  amount INTEGER NOT NULL CHECK (amount > 0),
  wallet_id TEXT NOT NULL,
  wallet_to TEXT,
  category_id TEXT,
  occurred_at INTEGER NOT NULL,
  local_date TEXT NOT NULL,
  note TEXT,
  source TEXT NOT NULL CHECK (source IN ('manual', 'scan_screenshot', 'scan_receipt')),
  external_ref TEXT,
  shift_id TEXT,
  created_at INTEGER NOT NULL,
  CHECK (kind <> 'transfer' OR (wallet_to IS NOT NULL AND wallet_to <> wallet_id)),
  CHECK (kind = 'transfer' OR wallet_to IS NULL)
);

CREATE INDEX idx_transactions_day ON transactions (local_date, occurred_at);
CREATE INDEX idx_transactions_shift ON transactions (shift_id);
CREATE UNIQUE INDEX idx_transactions_external_ref
  ON transactions (external_ref)
  WHERE external_ref IS NOT NULL;

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

INSERT INTO wallets (id, name, kind, sort, archived, opening_balance) VALUES
  ('tunai', 'Tunai', 'tunai', 1, 0, 0),
  ('saldo_aplikasi', 'Saldo Aplikasi', 'saldo', 2, 0, 0);

INSERT INTO categories (id, name, direction, icon, system, sort) VALUES
  ('cat_gojek', 'Order Gojek', 'in', '🛵', 1, 1),
  ('cat_grab', 'Order Grab', 'in', '🟢', 1, 2),
  ('cat_tip', 'Tip & Bonus', 'in', '✨', 1, 3),
  ('cat_out_in', 'Lain-lain', 'in', '•', 1, 9),
  ('cat_fuel', 'Bensin', 'out', '⛽', 1, 1),
  ('cat_servis', 'Servis & Oli', 'out', '🔧', 1, 2),
  ('cat_quota', 'Kuota & Data', 'out', '📶', 1, 3),
  ('cat_parkir', 'Parkir', 'out', '🅿️', 1, 4),
  ('cat_makan', 'Makan & Minum', 'out', '🍚', 1, 5),
  ('cat_setoran', 'Setoran', 'out', '🏍️', 1, 6),
  ('cat_cicilan', 'Cicilan', 'out', '📄', 1, 7),
  ('cat_cuci', 'Cuci Motor', 'out', '🫧', 1, 8),
  ('cat_out_out', 'Lain-lain', 'out', '•', 1, 9);

INSERT INTO settings (key, value) VALUES
  ('target_harian', '150000'),
  ('gemini_model', '"gemini-2.5-flash"');
`;

const MIGRATION_002 = `
INSERT INTO settings (key, value) VALUES ('scan_provider', '"gemini"')
  ON CONFLICT(key) DO NOTHING;
INSERT INTO settings (key, value) VALUES ('deepseek_model', '"deepseek-flash"')
  ON CONFLICT(key) DO NOTHING;
`;

const MIGRATION_003 = `
INSERT INTO settings (key, value) VALUES ('openrouter_model', '"nvidia/nemotron-3.5-super-vl:free"')
  ON CONFLICT(key) DO NOTHING;
`;

const MIGRATIONS: string[] = [MIGRATION_001, MIGRATION_002, MIGRATION_003];

export const LATEST_SCHEMA_VERSION = MIGRATIONS.length;

export async function migrate(db: Db): Promise<void> {
  const row = await db.first<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;

  for (let version = current; version < MIGRATIONS.length; version += 1) {
    await db.exec('BEGIN');
    try {
      await db.exec(MIGRATIONS[version]);
      await db.exec(`PRAGMA user_version = ${version + 1}`);
      await db.exec('COMMIT');
    } catch (error) {
      await db.exec('ROLLBACK');
      throw error;
    }
  }
}
