import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { LoadState, useLoad, VerifiedTag } from '../../../components/history';
import { Banner, Button, Card, Empty, Field, Header, Icon, Row, Screen, Section, Serif, T, Tag } from '../../../components/ui';
import { formatDate } from '../../../lib/dates';
import { fullName } from '../../../lib/family';
import { getEntry } from '../../../lib/history';
import { useStore } from '../../../lib/store';
import { addComment, getPost, listComments, report, setPostStatus, toggleReaction } from '../../../lib/timeline';
import { color } from '../../../theme';

export default function PostPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId, selfId, people, mode } = useStore();
  const { data, error, loading, reload } = useLoad(async () => {
    const p = await getPost(id);
    const [comments, entry] = await Promise.all([listComments(id), p?.history_entry_id ? getEntry(p.history_entry_id) : null]);
    return { p, comments, entry };
  }, [id]);
  const [text, setText] = useState('');
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const p = data?.p;
  const mine = p && (p.author_id === userId || (mode !== 'cloud' && p.author_id === 'demo'));
  const myName = selfId && people[selfId] ? fullName(people[selfId]) : null;

  if (!loading && !error && !p) return <Screen><Empty icon="share" title="This post is no longer shared" body="Its author may have unshared it." /></Screen>;

  const send = async () => {
    if (!text.trim()) return;
    try { await addComment(id, text.trim(), myName); setText(''); reload(); } catch (e) { setMsg((e as Error).message); }
  };
  const doReport = async () => {
    if (reason.trim().length < 3) { setMsg('Say briefly what is wrong.'); return; }
    try { await report('post', id, reason.trim()); setReporting(false); setMsg('Thanks. A Nexuss admin will look at it.'); } catch (e) { setMsg((e as Error).message); }
  };

  return (
    <Screen>
      <Header back="Timeline" title="" />
      <LoadState loading={loading} error={error} empty={!p}>
        {p && data ? (
          <View>
            <Row style={{ justifyContent: 'space-between' }}>
              <T v="h3">{p.author_name ?? 'A Nexuss family'}</T>
              {p.status === 'hidden' ? <Tag label="Only you can see this" tone="grey" /> : <T v="caption">{new Date(p.created_at).toLocaleDateString()}</T>}
            </Row>
            <T v="eyebrow" style={{ marginTop: 10 }}>{[formatDate(p.event_date), p.place].filter(Boolean).join(' · ')}</T>
            <Serif size={24} style={{ marginTop: 4 }}>{p.title}</Serif>
            <T v="story" style={{ marginTop: 12, fontSize: 17, lineHeight: 28 }}>{p.body}</T>

            {data.entry ? (
              <Card onPress={() => router.push(`/history/${data.entry!.id}`)} style={{ marginTop: 16, backgroundColor: color.emeraldTint, borderColor: color.emeraldTint }}>
                <Row><Icon name="flag" color={color.emerald} /><View style={{ flex: 1 }}><T v="h3" style={{ fontSize: 14 }}>Linked to official history</T><T v="caption">{data.entry.title}</T></View><VerifiedTag /></Row>
              </Card>
            ) : null}

            <Row gap={18} style={{ marginTop: 16 }}>
              <Pressable accessibilityRole="button" onPress={async () => { await toggleReaction(p).catch(() => {}); reload(); }} style={{ minHeight: 44, justifyContent: 'center' }}>
                <Row gap={6}><Icon name="heart" color={p.mine ? color.danger : color.muted} /><T v="body">{p.reactions ?? 0}</T></Row>
              </Pressable>
              <Row gap={6}><Icon name="msg" color={color.muted} /><T v="body">{p.comments ?? 0}</T></Row>
              <View style={{ flex: 1 }} />
              {mine ? (
                <Button title={p.status === 'hidden' ? 'Share again' : 'Unshare'} kind="secondary" small style={{ paddingHorizontal: 14 }}
                  onPress={async () => { await setPostStatus(p.id, p.status === 'hidden' ? 'public' : 'hidden'); reload(); }} />
              ) : (
                <Pressable accessibilityRole="button" onPress={() => setReporting((r) => !r)} style={{ minHeight: 44, justifyContent: 'center' }}><T v="caption">Report</T></Pressable>
              )}
            </Row>
            {msg ? <Banner><T v="body">{msg}</T></Banner> : null}
            {reporting ? (
              <Card>
                <Field label="What is wrong?" value={reason} onChangeText={setReason} placeholder="Wrong date, private details, abuse…" />
                <Button title="Send report" kind="danger" small onPress={doReport} />
              </Card>
            ) : null}

            <Section title="Comments">
              {data.comments.map((c) => (
                <Card key={c.id} style={{ marginBottom: 8, paddingVertical: 10 }}>
                  <T v="h3" style={{ fontSize: 14 }}>{c.author_name ?? 'Nexuss member'}</T>
                  <T v="body">{c.body}</T>
                </Card>
              ))}
              {p.allow_comments && p.status === 'public' ? (
                <View style={{ marginTop: 6 }}>
                  <Field label="Add a comment" value={text} onChangeText={setText} placeholder="My grandmother told the same story…" maxLength={2000} />
                  <Button title="Post comment" small onPress={send} disabled={!text.trim()} />
                </View>
              ) : <T v="caption">Comments are off for this post.</T>}
            </Section>
          </View>
        ) : null}
      </LoadState>
    </Screen>
  );
}
