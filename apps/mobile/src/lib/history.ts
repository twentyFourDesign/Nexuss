import { HISTORY_TIMELINES } from './historyData';
import { SAMPLE_HISTORY } from './sampleHistory';
import { byDate, headlineOrder, matchEntry, safeSearch, type EntryFilter } from './historyFilter';
import { useStore } from './store';
import { supabase } from './supabase';
import type { HistoryEntry, HistoryTimeline, Source } from './types';

const cloud = () => (useStore.getState().mode === 'cloud' && supabase ? supabase : null);
const friendly = (e: { message: string }) => new Error(e.message.replace(/^.*?ERROR:\s*/, ''));
export const NEEDS_ACCOUNT = 'Suggesting entries needs an account. In the sample family you can see how it works, but nothing is sent.';

export async function listEntries(f: EntryFilter = {}, limit = 200): Promise<HistoryEntry[]> {
  const sb = cloud();
  if (!sb) return SAMPLE_HISTORY.filter((e) => matchEntry(e, f)).sort(byDate).slice(0, limit);
  let q = sb.from('history_entries').select('*').eq('status', 'approved');
  if (f.category) q = q.eq('category', f.category);
  if (f.subject) q = q.contains('subjects', [f.subject]);
  if (f.from) q = q.gte('year', f.from);
  if (f.to) q = q.lte('year', f.to);
  if (f.month) q = q.eq('month', f.month);
  if (f.day) q = q.eq('day', f.day);
  if (f.featured) q = q.eq('featured', true);
  if (f.timeline) q = q.contains('timelines', [f.timeline]);
  const s = f.q ? safeSearch(f.q) : '';
  if (s) q = q.or(`title.ilike.%${s}%,body.ilike.%${s}%,place.ilike.%${s}%`);
  const { data, error } = await q.order('year').order('month').order('day').limit(limit);
  if (error) throw friendly(error);
  return data as HistoryEntry[];
}

export async function getEntry(id: string): Promise<HistoryEntry | null> {
  const sb = cloud();
  if (!sb) return SAMPLE_HISTORY.find((e) => e.id === id) ?? null;
  const { data, error } = await sb.from('history_entries').select('*').eq('id', id).maybeSingle();
  if (error) throw friendly(error);
  return data as HistoryEntry | null;
}

/** Entries on this day of the year, the headline first (see headlineOrder). */
export const onThisDay = async (month: number, day: number) => headlineOrder(await listEntries({ month, day }));

export interface TimelineSummary extends HistoryTimeline { count: number }

/** The named timelines, in order, each with how many approved entries it holds. */
export async function listTimelines(): Promise<TimelineSummary[]> {
  const sb = cloud();
  if (!sb) return HISTORY_TIMELINES.map((t) => ({ ...t, count: SAMPLE_HISTORY.filter((e) => matchEntry(e, { timeline: t.id })).length }));
  const [tl, rows] = await Promise.all([
    sb.from('history_timelines').select('*').order('sort'),
    sb.from('history_entries').select('timelines').eq('status', 'approved').neq('timelines', '{}'),
  ]);
  if (tl.error) throw friendly(tl.error);
  const counts: Record<string, number> = {};
  for (const r of (rows.data ?? []) as { timelines: string[] }[]) for (const id of r.timelines ?? []) counts[id] = (counts[id] ?? 0) + 1;
  return (tl.data as HistoryTimeline[]).map((t) => ({ ...t, count: counts[t.id] ?? 0 }));
}

export async function getTimeline(id: string): Promise<{ timeline: HistoryTimeline | null; entries: HistoryEntry[] }> {
  const sb = cloud();
  const [timeline, entries] = await Promise.all([
    sb ? sb.from('history_timelines').select('*').eq('id', id).maybeSingle().then((r) => r.data as HistoryTimeline | null) : Promise.resolve(HISTORY_TIMELINES.find((t) => t.id === id) ?? null),
    listEntries({ timeline: id }),
  ]);
  return { timeline, entries };
}

export async function categoryCounts(): Promise<Record<string, number>> {
  const sb = cloud();
  const rows = sb ? ((await sb.from('history_entries').select('category').eq('status', 'approved')).data ?? []) : SAMPLE_HISTORY;
  const out: Record<string, number> = {};
  for (const r of rows as { category: string }[]) out[r.category] = (out[r.category] ?? 0) + 1;
  return out;
}

export async function recentEntries(limit = 5): Promise<HistoryEntry[]> {
  const sb = cloud();
  if (!sb) return [...SAMPLE_HISTORY].reverse().slice(0, limit);
  const { data } = await sb.from('history_entries').select('*').eq('status', 'approved').order('published_at', { ascending: false }).limit(limit);
  return (data ?? []) as HistoryEntry[];
}

export interface EntryDraft { title: string; body: string; event_date: string | null; place: string | null; category: string; subjects: string[]; sources: Source[]; recurring: boolean; featured?: boolean }

/** Saves a suggestion (or, for admins, publishes directly). With `id`, updates and resubmits. */
export async function saveEntry(d: EntryDraft, id?: string, publish = false): Promise<string> {
  const sb = cloud();
  if (!sb) throw new Error(NEEDS_ACCOUNT);
  const row = { ...d, ...(publish ? { status: 'approved' } : {}) };
  const res = id ? await sb.from('history_entries').update(row).eq('id', id).select('id').single() : await sb.from('history_entries').insert(row).select('id').single();
  if (res.error) throw friendly(res.error);
  return (res.data as { id: string }).id;
}

export async function mySubmissions(): Promise<HistoryEntry[]> {
  const sb = cloud();
  const uid = useStore.getState().userId;
  if (!sb || !uid) return [];
  const { data, error } = await sb.from('history_entries').select('*').eq('submitted_by', uid).order('created_at', { ascending: false });
  if (error) throw friendly(error);
  return data as HistoryEntry[];
}

// ---- Admin ----
export async function reviewQueue(): Promise<HistoryEntry[]> {
  const sb = cloud();
  if (!sb) return [];
  const { data, error } = await sb.from('history_entries').select('*').eq('status', 'pending').order('created_at');
  if (error) throw friendly(error);
  return data as HistoryEntry[];
}
export async function review(id: string, decision: 'approved' | 'changes' | 'declined', note: string | null) {
  const { error } = await cloud()!.rpc('review_history_entry', { entry: id, decision, note });
  if (error) throw friendly(error);
}
export async function setFeatured(id: string, featured: boolean) {
  const { error } = await cloud()!.from('history_entries').update({ featured }).eq('id', id);
  if (error) throw friendly(error);
}

export interface Report { id: string; target_type: 'post' | 'comment' | 'entry'; target_id: string; reason: string; created_at: string }
export async function openReports(): Promise<Report[]> {
  const sb = cloud();
  if (!sb) return [];
  const { data } = await sb.from('reports').select('*').eq('status', 'open').order('created_at');
  return (data ?? []) as Report[];
}
export async function resolveReport(id: string, removeTarget?: Report) {
  const sb = cloud()!;
  if (removeTarget?.target_type === 'post') await sb.from('public_posts').update({ status: 'removed' }).eq('id', removeTarget.target_id);
  if (removeTarget?.target_type === 'comment') await sb.from('post_comments').update({ deleted_at: new Date().toISOString() }).eq('id', removeTarget.target_id);
  const { error } = await sb.from('reports').update({ status: 'resolved' }).eq('id', id);
  if (error) throw friendly(error);
}
