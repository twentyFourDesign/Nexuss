import type { HistoryEntry } from './types';

export interface EntryFilter {
  category?: string;
  subject?: string;
  from?: number;
  to?: number;
  q?: string;
  month?: number;
  day?: number;
  featured?: boolean;
  timeline?: string;
}

/** The same filter the server applies, used for demo data and cached entries. */
export function matchEntry(e: HistoryEntry, f: EntryFilter): boolean {
  if (e.status !== 'approved') return false;
  if (f.category && e.category !== f.category) return false;
  if (f.subject && !e.subjects.includes(f.subject)) return false;
  if (f.from && (e.year ?? 0) < f.from) return false;
  if (f.to && (e.year ?? 9999) > f.to) return false;
  if (f.month && e.month !== f.month) return false;
  if (f.day && e.day !== f.day) return false;
  if (f.featured && !e.featured) return false;
  if (f.timeline && !(e.timelines ?? []).includes(f.timeline)) return false;
  if (f.q) {
    const n = f.q.trim().toLowerCase();
    if (n && ![e.title, e.body, e.place ?? ''].join(' ').toLowerCase().includes(n)) return false;
  }
  return true;
}

export const byDate = (a: HistoryEntry, b: HistoryEntry) =>
  (a.year ?? 0) - (b.year ?? 0) || (a.month ?? 0) - (b.month ?? 0) || (a.day ?? 0) - (b.day ?? 0);

/** Removes characters that would break a PostgREST "or" filter. */
export const safeSearch = (q: string) => q.replace(/[,().%*\\]/g, ' ').trim().slice(0, 60);

/**
 * Orders a day's entries for "Today in History": featured first, then big national news,
 * then events that happened on that exact date before yearly observances, newest year first.
 */
export const headlineOrder = (entries: HistoryEntry[]) =>
  [...entries].sort((a, b) =>
    Number(b.featured) - Number(a.featured) ||
    Number(b.subjects.includes('big-news')) - Number(a.subjects.includes('big-news')) ||
    Number(a.recurring) - Number(b.recurring) ||
    (b.year ?? 0) - (a.year ?? 0));

/** Groups entries by year, oldest first, for a timeline. */
export const byYear = (entries: HistoryEntry[]) => {
  const out: { year: number; entries: HistoryEntry[] }[] = [];
  for (const e of [...entries].sort(byDate)) {
    const y = e.year ?? 0;
    const last = out[out.length - 1];
    if (last && last.year === y) last.entries.push(e);
    else out.push({ year: y, entries: [e] });
  }
  return out;
};
