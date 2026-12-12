import type { Person, Relationship } from './types';

const live = <T extends { deleted_at: string | null }>(xs: T[]) => xs.filter((x) => !x.deleted_at);

export function parentsOf(id: string, rels: Relationship[]): string[] {
  return live(rels).filter((r) => r.kind === 'parent' && r.person_b === id).map((r) => r.person_a);
}
export function childrenOf(id: string, rels: Relationship[]): string[] {
  return live(rels).filter((r) => r.kind === 'parent' && r.person_a === id).map((r) => r.person_b);
}
export function spousesOf(id: string, rels: Relationship[]): string[] {
  return live(rels)
    .filter((r) => r.kind === 'spouse' && (r.person_a === id || r.person_b === id))
    .map((r) => (r.person_a === id ? r.person_b : r.person_a));
}
export function siblingsOf(id: string, rels: Relationship[]): string[] {
  const out = new Set<string>();
  for (const p of parentsOf(id, rels)) for (const c of childrenOf(p, rels)) if (c !== id) out.add(c);
  return [...out];
}

export function fullName(p: Pick<Person, 'given_name' | 'family_name'> | undefined): string {
  if (!p) return 'Unknown';
  return [p.given_name, p.family_name].filter(Boolean).join(' ') || 'Unnamed';
}
export function initials(p: Pick<Person, 'given_name' | 'family_name'> | undefined): string {
  if (!p) return '?';
  const s = (p.given_name?.[0] ?? '') + (p.family_name?.[0] ?? '');
  return s.toUpperCase() || '?';
}

/** Whether adding the given relationship would be invalid (self, duplicate, or a parent loop). */
export function relationshipProblem(kind: 'parent' | 'spouse', a: string, b: string, rels: Relationship[]): string | null {
  if (a === b) return 'A person cannot be related to themselves.';
  const dup = live(rels).some(
    (r) => r.kind === kind && ((r.person_a === a && r.person_b === b) || (kind === 'spouse' && r.person_a === b && r.person_b === a)),
  );
  if (dup) return 'These two people are already linked this way.';
  if (kind === 'parent') {
    if (parentsOf(b, rels).length >= 2) return 'This person already has two parents.';
    // a cannot be a descendant of b
    const stack = [b];
    const seen = new Set<string>();
    while (stack.length) {
      const x = stack.pop()!;
      if (x === a) return 'That would make someone their own ancestor.';
      if (seen.has(x)) continue;
      seen.add(x);
      stack.push(...childrenOf(x, rels));
    }
  }
  return null;
}

/** Ids of everyone connected to `root` through any relationship. */
export function connected(root: string, rels: Relationship[]): Set<string> {
  const seen = new Set<string>([root]);
  const stack = [root];
  while (stack.length) {
    const x = stack.pop()!;
    for (const y of [...parentsOf(x, rels), ...childrenOf(x, rels), ...spousesOf(x, rels)]) {
      if (!seen.has(y)) { seen.add(y); stack.push(y); }
    }
  }
  return seen;
}
