import type { HistoryEntry, Person } from './types';

export interface HistoryHint { key: string; person: Person; entry: HistoryEntry; reason: string; score: number }

const yr = (d: string | null) => (d ? +d.slice(0, 4) : null);

/**
 * Events from Country history that a person in the tree lived through, best first:
 * events in their own town, then events in their adult life, then national ones.
 */
export function historyHints(people: Person[], entries: HistoryEntry[], perPerson = 2): HistoryHint[] {
  const out: HistoryHint[] = [];
  for (const p of people) {
    if (p.deleted_at) continue;
    const b = yr(p.birth_date);
    if (!b) continue;
    const d = yr(p.death_date) ?? (p.is_living ? 9999 : b + 90);
    const places = [p.birth_place, p.death_place].filter(Boolean).map((x) => x!.toLowerCase());
    const mine: HistoryHint[] = [];
    for (const e of entries) {
      if (e.status !== 'approved' || !e.year || e.recurring) continue;
      if (e.year < b || e.year > d) continue;
      const age = e.year - b;
      const here = !!e.place && places.includes(e.place.toLowerCase());
      let score = 1 + (age >= 16 ? 2 : 0) + (here ? 5 : 0) + (e.featured ? 1 : 0) + (e.subjects.includes('big-news') ? 1 : 0);
      if (age < 5) score -= 1;
      const reason = here ? `${e.place}, where ${p.given_name} was ${p.birth_place?.toLowerCase() === e.place!.toLowerCase() ? 'born' : 'living'}` : age >= 0 ? `${p.given_name} was about ${age}` : '';
      mine.push({ key: `history:${p.id}:${e.id}`, person: p, entry: e, reason, score });
    }
    out.push(...mine.sort((a, b2) => b2.score - a.score).slice(0, perPerson));
  }
  return out.sort((a, b) => b.score - a.score);
}
