import NetInfo from '@react-native-community/netinfo';
import { AppState } from 'react-native';
import { newId, setChangeListener, useStore } from './store';
import { supabase } from './supabase';
import { isNetworkError, MAX_ATTEMPTS, mergeRows, newestStamp, pendingIds } from './syncCore';
import type { Change, Role, TableName } from './types';

const TABLES: TableName[] = ['people', 'relationships', 'records'];
let running: Promise<void> | null = null;
let again = false;

/** Sends queued changes, then pulls everything changed on the server since the last pull. Safe to call often. */
export function syncNow(): Promise<void> {
  if (running) { again = true; return running; }
  running = (async () => {
    try {
      do { again = false; await syncOnce(); } while (again);
    } finally { running = null; }
  })();
  return running;
}

async function syncOnce() {
  const st = useStore.getState();
  if (st.mode !== 'cloud' || !supabase || !st.treeId) return;
  const net = await NetInfo.fetch();
  if (net.isConnected === false) { st._patch({ syncStatus: 'offline' }); return; }
  st._patch({ syncStatus: 'syncing', syncError: null });

  try {
    await push();
    await pull();
    const left = useStore.getState().outbox.filter((c) => c.error);
    useStore.getState()._patch({
      syncStatus: left.length ? 'error' : 'idle',
      syncError: left.length ? `${left.length} change${left.length > 1 ? 's' : ''} could not be saved: ${left[0].error}` : null,
      lastSyncedAt: new Date().toISOString(),
    });
  } catch (e) {
    useStore.getState()._patch(isNetworkError(e) ? { syncStatus: 'offline' } : { syncStatus: 'error', syncError: String((e as Error).message ?? e) });
  }
}

/** The server sets updated_at and created_by itself; send everything else. */
function toServer(table: TableName, row: Change['row']) {
  const { updated_at: _serverSets, ...rest } = row as unknown as Record<string, unknown>;
  return rest;
}

async function push() {
  const queue = [...useStore.getState().outbox].filter((c) => c.attempts < MAX_ATTEMPTS);
  // People first, so relationships and records never point at a person the server has not seen.
  queue.sort((a, b) => TABLES.indexOf(a.table) - TABLES.indexOf(b.table));
  for (const ch of queue) {
    const { error } = await supabase!.from(ch.table).upsert(toServer(ch.table, ch.row));
    if (error && isNetworkError(error)) throw error;
    const s = useStore.getState();
    if (!error) {
      // Drop the change unless a newer edit to the same row arrived while it was in flight.
      s._patch({ outbox: s.outbox.filter((c) => c.id !== ch.id) });
    } else {
      s._patch({ outbox: s.outbox.map((c) => (c.id === ch.id ? { ...c, attempts: c.attempts + 1, error: error.message } : c)) });
    }
  }
}

async function pull() {
  const s0 = useStore.getState();
  const since = s0.lastPulledAt;
  const results = await Promise.all(
    TABLES.map(async (t) => {
      let q = supabase!.from(t).select('*').eq('tree_id', s0.treeId!).order('updated_at', { ascending: true }).limit(5000);
      if (since) q = q.gte('updated_at', since);
      const { data, error } = await q;
      if (error) throw error;
      return [t, data ?? []] as const;
    }),
  );
  const s = useStore.getState();
  const patch: Record<string, unknown> = {};
  let stamp = s.lastPulledAt;
  for (const [t, rows] of results) {
    patch[t] = mergeRows(s[t] as Record<string, { id: string; updated_at: string }>, rows as { id: string; updated_at: string }[], pendingIds(s.outbox, t));
    stamp = newestStamp(stamp, rows as { updated_at: string }[]);
  }
  s._patch({ ...patch, lastPulledAt: stamp });

  // Who is in the family circle, with their names.
  const { data: mem } = await supabase!.from('tree_members').select('tree_id,user_id,role').eq('tree_id', s.treeId!);
  if (mem) {
    const ids = mem.map((m) => m.user_id);
    const { data: profs } = await supabase!.from('profiles').select('id,display_name').in('id', ids);
    const names = new Map((profs ?? []).map((p) => [p.id, p.display_name as string | null]));
    useStore.getState()._patch({ members: mem.map((m) => ({ ...m, role: m.role as Role, display_name: names.get(m.user_id) ?? null })) });
  }

  // Find "me" in the tree if not known yet.
  const after = useStore.getState();
  if (!after.selfId) {
    const me = Object.values(after.people).find((p) => p.linked_user_id === after.userId && !p.deleted_at);
    if (me) after.setSelf(me.id);
  }
}

/**
 * After sign-in: finds the user's family tree, or creates one on first sign-in, then syncs.
 * Returns whether the user still needs to add themselves to the tree.
 */
export async function bootstrapCloud(userId: string, email: string | null): Promise<{ needsSelf: boolean }> {
  const st = useStore.getState();
  st.startCloud(userId, email);
  const { data: mine, error } = await supabase!.from('tree_members').select('tree_id,role,trees(name)').eq('user_id', userId).order('joined_at');
  if (error) throw error;
  if (mine && mine.length) {
    const m = mine[0] as unknown as { tree_id: string; role: Role; trees: { name: string } | null };
    useStore.getState().setTree(m.tree_id, m.trees?.name ?? 'My family', m.role);
  } else {
    const id = newId();
    const { error: e2 } = await supabase!.from('trees').insert({ id, name: 'My family', owner_id: userId });
    if (e2) throw e2;
    useStore.getState().setTree(id, 'My family', 'owner');
  }
  await syncNow();
  return { needsSelf: !useStore.getState().selfId };
}

let started = false;
/** Wires up automatic syncing: after edits (debounced), on reconnect and when the app returns to the foreground. */
export function startAutoSync() {
  if (started) return;
  started = true;
  let t: ReturnType<typeof setTimeout> | null = null;
  setChangeListener(() => {
    if (t) clearTimeout(t);
    t = setTimeout(() => void syncNow(), 1200);
  });
  NetInfo.addEventListener((n) => { if (n.isConnected) void syncNow(); });
  AppState.addEventListener('change', (a) => { if (a === 'active') void syncNow(); });
}
