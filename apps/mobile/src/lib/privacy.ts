import type { Person } from './types';

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Replaces the names of living people with their initials before something is shared publicly.
 * Full names are replaced first, then first names on their own. Family names alone are kept,
 * because they are shared by the dead and by whole communities.
 */
export function hideLivingNames(text: string, people: Pick<Person, 'given_name' | 'family_name' | 'is_living' | 'other_names'>[]): string {
  let out = text;
  const living = people.filter((p) => p.is_living && (p.given_name || '').trim().length > 1);
  const initials = (p: (typeof living)[number]) => [p.given_name[0], p.family_name?.[0]].filter(Boolean).map((c) => c.toUpperCase() + '.').join(' ');
  const full = living.filter((p) => p.family_name).sort((a, b) => (b.given_name + b.family_name).length - (a.given_name + a.family_name).length);
  for (const p of full) out = out.replace(new RegExp(`\\b${esc(p.given_name)}\\s+${esc(p.family_name)}\\b`, 'gi'), initials(p));
  for (const p of living) out = out.replace(new RegExp(`\\b${esc(p.given_name)}\\b`, 'gi'), initials(p));
  return out;
}
