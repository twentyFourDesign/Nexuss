import { parentsOf, relationshipProblem, spousesOf } from './family';
import type { Relationship } from './types';

export type Relation = 'parent' | 'child' | 'spouse' | 'sibling';
export const RELATION_LABEL: Record<Relation, string> = { parent: 'Parent', child: 'Child', spouse: 'Partner', sibling: 'Brother or sister' };

/** The links needed to make `who` the given relation of `of`. `coParent` also links a child to `of`'s partner. */
export function linksFor(relation: Relation, of: string, who: string, rels: Relationship[], coParent?: string | null) {
  switch (relation) {
    case 'parent': return [{ kind: 'parent' as const, a: who, b: of }];
    case 'child': return [{ kind: 'parent' as const, a: of, b: who }, ...(coParent ? [{ kind: 'parent' as const, a: coParent, b: who }] : [])];
    case 'spouse': return [{ kind: 'spouse' as const, a: of, b: who }];
    case 'sibling': return parentsOf(of, rels).map((p) => ({ kind: 'parent' as const, a: p, b: who }));
  }
}

/** Why this relation cannot be added right now, or null if it can. Checked before a new person is created. */
export function relationBlocked(relation: Relation, of: string, rels: Relationship[], ofName: string): string | null {
  if (relation === 'parent' && parentsOf(of, rels).length >= 2) return `${ofName} already has two parents.`;
  if (relation === 'sibling' && parentsOf(of, rels).length === 0) return `Add ${ofName}'s parents first, so we know which parents they share.`;
  return null;
}

/** Problems with linking an existing person, checked link by link against the tree as it would become. */
export function linkProblem(relation: Relation, of: string, who: string, rels: Relationship[], coParent?: string | null): string | null {
  const planned = linksFor(relation, of, who, rels, coParent);
  const sim = [...rels];
  for (const l of planned) {
    const p = relationshipProblem(l.kind, l.a, l.b, sim);
    if (p) return p;
    sim.push({ id: `sim-${sim.length}`, kind: l.kind, person_a: l.a, person_b: l.b, tree_id: '', created_by: null, updated_at: '', deleted_at: null });
  }
  return null;
}

export const singlePartner = (id: string, rels: Relationship[]) => {
  const s = spousesOf(id, rels);
  return s.length === 1 ? s[0] : null;
};
