import { newId } from '../core/ids';
import type { Shift } from '../core/types';
import type { Db } from './db';

interface ShiftRow {
  id: string;
  started_at: number;
  ended_at: number | null;
  note: string | null;
}

function mapShift(row: ShiftRow): Shift {
  return { id: row.id, startedAt: row.started_at, endedAt: row.ended_at, note: row.note };
}

const SELECT = 'SELECT id, started_at, ended_at, note FROM shifts';

export async function getOpenShift(db: Db): Promise<Shift | null> {
  const row = await db.first<ShiftRow>(
    `${SELECT} WHERE ended_at IS NULL ORDER BY started_at DESC LIMIT 1`,
  );
  return row ? mapShift(row) : null;
}

export class ShiftAlreadyOpenError extends Error {
  constructor() {
    super('Masih ada shift yang berjalan. Stop dulu shift itu.');
    this.name = 'ShiftAlreadyOpenError';
  }
}

export async function startShift(
  db: Db,
  startedAt: number,
  note: string | null = null,
): Promise<Shift> {
  return db.transaction(async (tx) => {
    const open = await getOpenShift(tx);
    if (open) throw new ShiftAlreadyOpenError();
    const shift: Shift = { id: newId(), startedAt, endedAt: null, note };
    await tx.run('INSERT INTO shifts (id, started_at, ended_at, note) VALUES (?, ?, NULL, ?)', [
      shift.id,
      shift.startedAt,
      note,
    ]);
    return shift;
  });
}

export async function endShift(db: Db, id: string, endedAt: number): Promise<void> {
  await db.run('UPDATE shifts SET ended_at = ? WHERE id = ? AND ended_at IS NULL', [
    endedAt,
    id,
  ]);
}

export async function listShifts(db: Db, limit = 100): Promise<Shift[]> {
  const rows = await db.all<ShiftRow>(
    `${SELECT} ORDER BY started_at DESC LIMIT ${Math.max(1, Math.floor(limit))}`,
  );
  return rows.map(mapShift);
}
