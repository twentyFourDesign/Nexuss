import { getRandomBytes } from 'expo-crypto';
import { useStore } from './store';
import { supabase } from './supabase';
import { refreshTrees, switchTree, syncNow } from './sync';
import type { Role } from './types';

// No 0/O or 1/I, so codes read clearly over the phone.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function makeCode(): string {
  const b = getRandomBytes(8);
  return Array.from(b, (x) => ALPHABET[x % ALPHABET.length]).join('');
}

export interface Invite { id: string; code: string; role: Role; note: string | null; expires_at: string; uses: number; max_uses: number; revoked_at: string | null }

export const inviteMessage = (treeName: string, code: string) =>
  `Join our family tree "${treeName}" on Nexuss. Open the app, choose "Join a family tree" and enter code ${code}. Or visit https://nexussapp.com/join?code=${code}`;

const need = () => { if (!supabase) throw new Error('Sign in to invite relatives.'); return supabase; };
const friendly = (e: { message: string }) => new Error(e.message.replace(/^.*?ERROR:\s*/, ''));

export async function createInvite(role: Exclude<Role, 'owner'>, note: string | null): Promise<Invite> {
  const sb = need();
  const treeId = useStore.getState().treeId!;
  for (let i = 0; i < 3; i++) {
    const { data, error } = await sb.from('tree_invites').insert({ tree_id: treeId, code: makeCode(), role, note }).select().single();
    if (!error) return data as Invite;
    if (!/duplicate/.test(error.message)) throw friendly(error);
  }
  throw new Error('Could not make a code. Try again.');
}

export async function listInvites(): Promise<Invite[]> {
  const { data, error } = await need().from('tree_invites').select('*').eq('tree_id', useStore.getState().treeId!).is('revoked_at', null).order('created_at', { ascending: false });
  if (error) throw friendly(error);
  return (data as Invite[]).filter((i) => new Date(i.expires_at) > new Date() && i.uses < i.max_uses);
}

export async function revokeInvite(id: string) {
  const { error } = await need().from('tree_invites').update({ revoked_at: new Date().toISOString() }).eq('id', id);
  if (error) throw friendly(error);
}

export async function previewInvite(code: string) {
  const { data, error } = await need().rpc('preview_invite', { invite_code: code });
  if (error) throw friendly(error);
  return (data as { tree_name: string; role: Role; invited_by: string | null; valid: boolean }[])[0] ?? null;
}

export async function acceptInvite(code: string) {
  const { data, error } = await need().rpc('accept_invite', { invite_code: code });
  if (error) throw friendly(error);
  await refreshTrees();
  await switchTree(data as string);
}

export async function setMemberRole(userId: string, role: Role) {
  const { error } = await need().from('tree_members').update({ role }).eq('tree_id', useStore.getState().treeId!).eq('user_id', userId);
  if (error) throw friendly(error);
  await syncNow();
}

export async function removeMember(userId: string) {
  const { error } = await need().from('tree_members').delete().eq('tree_id', useStore.getState().treeId!).eq('user_id', userId);
  if (error) throw friendly(error);
  await syncNow();
}

/** "This is me": links the signed-in user to an existing person in the tree. */
export async function claimPerson(personId: string) {
  const st = useStore.getState();
  if (st.mode === 'cloud') {
    const { error } = await need().rpc('claim_person', { person: personId });
    if (error) throw friendly(error);
    await syncNow();
  }
  useStore.getState().setSelf(personId);
}
