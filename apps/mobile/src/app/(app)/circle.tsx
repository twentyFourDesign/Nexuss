import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import { ConfirmDelete } from '../../components/forms';
import { Banner, Button, Card, Chips, Field, Header, ListRow, Row, Screen, Section, T, Tag, Toggle } from '../../components/ui';
import { getDiscovery, setDiscovery } from '../../lib/hints';
import { createInvite, inviteMessage, listInvites, removeMember, revokeInvite, setMemberRole, type Invite } from '../../lib/circle';
import { useStore } from '../../lib/store';
import type { Role } from '../../lib/types';
import { color, font, radius } from '../../theme';

const ROLE: Record<Role, { label: string; what: string }> = {
  owner: { label: 'Owner', what: 'Everything, including inviting people and changing roles' },
  editor: { label: 'Editor', what: 'Add and change people, stories and photos' },
  viewer: { label: 'Viewer', what: 'See the tree and stories, without changing them' },
};

export default function Circle() {
  const { mode, role, members, userId, treeName } = useStore();
  const owner = role === 'owner';
  const cloud = mode === 'cloud';
  const [invites, setInvites] = useState<Invite[]>([]);
  const [newRole, setNewRole] = useState<'editor' | 'viewer'>('editor');
  const [note, setNote] = useState('');
  const [made, setMade] = useState<Invite | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);

  const [discover, setDiscover] = useState(false);
  useEffect(() => { if (cloud && owner) getDiscovery().then(setDiscover).catch(() => {}); }, [cloud, owner]);
  const load = () => { if (cloud && owner) listInvites().then(setInvites).catch((e) => setErr(e.message)); };
  useEffect(load, [cloud, owner]);

  const make = async () => {
    setBusy(true); setErr(null); setCopied(false);
    try { const inv = await createInvite(newRole, note.trim() || null); setMade(inv); setNote(''); load(); }
    catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  const share = (code: string) => Share.share({ message: inviteMessage(treeName, code) }).catch(() => {});
  const copy = async (code: string) => {
    try { await Clipboard.setStringAsync(inviteMessage(treeName, code)); setCopied(true); } catch { setErr('Could not copy. Select the code and copy it yourself.'); }
  };
  const act = async (fn: () => Promise<void>) => { setErr(null); try { await fn(); setEditing(null); } catch (e) { setErr((e as Error).message); } };

  return (
    <Screen>
      <Header back="Back" title="Family circle" sub={`Who can see and edit ${treeName}.`} />
      {err ? <Banner tone="red"><T v="body">{err}</T></Banner> : null}

      {owner ? (
        <Card style={{ borderColor: color.emerald }}>
          <T v="h3">Invite a relative</T>
          <T v="caption" style={{ marginBottom: 12 }}>They join with a code. Each code works once and lasts 14 days.</T>
          {!cloud ? (
            <Banner><T v="caption">Invites need an account. In the sample family you can see how this screen works, but no code is made.</T></Banner>
          ) : null}
          <Chips label="They can" value={newRole} onChange={setNewRole} options={[{ value: 'editor', label: 'Edit' }, { value: 'viewer', label: 'Only view' }]} />
          <Field label="Who is it for? (optional)" value={note} onChangeText={setNote} placeholder="Uncle Emeka" maxLength={120} />
          <Button title="Make an invite code" onPress={make} busy={busy} disabled={!cloud} />
          {made ? (
            <View style={{ marginTop: 14, padding: 14, borderRadius: radius.md, backgroundColor: color.emeraldTint, alignItems: 'center', gap: 8 }}>
              <T v="caption">Invite code{made.note ? ` for ${made.note}` : ''}</T>
              <T v="h1" style={{ letterSpacing: 6, fontFamily: font.bold, color: color.emerald }} >{made.code}</T>
              <Row gap={8} style={{ alignSelf: 'stretch' }}>
                <Button title="Share" icon="share" small onPress={() => share(made.code)} style={{ flex: 1 }} />
                <Button title={copied ? 'Copied' : 'Copy message'} kind="secondary" small onPress={() => copy(made.code)} style={{ flex: 1 }} />
              </Row>
            </View>
          ) : null}
        </Card>
      ) : null}

      <Section title={`Members (${members.length})`}>
        <Card style={{ paddingVertical: 4 }}>
          {members.map((m) => {
            const me = m.user_id === userId;
            return (
              <View key={m.user_id}>
                <ListRow icon="user" title={`${m.display_name ?? 'Family member'}${me ? ' (you)' : ''}`} sub={ROLE[m.role].what}
                  onPress={owner && !me && cloud ? () => setEditing(editing === m.user_id ? null : m.user_id) : undefined}
                  right={<Tag label={ROLE[m.role].label} tone={m.role === 'owner' ? 'green' : 'bronze'} />} />
                {editing === m.user_id ? (
                  <View style={{ paddingVertical: 10, gap: 8 }}>
                    <Chips value={m.role} onChange={(r) => act(() => setMemberRole(m.user_id, r))} options={(['owner', 'editor', 'viewer'] as Role[]).map((r) => ({ value: r, label: ROLE[r].label }))} />
                    <ConfirmDelete label="Remove from family circle" message="They will no longer see this family tree. What they added stays." onConfirm={() => act(() => removeMember(m.user_id))} />
                  </View>
                ) : null}
              </View>
            );
          })}
        </Card>
      </Section>

      {owner && cloud ? (
        <Section title="Hints from other families">
          <Card>
            <Toggle label="Let other families find our ancestors" sub="Only people who have died are shown, with names, years and places. Living people never are." value={discover}
              onChange={(v) => act(async () => { await setDiscovery(v); setDiscover(v); })} />
            <T v="caption" style={{ marginTop: 8 }}>Turn this on to receive matches too: families find each other only when both allow it.</T>
          </Card>
        </Section>
      ) : null}

      {owner && invites.length ? (
        <Section title="Codes not used yet">
          <Card style={{ paddingVertical: 4 }}>
            {invites.map((i) => (
              <ListRow key={i.id} title={`${i.code} · ${ROLE[i.role].label}`} sub={`${i.note ? i.note + ' · ' : ''}expires ${new Date(i.expires_at).toLocaleDateString()}`}
                right={
                  <Pressable accessibilityRole="button" onPress={() => act(async () => { await revokeInvite(i.id); load(); })} style={{ minHeight: 44, justifyContent: 'center' }}>
                    <T v="h3" style={{ color: color.danger, fontSize: 14 }}>Cancel</T>
                  </Pressable>
                } />
            ))}
          </Card>
        </Section>
      ) : null}

      {!owner && cloud ? (
        <Section title="Leave">
          <ConfirmDelete label="Leave this family tree" message="You will no longer see this tree. Ask the owner for a new code to come back." onConfirm={() => act(async () => { await removeMember(userId!); router.replace('/you'); })} />
        </Section>
      ) : null}
    </Screen>
  );
}
