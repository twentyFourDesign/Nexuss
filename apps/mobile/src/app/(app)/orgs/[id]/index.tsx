import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { LoadState, useLoad } from '../../../../components/history';
import { OrgMark, StatusTag } from '../../../../components/orgs';
import { Banner, Button, Card, Chips, Empty, Header, Row, Screen, Section, Serif, T, Tag } from '../../../../components/ui';
import { formatDate } from '../../../../lib/dates';
import { deletePost, getOrg, savePost, setFollow, suggestPost, typeLabel } from '../../../../lib/orgs';
import { useStore } from '../../../../lib/store';
import { subjectLabel } from '../../../../lib/subjects';
import { color } from '../../../../theme';

const KIND = { memorable_date: 'Memorable date', milestone: 'Milestone', announcement: 'Announcement' } as const;

export default function OrgPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const mode = useStore((s) => s.mode);
  const { data, error, loading, reload } = useLoad(() => getOrg(id), [id]);
  const [tab, setTab] = useState<'history' | 'drafts'>('history');
  const [msg, setMsg] = useState<{ tone: 'green' | 'red'; text: string } | null>(null);
  if (!loading && !error && !data) return <Screen><Empty icon="bank" title="Organization not found" body="It may not be verified yet." action="Organizations" onAction={() => router.replace('/orgs')} /></Screen>;
  const d = data;
  const member = !!d?.role;
  const editor = d?.role === 'owner' || d?.role === 'editor';
  const act = async (fn: () => Promise<unknown>, ok: string) => { setMsg(null); try { await fn(); setMsg({ tone: 'green', text: ok }); reload(); } catch (e) { setMsg({ tone: 'red', text: (e as Error).message }); } };
  const posts = (d?.posts ?? []).filter((p) => (tab === 'drafts' ? p.status === 'draft' : p.status === 'published'));

  return (
    <Screen>
      <Header back="Back" title="" />
      <LoadState loading={loading} error={error} empty={!d}>
        {d ? (
          <View>
            <Row gap={14} style={{ alignItems: 'flex-start' }}>
              <OrgMark org={d.org} size={68} />
              <View style={{ flex: 1 }}>
                <T v="h1" style={{ fontSize: 22, lineHeight: 28 }}>{d.org.name}</T>
                <T v="caption">{[typeLabel(d.org.type), d.org.city, d.org.founded_year ? `since ${d.org.founded_year}` : null, `${d.followers} ${d.followers === 1 ? 'follower' : 'followers'}`].filter(Boolean).join(' · ')}</T>
                <View style={{ marginTop: 6 }}><StatusTag s={d.org.verification_status} /></View>
              </View>
            </Row>
            {d.org.about ? <T v="story" style={{ marginTop: 12 }}>{d.org.about}</T> : null}
            {msg ? <View style={{ marginTop: 10 }}><Banner tone={msg.tone}><T v="body">{msg.text}</T></Banner></View> : null}
            <Row style={{ marginTop: 14, flexWrap: 'wrap' }}>
              {!member && d.org.verification_status === 'verified' ? (
                <Button title={d.following ? 'Following' : 'Follow'} kind={d.following ? 'secondary' : 'primary'} small disabled={mode !== 'cloud'}
                  onPress={() => act(() => setFollow(d.org.id, !d.following), d.following ? 'Unfollowed.' : 'Following.')} style={{ flexGrow: 1, flexBasis: 120 }} />
              ) : null}
              {member ? <Button title="New post" icon="plus" small onPress={() => router.push(`/orgs/${d.org.id}/post`)} style={{ flexGrow: 1, flexBasis: 120 }} /> : null}
              {member ? <Button title="Team" kind="secondary" small onPress={() => router.push(`/orgs/${d.org.id}/team`)} style={{ flexGrow: 1, flexBasis: 100 }} /> : null}
              {d.role === 'owner' ? <Button title="Verification" kind="secondary" small onPress={() => router.push(`/orgs/${d.org.id}/verify`)} style={{ flexGrow: 1, flexBasis: 120 }} /> : null}
            </Row>
            {member && d.org.verification_status !== 'verified' ? (
              <View style={{ marginTop: 12 }}><Banner icon="lock"><T v="body">Only your team can see this page until Nexuss verifies the organization.{d.org.verification_note ? ` Note from Nexuss: ${d.org.verification_note}` : ''}</T></Banner></View>
            ) : null}

            <Section title="Our history">
              {member ? <Chips value={tab} onChange={setTab} options={[{ value: 'history', label: 'Published' }, { value: 'drafts', label: `Drafts (${d.posts.filter((p) => p.status === 'draft').length})` }]} /> : null}
              {posts.length ? posts.map((p, i) => (
                <Row key={p.id} gap={12} style={{ alignItems: 'stretch' }}>
                  <View style={{ width: 52, paddingTop: 14 }}><T v="h3" style={{ color: color.emerald }}>{p.event_date?.slice(0, 4) ?? '-'}</T></View>
                  <View style={{ width: 2, backgroundColor: i < posts.length - 1 ? color.line : 'transparent', marginTop: 20 }} />
                  <Card style={{ flex: 1, marginBottom: 10 }}>
                    <T v="eyebrow">{[KIND[p.kind], formatDate(p.event_date)].filter(Boolean).join(' · ')}</T>
                    <Serif size={17} style={{ marginTop: 2 }}>{p.title}</Serif>
                    {p.body ? <T v="muted" style={{ marginTop: 4 }}>{p.body}</T> : null}
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                      {p.subjects.map((s) => <Tag key={s} label={subjectLabel(s)} tone="grey" />)}
                      {p.history_entry_id ? <Tag label="Suggested to Memorable Dates" tone="bronze" /> : null}
                    </View>
                    {member ? (
                      <Row style={{ marginTop: 10, flexWrap: 'wrap' }}>
                        <Button title="Edit" kind="ghost" small onPress={() => router.push({ pathname: '/orgs/[id]/post', params: { id: d.org.id, post: p.id } })} />
                        {editor && p.status === 'draft' ? <Button title="Publish" kind="secondary" small onPress={() => act(() => savePost({ ...p, status: 'published' }), 'Published.')} /> : null}
                        {editor && p.status === 'published' && p.kind === 'memorable_date' && !p.history_entry_id && d.org.verification_status === 'verified' ? (
                          <Button title="Suggest to Memorable Dates" kind="secondary" small onPress={() => act(() => suggestPost(p.id), 'Sent to Nexuss admins for review.')} />
                        ) : null}
                        {editor ? <Button title="Delete" kind="ghost" small onPress={() => act(() => deletePost(p.id), 'Deleted.')} /> : null}
                      </Row>
                    ) : null}
                  </Card>
                </Row>
              )) : <Empty icon="cal" title={tab === 'drafts' ? 'No drafts' : 'Nothing published yet'} body="Founding dates, milestones and anniversaries appear here." />}
            </Section>
            {mode !== 'cloud' ? <T v="caption">Sample organization for design review.</T> : null}
          </View>
        ) : null}
      </LoadState>
    </Screen>
  );
}
