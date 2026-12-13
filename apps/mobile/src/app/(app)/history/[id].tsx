import { router, useLocalSearchParams } from 'expo-router';
import { Linking, Pressable, View } from 'react-native';
import { DateBox, LoadState, PostCard, useLoad, VerifiedTag } from '../../../components/history';
import { PersonAvatar } from '../../../components/media';
import { Banner, Button, Card, Empty, Header, ListRow, Row, Screen, Section, Serif, T, Tag } from '../../../components/ui';
import { formatDate } from '../../../lib/dates';
import { aliveIn } from '../../../lib/familyDates';
import { fullName } from '../../../lib/family';
import { getEntry, listTimelines } from '../../../lib/history';
import { canEdit, usePeople, useStore } from '../../../lib/store';
import { categoryLabel, subjectLabel } from '../../../lib/subjects';
import { listPosts } from '../../../lib/timeline';
import { color } from '../../../theme';

export default function EntryPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const people = usePeople();
  const role = useStore((s) => s.role);
  const { data, error, loading } = useLoad(async () => {
    const [e, posts, timelines] = await Promise.all([getEntry(id), listPosts('public', { historyEntryId: id }), listTimelines().catch(() => [])]);
    return { e, posts, timelines: timelines.filter((t) => e?.timelines?.includes(t.id)) };
  }, [id]);
  const e = data?.e;

  if (!loading && !error && !e) return <Screen><Empty icon="globe" title="Entry not found" body="It may have been removed or is still in review." action="Country history" onAction={() => router.replace('/history')} /></Screen>;

  const alive = e?.year ? aliveIn(e.year, people) : [];
  return (
    <Screen>
      <Header back="Back" title="" />
      <LoadState loading={loading} error={error} empty={!e}>
        {e ? (
          <View>
            <Row gap={14} style={{ alignItems: 'flex-start' }}>
              <DateBox e={e} size={60} />
              <View style={{ flex: 1 }}>
                <T v="eyebrow">{[e.recurring ? 'Every year' : formatDate(e.event_date), categoryLabel(e.category)].filter(Boolean).join(' · ')}</T>
                <Serif size={24} style={{ marginTop: 4 }}>{e.title}</Serif>
                {e.place ? <T v="caption" style={{ marginTop: 2 }}>{e.place}</T> : null}
              </View>
            </Row>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
              {e.status === 'approved' ? <VerifiedTag label="Verified by a Nexuss admin" /> : <Tag label="In review" tone="bronze" />}
              {e.subjects.map((s) => <Tag key={s} label={subjectLabel(s)} tone="grey" />)}
            </View>
            {e.body ? <T v="story" style={{ marginTop: 16, fontSize: 17, lineHeight: 28 }}>{e.body}</T> : null}
            {e.org_id ? <Button title="Suggested by a verified organization" kind="ghost" small icon="bank" onPress={() => router.push(`/orgs/${e.org_id}`)} style={{ alignSelf: 'flex-start', marginTop: 8 }} /> : null}

            {data?.timelines.length ? (
              <Section title="Part of these timelines">
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {data.timelines.map((t) => <Button key={t.id} title={t.title} kind="secondary" small icon="clock" onPress={() => router.push(`/history/timeline/${t.id}`)} />)}
                </View>
              </Section>
            ) : null}

            {alive.length ? (
              <Section title="In your family tree">
                <Card style={{ paddingVertical: 4 }}>
                  <T v="caption" style={{ marginTop: 8 }}>{alive.length === 1 ? 'This person was' : `These ${alive.length} people were`} alive in {e.year}.</T>
                  {alive.slice(0, 6).map((p) => <ListRow key={p.id} title={fullName(p)} onPress={() => router.push(`/person/${p.id}`)} right={<PersonAvatar person={p} size={30} />} />)}
                </Card>
                {canEdit(role) ? (
                  <Button title="Add your family's memory" icon="edit" style={{ marginTop: 10 }}
                    onPress={() => router.push({ pathname: '/record/edit', params: { kind: 'story', title: `Our memory: ${e.title}`, date: e.event_date ?? '', place: e.place ?? '' } })} />
                ) : null}
              </Section>
            ) : null}

            {data?.posts.length ? (
              <Section title={`${data.posts.length} ${data.posts.length === 1 ? 'family remembers' : 'families remember'} this`}>
                {data.posts.map((p) => <PostCard key={p.id} p={p} />)}
              </Section>
            ) : null}

            <Section title="Sources">
              <Card style={{ paddingVertical: 4 }}>
                {e.sources.length ? e.sources.map((s, i) => (
                  <Pressable key={i} accessibilityRole={s.url ? 'link' : undefined} disabled={!s.url} onPress={() => s.url && Linking.openURL(s.url)} style={{ minHeight: 48, justifyContent: 'center', borderBottomWidth: i < e.sources.length - 1 ? 1 : 0, borderBottomColor: color.line }}>
                    <T v="body" style={{ color: s.url ? color.emerald : color.slate }}>{s.title}</T>
                  </Pressable>
                )) : <T v="muted" style={{ paddingVertical: 12 }}>Published by Nexuss editors.</T>}
              </Card>
              <Button title="Suggest a correction" kind="ghost" small onPress={() => router.push({ pathname: '/history/submit', params: { correction: e.id } })} style={{ marginTop: 6, alignSelf: 'flex-start' }} />
            </Section>
            {e.status !== 'approved' && e.review_note ? <Banner><T v="body">Note from the admin: {e.review_note}</T></Banner> : null}
          </View>
        ) : null}
      </LoadState>
    </Screen>
  );
}
