import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Share, View } from 'react-native';
import { ConfirmDelete } from '../../../../components/forms';
import { LoadState, useLoad } from '../../../../components/history';
import { Banner, Button, Card, Chips, Header, ListRow, Row, Screen, Section, T, Tag } from '../../../../components/ui';
import { getOrg, removeTeamMember, ROLE_LABEL, setTeamRole, team, teamInvite, type OrgRole } from '../../../../lib/orgs';
import { useStore } from '../../../../lib/store';
import { color, font } from '../../../../theme';

const WHAT: Record<OrgRole, string> = { owner: 'Everything, including verification and the team', editor: 'Publish posts and suggest dates', contributor: 'Write drafts for an editor' };

export default function Team() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = useStore((s) => s.userId);
  const { data, error, loading, reload } = useLoad(async () => ({ org: await getOrg(id), members: await team(id) }), [id]);
  const [role, setRole] = useState<'editor' | 'contributor'>('contributor');
  const [code, setCode] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const owner = data?.org?.role === 'owner';
  const act = async (fn: () => Promise<unknown>) => { setErr(null); try { await fn(); setOpen(null); reload(); } catch (e) { setErr((e as Error).message); } };
  const msg = (c: string) => `Join the ${data?.org?.org.name ?? ''} team on Nexuss. In the app, go to Organizations, choose Join a team and enter ${c}.`;

  return (
    <Screen>
      <Header back="Back" title="Team" sub={data?.org?.org.name} />
      {err ? <Banner tone="red"><T v="body">{err}</T></Banner> : null}
      {owner ? (
        <Card style={{ borderColor: color.emerald }}>
          <T v="h3">Invite a team member</T>
          <Chips value={role} onChange={setRole} options={[{ value: 'contributor', label: 'Contributor' }, { value: 'editor', label: 'Editor' }]} />
          <Button title="Make a team code" small onPress={() => act(async () => setCode(await teamInvite(id, role)))} />
          {code ? (
            <View style={{ marginTop: 12, alignItems: 'center', gap: 8 }}>
              <T v="h1" style={{ letterSpacing: 6, fontFamily: font.bold, color: color.emerald }}>{code}</T>
              <Row gap={8} style={{ alignSelf: 'stretch' }}>
                <Button title="Share" icon="share" small onPress={() => Share.share({ message: msg(code) })} style={{ flex: 1 }} />
                <Button title="Copy" kind="secondary" small onPress={() => Clipboard.setStringAsync(msg(code)).catch(() => {})} style={{ flex: 1 }} />
              </Row>
            </View>
          ) : null}
        </Card>
      ) : null}
      <LoadState loading={loading} error={error} empty={!data}>
        <Section title={`Members (${data?.members.length ?? 0})`}>
          <Card style={{ paddingVertical: 4 }}>
            {data?.members.map((m) => (
              <View key={m.user_id}>
                <ListRow icon="user" title={`${m.display_name ?? 'Team member'}${m.user_id === userId ? ' (you)' : ''}`} sub={WHAT[m.role]}
                  onPress={owner && m.user_id !== userId ? () => setOpen(open === m.user_id ? null : m.user_id) : undefined}
                  right={<Tag label={ROLE_LABEL[m.role]} tone={m.role === 'owner' ? 'green' : 'bronze'} />} />
                {open === m.user_id ? (
                  <View style={{ paddingVertical: 10, gap: 8 }}>
                    <Chips value={m.role} onChange={(r) => act(() => setTeamRole(id, m.user_id, r))} options={(['owner', 'editor', 'contributor'] as OrgRole[]).map((r) => ({ value: r, label: ROLE_LABEL[r] }))} />
                    <ConfirmDelete label="Remove from team" message="They will no longer be able to post for this organization." onConfirm={() => act(() => removeTeamMember(id, m.user_id))} />
                  </View>
                ) : null}
              </View>
            ))}
          </Card>
        </Section>
      </LoadState>
    </Screen>
  );
}
