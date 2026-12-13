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
