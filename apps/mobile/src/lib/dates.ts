import type { PartialDate } from './types';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Accepts "1960", "1960-10", "1960-10-01" and checks the day exists. */
export function isValidPartialDate(v: string): boolean {
  const m = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(v.trim());
  if (!m) return false;
  const y = +m[1];
  if (y < 1000 || y > 2100) return false;
  if (m[2] === undefined) return true;
  const mo = +m[2];
  if (mo < 1 || mo > 12) return false;
  if (m[3] === undefined) return true;
  const d = +m[3];
  const days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  return d >= 1 && d <= days;
}

/** Builds a partial date from separate day / month / year inputs; returns null when empty, undefined when invalid. */
export function composeDate(day: string, month: number | null, year: string): PartialDate | null | undefined {
  const y = year.trim(), d = day.trim();
  if (!y && !d && !month) return null;
  if (!/^\d{4}$/.test(y)) return undefined;
  if (!month) return d ? undefined : y;
  const mm = String(month).padStart(2, '0');
  if (!d) return `${y}-${mm}`;
  if (!/^\d{1,2}$/.test(d)) return undefined;
  const out = `${y}-${mm}-${d.padStart(2, '0')}`;
  return isValidPartialDate(out) ? out : undefined;
}

export function splitDate(v: PartialDate | null): { day: string; month: number | null; year: string } {
  if (!v) return { day: '', month: null, year: '' };
  const [y, m, d] = v.split('-');
  return { year: y ?? '', month: m ? +m : null, day: d ? String(+d) : '' };
}

export function formatDate(v: PartialDate | null | undefined): string {
  if (!v) return '';
  const [y, m, d] = v.split('-');
  if (!m) return y;
  if (!d) return `${MONTHS[+m - 1]} ${y}`;
  return `${+d} ${MONTHS[+m - 1]} ${y}`;
}

export function yearOf(v: PartialDate | null | undefined): number | null {
  return v ? +v.slice(0, 4) : null;
}

/** "1931 to 2004", "Born 1960", or "" */
export function lifespan(birth: PartialDate | null, death: PartialDate | null, living: boolean): string {
  const b = yearOf(birth), d = yearOf(death);
  if (b && d) return `${b} to ${d}`;
  if (b) return living ? `Born ${b}` : `${b} to ?`;
  if (d) return `Died ${d}`;
  return '';
}

/** Sort key that puts imprecise dates at the start of their year or month. */
export function dateSortKey(v: PartialDate | null | undefined): string {
  if (!v) return '9999';
  return (v + '-00-00').slice(0, 10);
}

export const MONTH_NAMES = MONTHS;
