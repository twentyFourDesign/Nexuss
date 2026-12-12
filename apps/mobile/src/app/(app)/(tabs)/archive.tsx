import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { RecordCard } from '../../../components/RecordCard';
import { PersonAvatar } from '../../../components/media';
import { Button, Card, Chips, Empty, Field, Header, Icon, ListRow, Row, Screen, T } from '../../../components/ui';
import { color } from '../../../theme';
import { dateSortKey, lifespan } from '../../../lib/dates';
import { fullName } from '../../../lib/family';
import { canEdit, usePeople, useRecords, useStore } from '../../../lib/store';
import type { RecordKind } from '../../../lib/types';

type Filter = 'all' | RecordKind | 'people' | 'photos';

export default function Archive() {
  const { people: byId, role } = useStore();
  const records = useRecords();
  const people = usePeople();
  const [q, setQ] = useState('');
  const [f, setFilter] = useState<Filter>('all');
  const setF = (v: Filter) => (v === 'photos' ? router.push('/gallery') : setFilter(v));
  const needle = q.trim().toLowerCase();

  const recs = records
    .filter((r) => f === 'all' || r.kind === f)
    .filter((r) => !needle || [r.title, r.body, r.place ?? '', ...r.person_ids.map((id) => fullName(byId[id]))].join(' ').toLowerCase().includes(needle))
    .sort((a, b) => dateSortKey(b.event_date).localeCompare(dateSortKey(a.event_date)));
  const ppl = people
    .filter((p) => !needle || [fullName(p), p.other_names ?? '', p.birth_place ?? ''].join(' ').toLowerCase().includes(needle))
    .sort((a, b) => fullName(a).localeCompare(fullName(b)));

  return (
    <Screen>
      <Header title="Archive" sub="Everything your family has saved." right={canEdit(role) ? <Button title="Add" icon="plus" small onPress={() => router.push('/add')} style={{ paddingHorizontal: 14 }} /> : undefined} />
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
        {([['Timeline', 'share', '/timeline', 'Shared by families'], ['Country history', 'globe', '/history', 'Verified by admins'], ['Today in History', 'cal', '/history/today', 'Memorable dates'], ['Oral history', 'mic', '/stories', 'Recorded stories'], ['Hints', 'wand', '/hints', 'Possible relatives'], ['Organizations', 'bank', '/orgs', 'Company and community history']] as const).map(([t, i, href, sub]) => (
          <Card key={href} onPress={() => router.push(href)} style={{ flexGrow: 1, flexBasis: 150, paddingVertical: 10, paddingHorizontal: 12 }} accessibilityLabel={t}>
            <Row gap={10}><Icon name={i} color={color.emerald} /><View><T v="h3" style={{ fontSize: 14 }}>{t}</T><T v="caption">{sub}</T></View></Row>
          </Card>
        ))}
      </View>
      <Field label="Search" value={q} onChangeText={setQ} placeholder="Names, places, words in a story" returnKeyType="search" />
      <Chips value={f} onChange={setF} options={[
        { value: 'all', label: 'All records' }, { value: 'story', label: 'Stories' }, { value: 'milestone', label: 'Milestones' },
        { value: 'document', label: 'Documents' }, { value: 'people', label: `People (${people.length})` }, { value: 'photos', label: 'Photos' },
      ]} />
      {f === 'people' ? (
        ppl.length ? (
          <Card style={{ paddingVertical: 4 }}>
            {ppl.map((p) => (
              <ListRow key={p.id} title={fullName(p)} sub={[lifespan(p.birth_date, p.death_date, p.is_living), p.birth_place].filter(Boolean).join(' · ')}
                onPress={() => router.push(`/person/${p.id}`)} right={<PersonAvatar person={p} size={32} />} />
            ))}
          </Card>
        ) : <Empty icon="search" title="No one found" body="Try another spelling, or search by town." />
      ) : recs.length ? (
        <View>
          <T v="caption" style={{ marginBottom: 8 }}>{recs.length} {recs.length === 1 ? 'record' : 'records'} · newest event first</T>
          {recs.map((r) => <RecordCard key={r.id} r={r} people={byId} />)}
        </View>
      ) : needle ? (
        <Empty icon="search" title="Nothing matches" body={`No records mention "${q.trim()}".`} />
      ) : (
        <Empty icon="book" title="Nothing here yet" body="Write a story, add a milestone, or describe a family document."
          action={canEdit(role) ? 'Add a record' : undefined} onAction={() => router.push('/add')} />
      )}
    </Screen>
  );
}
