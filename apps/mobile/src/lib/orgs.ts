import * as DocumentPicker from 'expo-document-picker';
import { Platform } from 'react-native';
import { makeCode } from './circle';
import { useStore } from './store';
import { supabase } from './supabase';

export type OrgType = 'corporate' | 'social' | 'ngo' | 'government';
export type OrgRole = 'owner' | 'editor' | 'contributor';
export type VerifyStatus = 'unverified' | 'pending' | 'verified' | 'declined';
export interface Org { id: string; name: string; type: OrgType; about: string; city: string | null; founded_year: number | null; website: string | null; reg_number: string | null; official_email: string | null; contact_role: string | null; proof_note: string | null; proof_path: string | null; verification_status: VerifyStatus; verification_note: string | null; created_at: string }
export interface OrgPost { id: string; org_id: string; kind: 'memorable_date' | 'milestone' | 'announcement'; title: string; body: string; event_date: string | null; subjects: string[]; status: 'draft' | 'published'; history_entry_id: string | null; created_at: string }
export interface OrgMember { org_id: string; user_id: string; role: OrgRole; display_name: string | null }

export const ORG_TYPES: { id: OrgType; label: string; sub: string; proof: string; icon: 'bank' | 'users' | 'heart' | 'flag' }[] = [
  { id: 'corporate', label: 'Corporate', sub: 'Companies and businesses', proof: 'CAC RC number and certificate of incorporation', icon: 'bank' },
  { id: 'social', label: 'Social', sub: 'Clubs, associations, alumni and age grades', proof: 'A letter on your letterhead and the names of two officers', icon: 'users' },
  { id: 'ngo', label: 'NGO', sub: 'Non-profits, foundations and charities', proof: 'CAC trustees (IT) number and certificate', icon: 'heart' },
  { id: 'government', label: 'Government', sub: 'Ministries, agencies and councils', proof: 'An official .gov.ng email address', icon: 'flag' },
];
export const typeLabel = (t: OrgType) => ORG_TYPES.find((x) => x.id === t)?.label ?? t;
export const ROLE_LABEL: Record<OrgRole, string> = { owner: 'Owner', editor: 'Editor', contributor: 'Contributor' };

const SAMPLE: Org = { id: 'sample-org', name: 'Okoro & Sons Ltd (sample)', type: 'corporate', about: 'A family trading house that has sold textiles at Onitsha Main Market for three generations.', city: 'Onitsha', founded_year: 1961, website: null, reg_number: null, official_email: null, contact_role: null, proof_note: null, proof_path: null, verification_status: 'verified', verification_note: null, created_at: '2026-11-01T00:00:00Z' };
const SAMPLE_POSTS: OrgPost[] = [
  { id: 'sp1', org_id: 'sample-org', kind: 'memorable_date', title: 'First shop opens at Onitsha Main Market', body: 'Chief Okoro opened a single stall selling wax prints.', event_date: '1961-03-04', subjects: ['economy'], status: 'published', history_entry_id: null, created_at: '2026-11-01T00:00:00Z' },
  { id: 'sp2', org_id: 'sample-org', kind: 'milestone', title: 'Second branch opens in Aba', body: '', event_date: '1975', subjects: ['economy'], status: 'published', history_entry_id: null, created_at: '2026-11-01T00:00:00Z' },
  { id: 'sp3', org_id: 'sample-org', kind: 'memorable_date', title: 'Fiftieth anniversary', body: 'Three generations of the family in the business.', event_date: '2011-03-04', subjects: ['culture'], status: 'published', history_entry_id: null, created_at: '2026-11-01T00:00:00Z' },
];

const cloud = () => (useStore.getState().mode === 'cloud' && supabase ? supabase : null);
const need = () => { const sb = cloud(); if (!sb) throw new Error(NEEDS_ACCOUNT); return sb; };
const friendly = (e: { message: string }) => new Error(e.message.replace(/^.*?ERROR:\s*/, ''));
export const NEEDS_ACCOUNT = 'Organization pages need an account. In the sample family you can see how they look, but nothing is saved.';

export async function directory(search = ''): Promise<Org[]> {
  const sb = cloud();
  if (!sb) return [SAMPLE].filter((o) => o.name.toLowerCase().includes(search.toLowerCase()));
  let q = sb.from('organizations').select('*').eq('verification_status', 'verified');
  const s = search.replace(/[,().%*\\]/g, ' ').trim();
  if (s) q = q.ilike('name', `%${s}%`);
  const { data, error } = await q.order('name').limit(100);
  if (error) throw friendly(error);
  return data as Org[];
}

export async function myOrgs(): Promise<(Org & { role: OrgRole })[]> {
  const sb = cloud();
  const uid = useStore.getState().userId;
  if (!sb || !uid) return [];
  const { data, error } = await sb.from('org_members').select('role, organizations(*)').eq('user_id', uid);
  if (error) throw friendly(error);
  return (data as unknown as { role: OrgRole; organizations: Org }[]).map((r) => ({ ...r.organizations, role: r.role }));
}

export async function getOrg(id: string) {
  const sb = cloud();
  if (!sb) return id === SAMPLE.id ? { org: SAMPLE, posts: SAMPLE_POSTS, role: null as OrgRole | null, followers: 1240, following: false } : null;
  const uid = useStore.getState().userId!;
  const [{ data: org }, { data: posts }, { data: mem }, { data: followers }, { data: fol }] = await Promise.all([
    sb.from('organizations').select('*').eq('id', id).maybeSingle(),
    sb.from('org_posts').select('*').eq('org_id', id).order('event_date', { ascending: true }),
    sb.from('org_members').select('role').eq('org_id', id).eq('user_id', uid).maybeSingle(),
    sb.rpc('org_follower_count', { o: id }),
    sb.from('org_follows').select('org_id').eq('org_id', id).eq('user_id', uid).maybeSingle(),
  ]);
  if (!org) return null;
  return { org: org as Org, posts: (posts ?? []) as OrgPost[], role: (mem?.role ?? null) as OrgRole | null, followers: (followers as number) ?? 0, following: !!fol };
}

export async function createOrg(o: Pick<Org, 'name' | 'type' | 'about' | 'city' | 'founded_year' | 'website'>): Promise<string> {
  const { data, error } = await need().from('organizations').insert(o).select('id').single();
  if (error) throw friendly(error);
  return (data as { id: string }).id;
}
export async function updateOrg(id: string, patch: Partial<Org>) {
  const { error } = await need().from('organizations').update(patch).eq('id', id);
  if (error) throw friendly(error);
}

/** Lets the owner pick a PDF or photo of their proof document and uploads it privately. */
export async function uploadProof(orgId: string): Promise<string | null> {
  const sb = need();
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], copyToCacheDirectory: true, multiple: false });
  if (res.canceled || !res.assets?.length) return null;
  const a = res.assets[0];
  if (a.size && a.size > 10 * 1024 * 1024) throw new Error('That file is larger than 10 MB.');
  const ext = (a.name.split('.').pop() ?? 'pdf').toLowerCase().slice(0, 5);
  const path = `${orgId}/proof-${Date.now()}.${ext}`;
  const body = Platform.OS === 'web' && a.file ? await a.file.arrayBuffer() : await (await fetch(a.uri)).arrayBuffer();
  const { error } = await sb.storage.from('org-proofs').upload(path, body, { contentType: a.mimeType ?? 'application/octet-stream' });
  if (error) throw friendly(error);
  await updateOrg(orgId, { proof_path: path });
  return a.name;
}
export async function proofLink(path: string): Promise<string | null> {
  const { data } = await need().storage.from('org-proofs').createSignedUrl(path, 600);
  return data?.signedUrl ?? null;
}

export async function savePost(p: Partial<OrgPost> & { org_id: string }): Promise<string> {
  const sb = need();
  const row = { org_id: p.org_id, kind: p.kind, title: p.title, body: p.body, event_date: p.event_date, subjects: p.subjects, status: p.status };
  const res = p.id ? await sb.from('org_posts').update(row).eq('id', p.id).select('id').single() : await sb.from('org_posts').insert(row).select('id').single();
  if (res.error) throw friendly(res.error);
  return (res.data as { id: string }).id;
}
export async function deletePost(id: string) { const { error } = await need().from('org_posts').delete().eq('id', id); if (error) throw friendly(error); }
export async function suggestPost(id: string) { const { error } = await need().rpc('suggest_org_post', { post: id }); if (error) throw friendly(error); }

export async function setFollow(orgId: string, on: boolean) {
  const sb = need();
  const { error } = on ? await sb.from('org_follows').insert({ org_id: orgId }) : await sb.from('org_follows').delete().eq('org_id', orgId).eq('user_id', useStore.getState().userId!);
  if (error) throw friendly(error);
}

export async function team(orgId: string): Promise<OrgMember[]> {
  const { data, error } = await need().from('org_members').select('*').eq('org_id', orgId).order('joined_at');
  if (error) throw friendly(error);
  return data as OrgMember[];
}
export async function setTeamRole(orgId: string, userId: string, role: OrgRole) { const { error } = await need().from('org_members').update({ role }).eq('org_id', orgId).eq('user_id', userId); if (error) throw friendly(error); }
export async function removeTeamMember(orgId: string, userId: string) { const { error } = await need().from('org_members').delete().eq('org_id', orgId).eq('user_id', userId); if (error) throw friendly(error); }
export async function teamInvite(orgId: string, role: Exclude<OrgRole, 'owner'>): Promise<string> {
  const sb = need();
  for (let i = 0; i < 3; i++) {
    const code = makeCode();
    const { error } = await sb.from('org_invites').insert({ org_id: orgId, code, role });
    if (!error) return code;
    if (!/duplicate/.test(error.message)) throw friendly(error);
  }
  throw new Error('Could not make a code. Try again.');
}
export async function joinTeam(code: string): Promise<string> {
  const { data, error } = await need().rpc('accept_org_invite', { invite_code: code });
  if (error) throw friendly(error);
  return data as string;
}

// ---- Admin ----
export async function pendingOrgs(): Promise<Org[]> {
  const sb = cloud();
  if (!sb) return [];
  const { data } = await sb.from('organizations').select('*').eq('verification_status', 'pending').order('updated_at');
  return (data ?? []) as Org[];
}
export async function verifyOrg(id: string, decision: 'verified' | 'declined' | 'unverified', note: string | null) {
  const { error } = await need().rpc('verify_org', { o: id, decision, note });
  if (error) throw friendly(error);
}
