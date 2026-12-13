import { describe, expect, it } from 'vitest';
import { composeDate, formatDate, isValidPartialDate, lifespan, dateSortKey } from '../dates';
import { relationshipProblem, siblingsOf, connected } from '../family';
import { layoutTree } from '../treeLayout';
import { enqueue, mergeRows, pendingIds, newestStamp, isNetworkError } from '../syncCore';
import type { Relationship, Person } from '../types';
import { hideLivingNames } from '../privacy';
import { aliveIn, familyDatesOn } from '../familyDates';
import { byYear, headlineOrder, matchEntry } from '../historyFilter';
import { HISTORY_TIMELINES } from '../historyData';
import { SAMPLE_HISTORY } from '../sampleHistory';

const rel = (id: string, kind: 'parent' | 'spouse', a: string, b: string, deleted = false): Relationship => ({
  id, kind, person_a: a, person_b: b, tree_id: 't', created_by: null, updated_at: '2026-01-01', deleted_at: deleted ? '2026-01-02' : null,
});

describe('dates', () => {
  it('accepts partial dates and rejects impossible ones', () => {
    expect(isValidPartialDate('1960')).toBe(true);
    expect(isValidPartialDate('1960-10')).toBe(true);
    expect(isValidPartialDate('1960-10-01')).toBe(true);
    expect(isValidPartialDate('1961-02-29')).toBe(false);
    expect(isValidPartialDate('1960-02-29')).toBe(true);
    expect(isValidPartialDate('1960-13')).toBe(false);
    expect(isValidPartialDate('60')).toBe(false);
  });
  it('composes from inputs', () => {
    expect(composeDate('', null, '')).toBeNull();
    expect(composeDate('', null, '1931')).toBe('1931');
    expect(composeDate('', 10, '1960')).toBe('1960-10');
    expect(composeDate('1', 10, '1960')).toBe('1960-10-01');
    expect(composeDate('31', 2, '1960')).toBeUndefined();
    expect(composeDate('5', null, '1960')).toBeUndefined();
    expect(composeDate('', 3, '')).toBeUndefined();
  });
  it('formats', () => {
    expect(formatDate('1960-10-01')).toBe('1 October 1960');
    expect(formatDate('1960-10')).toBe('October 1960');
    expect(lifespan('1931', '2004', false)).toBe('1931 to 2004');
    expect(lifespan('1988-05', null, true)).toBe('Born 1988');
    expect(dateSortKey('1960') < dateSortKey('1960-01-02')).toBe(true);
  });
});

describe('family rules', () => {
  const rels = [rel('1', 'parent', 'gp', 'dad'), rel('2', 'parent', 'dad', 'me'), rel('3', 'parent', 'dad', 'sis'), rel('4', 'parent', 'mum', 'me')];
  it('finds siblings', () => expect(siblingsOf('me', rels)).toEqual(['sis']));
  it('blocks loops, duplicates and a third parent', () => {
    expect(relationshipProblem('parent', 'me', 'gp', rels)).toMatch(/ancestor/);
    expect(relationshipProblem('parent', 'dad', 'me', rels)).toMatch(/already/);
    expect(relationshipProblem('parent', 'x', 'me', rels)).toMatch(/two parents/);
    expect(relationshipProblem('spouse', 'me', 'me', rels)).toMatch(/themselves/);
    expect(relationshipProblem('spouse', 'dad', 'mum', rels)).toBeNull();
  });
  it('ignores deleted links', () => {
    expect(connected('me', [rel('9', 'parent', 'a', 'me', true)]).has('a')).toBe(false);
  });
});

describe('tree layout', () => {
  const rels = [
    rel('s1', 'spouse', 'gp', 'gm'), rel('p1', 'parent', 'gp', 'dad'), rel('p2', 'parent', 'gm', 'dad'),
    rel('s2', 'spouse', 'dad', 'mum'), rel('p3', 'parent', 'dad', 'me'), rel('p4', 'parent', 'mum', 'me'),
    rel('p5', 'parent', 'dad', 'sis'), rel('p6', 'parent', 'mum', 'sis'),
  ];
  const ids = ['me', 'dad', 'mum', 'gp', 'gm', 'sis', 'stranger'];
  const L = layoutTree(ids, rels, 'me');
  const at = (id: string) => L.nodes.find((n) => n.id === id)!;
  it('puts ancestors above and descendants below', () => {
    expect(at('gp').y).toBeLessThan(at('dad').y);
    expect(at('dad').y).toBeLessThan(at('me').y);
    expect(at('me').y).toBe(at('sis').y);
    expect(at('dad').y).toBe(at('mum').y);
  });
  it('keeps partners next to each other', () => {
    expect(Math.abs(at('dad').x - at('mum').x)).toBe(120);
    expect(Math.abs(at('gp').x - at('gm').x)).toBe(120);
  });
  it('keeps brothers and sisters together, with in-laws outside', () => {
    const r2 = [...rels, rel('u1', 'parent', 'gp', 'uncle'), rel('u2', 'parent', 'gm', 'uncle')];
    const L2 = layoutTree([...ids, 'uncle'], r2, 'me');
    const x = (id: string) => L2.nodes.find((n) => n.id === id)!.x;
    const between = (v: number, a: number, b: number) => v > Math.min(a, b) && v < Math.max(a, b);
    expect(between(x('mum'), x('dad'), x('uncle'))).toBe(false);
    expect(Math.abs(x('dad') - x('mum'))).toBe(120);
  });
  it('reports people with no link', () => expect(L.unlinked).toEqual(['stranger']));
  it('draws one line per child and per couple', () => {
    expect(L.edges.filter((e) => e.kind === 'child')).toHaveLength(3);
    expect(L.edges.filter((e) => e.kind === 'spouse')).toHaveLength(2);
  });
  it('handles an empty tree', () => expect(layoutTree([], [], null).nodes).toEqual([]));
});

describe('sync rules', () => {
  const p = (id: string, updated: string, name = 'A') => ({ id, updated_at: updated, given_name: name }) as unknown as Person;
  it('keeps only the latest change per row', () => {
    let ob = enqueue([], 'people', p('a', '1', 'A'), 'c1', 't1');
    ob = enqueue(ob, 'people', p('b', '1'), 'c2', 't2');
    ob = enqueue(ob, 'people', p('a', '2', 'B'), 'c3', 't3');
    expect(ob.map((c) => c.id)).toEqual(['c2', 'c3']);
    expect((ob[1].row as Person).given_name).toBe('B');
  });
  it('does not let the server overwrite unsent edits', () => {
    const local = { a: p('a', '2026-01-05', 'Local'), b: p('b', '2026-01-01', 'Old') };
    const out = mergeRows(local, [p('a', '2026-01-09', 'Server'), p('b', '2026-01-03', 'New'), p('c', '2026-01-02', 'C')], new Set(['a']));
    expect(out.a.given_name).toBe('Local');
    expect(out.b.given_name).toBe('New');
    expect(out.c.given_name).toBe('C');
    expect(pendingIds(enqueue([], 'records', p('z', '1') as never, 'x', 't'), 'records').has('z')).toBe(true);
  });
  it('tracks the newest stamp and spots network errors', () => {
    expect(newestStamp(null, [{ updated_at: '2026-01-02' }, { updated_at: '2026-01-05' }])).toBe('2026-01-05');
    expect(isNetworkError(new TypeError('Network request failed'))).toBe(true);
    expect(isNetworkError({ message: 'new row violates row-level security policy' })).toBe(false);
  });
});

describe('privacy', () => {
  const ppl = [
    { given_name: 'Adaeze', family_name: 'Okafor', is_living: true, other_names: null },
    { given_name: 'Lawrence', family_name: 'Okafor', is_living: false, other_names: null },
    { given_name: 'Obi', family_name: 'Okafor', is_living: true, other_names: null },
  ];
  it('replaces living names with initials and keeps the dead', () => {
    expect(hideLivingNames('Adaeze Okafor walked with Lawrence Okafor and Obi.', ppl)).toBe('A. O. walked with Lawrence Okafor and O. O..');
  });
  it('does not touch words that merely contain a name', () => {
    expect(hideLivingNames('Obinna came, not Obi.', ppl)).toBe('Obinna came, not O. O..');
  });
  it('keeps family names on their own', () => expect(hideLivingNames('The Okafor family', ppl)).toBe('The Okafor family'));
});

describe('memorable dates', () => {
  const p = (given: string, birth: string | null, death: string | null, living: boolean) =>
    ({ id: given, given_name: given, family_name: 'Okafor', birth_date: birth, death_date: death, is_living: living, deleted_at: null }) as unknown as Person;
  const fam = [p('Lawrence', '1931-01-15', '2004-06', false), p('Adaeze', '1988-05-21', null, true), p('Grace', '1936', '2011', false)];
  it('finds family births and deaths on a day', () => {
    expect(familyDatesOn(1, 15, fam).map((f) => f.person.given_name)).toEqual(['Lawrence']);
    expect(familyDatesOn(6, 1, fam)).toEqual([]); // month-only death dates never match a day
  });
  it('knows who was alive in a year', () => {
    expect(aliveIn(1970, fam).map((x) => x.given_name)).toEqual(['Lawrence', 'Grace']);
    expect(aliveIn(2010, fam).map((x) => x.given_name)).toEqual(['Adaeze', 'Grace']);
  });
  it('filters entries by subject, year range and day', () => {
    expect(SAMPLE_HISTORY.filter((e) => matchEntry(e, { month: 1, day: 15 })).map((e) => e.id).sort()).toEqual(['ng-1966-akintola-killed', 'ng-1966-coup', 'ng-1970-war-ends', 'ng-1977-festac-opens', 'ng-afrd']);
    expect(SAMPLE_HISTORY.filter((e) => matchEntry(e, { subject: 'war', from: 1960, to: 1970 })).map((e) => e.year)).toEqual([1967, 1967, 1967, 1968, 1968, 1968, 1970]);
    expect(SAMPLE_HISTORY.filter((e) => matchEntry(e, { q: 'abuja' })).some((e) => e.id === 'ng-1991-abuja')).toBe(true);
  });
  it('picks a featured or big event as the day\'s headline', () => {
    const jan15 = headlineOrder(SAMPLE_HISTORY.filter((e) => matchEntry(e, { month: 1, day: 15 })));
    expect(jan15[0].id).toBe('ng-1970-war-ends');
    expect(jan15.at(-1)?.recurring).toBe(true);
    const oct1 = headlineOrder(SAMPLE_HISTORY.filter((e) => matchEntry(e, { month: 10, day: 1 })));
    expect(oct1[0].id).toBe('ng-1960-independence');
  });

  it('filters and orders a named timeline', () => {
    const ige = SAMPLE_HISTORY.filter((e) => matchEntry(e, { timeline: 'bola-ige' }));
    expect(ige.map((e) => e.id)).toContain('ng-2001-ige-killed');
    const groups = byYear(ige);
    expect(groups[0].year).toBe(1930);
    expect(groups.map((g) => g.year)).toEqual([...groups.map((g) => g.year)].sort((a, b) => a - b));
    expect(HISTORY_TIMELINES.map((t) => t.id)).toEqual(expect.arrayContaining(['babangida-years', 'abacha-years', 'fourth-republic', 'political-killings', 'third-term']));
    for (const t of HISTORY_TIMELINES) expect(SAMPLE_HISTORY.filter((e) => e.timelines?.includes(t.id)).length).toBeGreaterThan(1);
  });
});

describe('history dataset', () => {
  it('is sourced, dated from 1900 and uses known subjects', () => {
    expect(SAMPLE_HISTORY.length).toBeGreaterThanOrEqual(100);
    for (const e of SAMPLE_HISTORY) {
      expect(e.sources.length).toBeGreaterThan(0);
      expect(e.sources.every((s) => s.url?.startsWith('https://'))).toBe(true);
      expect(e.year).toBeGreaterThanOrEqual(1900);
      expect(e.subjects.length).toBeGreaterThan(0);
    }
    expect(new Set(SAMPLE_HISTORY.map((e) => e.id)).size).toBe(SAMPLE_HISTORY.length);
  });
});

describe('history hints', () => {
  const person = (id: string, given: string, birth: string, place: string | null, death: string | null, living: boolean) =>
    ({ id, given_name: given, family_name: 'Okafor', birth_date: birth, birth_place: place, death_date: death, death_place: null, is_living: living, deleted_at: null }) as unknown as Person;
  it('prefers events in their own town, within their lifetime', async () => {
    const { historyHints } = await import('../hintRules');
    const fam = [person('l', 'Lawrence', '1931', 'Lagos', '2004', false), person('a', 'Adaeze', '1988', 'Lagos', null, true)];
    const hints = historyHints(fam, SAMPLE_HISTORY, 2);
    const law = hints.filter((h) => h.person.id === 'l');
    expect(law[0].entry.place).toBe('Lagos');
    expect(law.every((h) => (h.entry.year ?? 0) >= 1931 && (h.entry.year ?? 0) <= 2004)).toBe(true);
    expect(hints.filter((h) => h.person.id === 'a').every((h) => (h.entry.year ?? 0) >= 1988)).toBe(true);
    expect(hints.some((h) => h.entry.recurring)).toBe(false);
  });
});

describe('paystack webhook signatures', () => {
  const body = '{"event":"charge.success","data":{"reference":"NX-1"}}';
  const hmac = async (key: string, msg: string) => {
    const e = new TextEncoder();
    const k = await crypto.subtle.importKey('raw', e.encode(key), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign']);
    return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', k, e.encode(msg))), (b) => b.toString(16).padStart(2, '0')).join('');
  };
  const headers = (h: Record<string, string>) => ({ get: (n: string) => h[n.toLowerCase()] ?? null });
  it('accepts the current Paystack-Signature scheme and rejects stale or altered ones', async () => {
    const { verifyWebhook } = await import('../../../../../supabase/functions/_shared/paystack');
    const secret = 'whsec_test123';
    const t = 1_800_000_000;
    const sig = await hmac(secret, `${t}.${body}`);
    const h = headers({ 'paystack-signature': `t=${t},v1=whk_abc:${sig}` });
    expect(await verifyWebhook(body, h, { webhookSecret: secret }, t + 10)).toBe(true);
    expect(await verifyWebhook(body, h, { webhookSecret: secret }, t + 301)).toBe(false);
    expect(await verifyWebhook(body + ' ', h, { webhookSecret: secret }, t)).toBe(false);
    const rotated = headers({ 'paystack-signature': `t=${t},v1=whk_old:${'0'.repeat(128)},v1=whk_new:${sig}` });
    expect(await verifyWebhook(body, rotated, { webhookSecret: secret }, t)).toBe(true);
  });
  it('falls back to the older X-Paystack-Signature', async () => {
    const { verifyWebhook } = await import('../../../../../supabase/functions/_shared/paystack');
    const key = 'sk_test_abc';
    const good = headers({ 'x-paystack-signature': await hmac(key, body) });
    expect(await verifyWebhook(body, good, { secretKey: key })).toBe(true);
    expect(await verifyWebhook(body, headers({ 'x-paystack-signature': 'f'.repeat(128) }), { secretKey: key })).toBe(false);
    expect(await verifyWebhook(body, headers({}), { secretKey: key })).toBe(false);
  });
});

describe('cart', () => {
  it('totals match the server rules', async () => {
    const { cartTotals, DEMO_PRODUCTS, money } = await import('../shopRules');
    const cart = [{ product_id: 'poster', qty: 2, options: {} }, { product_id: 'book', qty: 1, options: {} }];
    const ng = cartTotals(cart, DEMO_PRODUCTS, 'NGN', 'Lagos');
    expect(ng.subtotal).toBe(2 * 1250000 + 3800000);
    expect(ng.fee).toBe(300000);
    expect(money(ng.total, 'NGN')).toBe('₦66,000');
    const plan = cartTotals([{ product_id: 'plan-plus', qty: 1, options: {} }], DEMO_PRODUCTS, 'USD', null);
    expect(plan.physical).toBe(false);
    expect(money(plan.total, 'USD')).toBe('$3.00');
  });
});
