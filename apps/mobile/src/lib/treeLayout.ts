import type { Relationship } from './types';
import { childrenOf, parentsOf, spousesOf } from './family';

export interface LayoutNode { id: string; x: number; y: number; gen: number }
export interface LayoutEdge { key: string; kind: 'child' | 'spouse'; d: string }
export interface TreeLayout { nodes: LayoutNode[]; edges: LayoutEdge[]; width: number; height: number; unlinked: string[] }

export const NODE_GAP_X = 120;
export const NODE_GAP_Y = 150;
const PAD = 70;

/**
 * Lays out everyone connected to `focus` in generation rows: ancestors above, descendants below,
 * partners side by side. People with no link to `focus` are returned in `unlinked`.
 */
export function layoutTree(personIds: string[], rels: Relationship[], focus: string | null): TreeLayout {
  const live = rels.filter((r) => !r.deleted_at);
  const known = new Set(personIds);
  if (!focus || !known.has(focus)) focus = personIds[0] ?? null;
  if (!focus) return { nodes: [], edges: [], width: 0, height: 0, unlinked: [] };

  // 1. Generation of each connected person, by breadth-first walk from the focus.
  const gen = new Map<string, number>([[focus, 0]]);
  const order: string[] = [focus];
  for (let i = 0; i < order.length; i++) {
    const x = order[i], g = gen.get(x)!;
    const step = (ids: string[], dg: number) => {
      for (const y of ids) if (known.has(y) && !gen.has(y)) { gen.set(y, g + dg); order.push(y); }
    };
    step(spousesOf(x, live), 0);
    step(parentsOf(x, live), -1);
    step(childrenOf(x, live), 1);
  }

  // 2. Rows, top generation first.
  const gens = [...new Set(gen.values())].sort((a, b) => a - b);
  const rows = new Map<number, string[]>();
  for (const g of gens) rows.set(g, order.filter((id) => gen.get(id) === g));

  const xpos = new Map<string, number>();
  for (const g of gens) {
    const row = rows.get(g)!;
    // Order by the average position of each person's parents (those already placed), keeping discovery order as a tie-break.
    const key = (id: string) => {
      const ps = parentsOf(id, live).filter((p) => xpos.has(p));
      if (ps.length) return ps.reduce((s, p) => s + xpos.get(p)!, 0) / ps.length;
      const sp = spousesOf(id, live).flatMap((s) => parentsOf(s, live)).filter((p) => xpos.has(p));
      if (sp.length) return sp.reduce((s, p) => s + xpos.get(p)!, 0) / sp.length + 0.1;
      return Number.POSITIVE_INFINITY;
    };
    const idx = new Map(row.map((id, i) => [id, i]));
    const sorted = [...row].sort((a, b) => {
      const ka = key(a), kb = key(b);
      if (ka !== kb) return ka - kb;
      return idx.get(a)! - idx.get(b)!;
    });
    // Group partners into units so they sit side by side.
    // A partner who married in goes on the outer side, so brothers and sisters stay next to each other.
    const placed = new Set<string>();
    const seq: string[] = [];
    const sibKey = (id: string) => parentsOf(id, live).sort().join('|');
    sorted.forEach((id, i) => {
      if (placed.has(id)) return;
      const partners = spousesOf(id, live).filter((s) => gen.get(s) === g && !placed.has(s));
      partners.forEach((s) => placed.add(s));
      placed.add(id);
      const key = sibKey(id);
      const siblingFollows = !!key && sorted.slice(i + 1).some((o) => !placed.has(o) && sibKey(o) === key);
      if (siblingFollows) seq.push(...partners, id);
      else seq.push(id, ...partners);
    });
    rows.set(g, seq);
    // Provisional positions so the next row can sort against them.
    seq.forEach((id, i) => xpos.set(id, i * NODE_GAP_X));
  }

  // 3. Centre every row on the widest one.
  const widest = Math.max(...gens.map((g) => rows.get(g)!.length));
  const nodes: LayoutNode[] = [];
  gens.forEach((g, gi) => {
    const seq = rows.get(g)!;
    const offset = ((widest - seq.length) * NODE_GAP_X) / 2;
    seq.forEach((id, i) => {
      const x = PAD + offset + i * NODE_GAP_X;
      xpos.set(id, x);
      nodes.push({ id, x, y: PAD + gi * NODE_GAP_Y, gen: g });
    });
  });
  const pos = new Map(nodes.map((n) => [n.id, n]));

  // 4. Lines: partners joined across; each child drops from its parents' midpoint.
  const edges: LayoutEdge[] = [];
  for (const r of live) {
    if (r.kind !== 'spouse') continue;
    const a = pos.get(r.person_a), b = pos.get(r.person_b);
    if (a && b && a.y === b.y) edges.push({ key: r.id, kind: 'spouse', d: `M${Math.min(a.x, b.x)} ${a.y}H${Math.max(a.x, b.x)}` });
  }
  for (const n of nodes) {
    const ps = parentsOf(n.id, live).map((p) => pos.get(p)).filter((p): p is LayoutNode => !!p && p.y < n.y);
    if (!ps.length) continue;
    const sx = ps.reduce((s, p) => s + p.x, 0) / ps.length;
    const sy = ps[0].y;
    const mid = (sy + n.y) / 2;
    edges.push({ key: `c-${n.id}`, kind: 'child', d: `M${sx} ${sy}V${mid}H${n.x}V${n.y}` });
  }

  return {
    nodes,
    edges,
    width: PAD * 2 + (widest - 1) * NODE_GAP_X,
    height: PAD * 2 + (gens.length - 1) * NODE_GAP_Y,
    unlinked: personIds.filter((id) => !gen.has(id)),
  };
}
