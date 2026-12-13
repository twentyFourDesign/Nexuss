import { fullName } from './family';
import type { Person } from './types';

export interface FamilyDate { person: Person; kind: 'born' | 'died'; year: number }

/** Births and deaths in the family tree that fall on this day of the year. */
export function familyDatesOn(month: number, day: number, people: Person[]): FamilyDate[] {
  const out: FamilyDate[] = [];
  for (const p of people) {
    if (p.deleted_at) continue;
    for (const [kind, d] of [['born', p.birth_date], ['died', p.death_date]] as const) {
      if (!d || d.length < 10) continue;
      const [y, m, dd] = d.split('-').map(Number);
      if (m === month && dd === day) out.push({ person: p, kind, year: y });
    }
  }
  return out.sort((a, b) => a.year - b.year);
}

export const familyDateLine = (f: FamilyDate) => `${fullName(f.person)} was ${f.kind} on this day in ${f.year}`;

/** People alive during a given year (used to show who in the tree lived through an event). */
export function aliveIn(year: number, people: Person[]): Person[] {
  return people.filter((p) => {
    if (p.deleted_at) return false;
    const b = p.birth_date ? +p.birth_date.slice(0, 4) : null;
    const d = p.death_date ? +p.death_date.slice(0, 4) : null;
    if (!b) return false;
    return b <= year && (d === null ? p.is_living || b + 100 >= year : d >= year);
  });
}
