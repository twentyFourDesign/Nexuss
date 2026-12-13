import { useStore } from './store';
import { supabase } from './supabase';

export interface Match { person_id: string; match_id: string; given_name: string; family_name: string; birth_year: number | null; birth_place: string | null; death_year: number | null; other_tree: string; score: number }
export interface ConnectRequest { id: string; from_tree: string; from_name: string | null; to_person: string; to_tree: string; message: string; status: 'pending' | 'accepted' | 'declined'; invite_code: string | null; created_at: string }

const cloud = () => (useStore.getState().mode === 'cloud' && supabase ? supabase : null);
const friendly = (e: { message: string }) => new Error(e.message.replace(/^.*?ERROR:\s*/, ''));

/** Possible matches in other families' trees (only families who allow it, only people who have died). */
export async function fetchMatches(): Promise<Match[]> {
  const st = useStore.getState();
  const sb = cloud();
  if (!sb) {
    const law = Object.values(st.people).find((p) => p.given_name === 'Lawrence' && !p.deleted_at);
    return law ? [{ person_id: law.id, match_id: 'sample-match', given_name: 'Lawrence', family_name: 'Okafor', birth_year: 1931, birth_place: 'Nsukka', death_year: 2004, other_tree: 'Okafor of Nsukka (sample)', score: 85 }] : [];
  }
  const { data, error } = await sb.rpc('find_matches', { tree: st.treeId });
  if (error) throw friendly(error);
  return data as Match[];
}

/** Saved and dismissed hints for this tree. */
export async function fetchHintStates(): Promise<Record<string, 'saved' | 'dismissed'>> {
  const st = useStore.getState();
  const sb = cloud();
  if (!sb) return st.hintStates;
  const { data } = await sb.from('hint_states').select('hint_key,status').eq('tree_id', st.treeId!);
  const out = Object.fromEntries((data ?? []).map((r) => [r.hint_key as string, r.status as 'saved' | 'dismissed']));
  st._patch({ hintStates: out });
  return out;
}

export async function setHintState(key: string, status: 'saved' | 'dismissed') {
  const st = useStore.getState();
  st._patch({ hintStates: { ...st.hintStates, [key]: status } });
  const sb = cloud();
  if (sb) {
    const { error } = await sb.from('hint_states').upsert({ tree_id: st.treeId, hint_key: key, status });
    if (error) throw friendly(error);
  }
}

export async function sendConnect(match: Match, message: string, fromName: string | null) {
  const sb = cloud();
  if (!sb) throw new Error('Asking another family to connect needs an account.');
  const { error } = await sb.from('connect_requests').insert({ from_tree: useStore.getState().treeId, to_person: match.match_id, message, from_name: fromName });
  if (error) throw friendly(error.message.includes('duplicate') ? { message: 'You already asked this family.' } : error);
}

export async function listRequests(): Promise<{ sent: ConnectRequest[]; received: ConnectRequest[] }> {
  const sb = cloud();
  const treeId = useStore.getState().treeId;
  if (!sb) return { sent: [], received: [] };
  const { data, error } = await sb.from('connect_requests').select('*').order('created_at', { ascending: false });
  if (error) throw friendly(error);
  const rows = data as ConnectRequest[];
  return { sent: rows.filter((r) => r.from_tree === treeId), received: rows.filter((r) => r.to_tree === treeId) };
}

export async function answerRequest(id: string, accept: boolean): Promise<string | null> {
  const { data, error } = await cloud()!.rpc('answer_connect_request', { request: id, accept });
  if (error) throw friendly(error);
  return data as string | null;
}

export async function getDiscovery(): Promise<boolean> {
  const sb = cloud();
  if (!sb) return false;
  const { data } = await sb.from('trees').select('allow_discovery').eq('id', useStore.getState().treeId!).single();
  return !!data?.allow_discovery;
}
export async function setDiscovery(on: boolean) {
  const { error } = await cloud()!.from('trees').update({ allow_discovery: on }).eq('id', useStore.getState().treeId!);
  if (error) throw friendly(error);
}
