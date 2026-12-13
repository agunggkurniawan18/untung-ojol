export const DAY_NAMES = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;
export const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

export function isValidLocalDate(value: string): boolean {
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const [, y, m, d] = match;
  const year = Number(y);
  const month = Number(m);
  const day = Number(d);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const probe = new Date(Date.UTC(year, month - 1, day));
  return probe.getUTCFullYear() === year && probe.getUTCMonth() === month - 1 && probe.getUTCDate() === day;
}

/** Local calendar date (YYYY-MM-DD) for an instant, given the zone offset in minutes east of UTC. */
export function localDateOf(epochMs: number, tzOffsetMinutes: number): string {
  const shifted = new Date(epochMs + tzOffsetMinutes * 60_000);
  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}`;
}

/** Hour (0-23) and minute of an instant in the given zone. */
export function timeInZone(
  epochMs: number,
  tzOffsetMinutes: number,
): { hour: number; minute: number } {
  const shifted = new Date(epochMs + tzOffsetMinutes * 60_000);
  return { hour: shifted.getUTCHours(), minute: shifted.getUTCMinutes() };
}

function partsOf(date: string): [number, number, number] {
  const match = DATE_PATTERN.exec(date);
  if (!match) throw new Error(`Tanggal tidak valid: ${date}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

export function addDays(date: string, delta: number): string {
  const [y, m, d] = partsOf(date);
  const shifted = new Date(Date.UTC(y, m - 1, d + delta));
  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}`;
}

export function weekdayIndex(date: string): number {
  const [y, m, d] = partsOf(date);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function dayRangeOf(date: string): { from: string; to: string } {
  return { from: date, to: date };
}

/** Monday-based week that contains `date`. */
export function weekRangeOf(date: string): { from: string; to: string } {
  const weekday = weekdayIndex(date);
  const backToMonday = weekday === 0 ? 6 : weekday - 1;
  const from = addDays(date, -backToMonday);
  return { from, to: addDays(from, 6) };
}

export function monthRangeOf(date: string): { from: string; to: string } {
  const [y, m] = partsOf(date);
  const from = `${y}-${pad(m)}-01`;
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from, to: `${y}-${pad(m)}-${pad(lastDay)}` };
}

export function eachDay(from: string, to: string): string[] {
  const days: string[] = [];
  let cursor = from;
  let guard = 0;
  while (cursor <= to && guard < 1000) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
    guard += 1;
  }
  return days;
}

export function formatDayLabel(date: string, today: string): string {
  if (date === today) return 'Hari ini';
  if (date === addDays(today, -1)) return 'Kemarin';
  if (date === addDays(today, 1)) return 'Besok';
  const [, m, d] = partsOf(date);
  return `${DAY_NAMES[weekdayIndex(date)]}, ${d} ${MONTH_NAMES[m - 1]}`;
}

export function formatLongDate(date: string): string {
  const [y, m, d] = partsOf(date);
  return `${d} ${MONTH_NAMES[m - 1]} ${y}`;
}

export function formatDuration(ms: number): string {
  const totalMinutes = Math.max(0, Math.floor(ms / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} mnt`;
  return `${hours} jam ${pad(minutes)} mnt`;
}

export function tzOffsetMinutesNow(now: number): number {
  return -new Date(now).getTimezoneOffset();
}
