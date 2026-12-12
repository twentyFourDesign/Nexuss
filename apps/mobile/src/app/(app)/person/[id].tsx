import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { AddPhotoButtons, PersonAvatar, PhotoGrid } from '../../../components/media';
import { Banner, Button, Card, Empty, Icon, ListRow, Row, Screen, Section, Serif, T, Tag } from '../../../components/ui';
import { claimPerson } from '../../../lib/circle';
import { KIND_LABEL } from '../../../components/RecordCard';
import { dateSortKey, formatDate, lifespan } from '../../../lib/dates';
import { childrenOf, fullName, parentsOf, siblingsOf, spousesOf } from '../../../lib/family';
import { RELATION_LABEL, type Relation } from '../../../lib/relate';
import { canEdit, useMedia, useRecords, useRels, useStore } from '../../../lib/store';
import { color } from '../../../theme';

export default function PersonPage() {
  const { id, add } = useLocalSearchParams<{ id: string; add?: string }>();
  const { people: byId, selfId, role, setFocus, unlink, savePerson, mode } = useStore();
  const allMedia = useMedia();
  const [claimErr, setClaimErr] = useState<string | null>(null);
  const rels = useRels();
  const records = useRecords();
  const [adding, setAdding] = useState(add === '1');
  const [editLinks, setEditLinks] = useState(false);
  const [showPhotos, setShowPhotos] = useState(false);
  const p = byId[id];
  const editable = canEdit(role);

  if (!p || p.deleted_at) {
    return <Screen><Empty icon="user" title="This person is no longer in the tree" body="They may have been removed by someone in your family circle." action="Go to the tree" onAction={() => router.replace('/tree')} /></Screen>;
  }

  const name = fullName(p);
  const group = (label: string, ids: string[]) => ({ label, ids: ids.filter((x) => byId[x] && !byId[x].deleted_at) });
  const family = [group('Parents', parentsOf(p.id, rels)), group('Partners', spousesOf(p.id, rels)), group('Children', childrenOf(p.id, rels)), group('Brothers and sisters', siblingsOf(p.id, rels))];
  const relFor = (other: string) => rels.find((r) => (r.person_a === p.id && r.person_b === other) || (r.person_b === p.id && r.person_a === other));

  // Life timeline: birth, every record they appear in, death.
  const events = [
    ...(p.birth_date || p.birth_place ? [{ key: 'b', date: p.birth_date, title: `Born${p.birth_place ? ' in ' + p.birth_place : ''}`, kind: 'Birth', go: undefined as undefined | (() => void) }] : []),
    ...records.filter((r) => r.person_ids.includes(p.id)).map((r) => ({ key: r.id, date: r.event_date, title: r.title, kind: KIND_LABEL[r.kind], go: () => router.push(`/record/${r.id}`) })),
    ...(!p.is_living ? [{ key: 'd', date: p.death_date, title: `Died${p.death_place ? ' in ' + p.death_place : ''}`, kind: 'Death', go: undefined }] : []),
  ].sort((a, b) => dateSortKey(a.date).localeCompare(dateSortKey(b.date)));

  const photos = allMedia.filter((m) => m.kind === 'photo' && m.person_ids.includes(p.id));
  const addRel = (relation: Relation) => router.push({ pathname: '/person/edit', params: { relation, of: p.id } });

  return (
    <Screen>
      <Pressable accessibilityRole="link" onPress={() => (router.canGoBack() ? router.back() : router.replace('/tree'))} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, marginLeft: -6, alignSelf: 'flex-start' }}>
        <Icon name="back" color={color.emerald} /><T v="h3" style={{ color: color.emerald }}>Back</T>
      </Pressable>

      <Row gap={16} style={{ alignItems: 'center', marginTop: 4 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Profile photo" disabled={!editable} onPress={() => setShowPhotos(true)}>
          <PersonAvatar person={p} size={76} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <T v="h1">{name}</T>
          {p.other_names ? <T v="muted">{p.other_names}</T> : null}
          <Row gap={8} style={{ marginTop: 6, flexWrap: 'wrap' }}>
            {lifespan(p.birth_date, p.death_date, p.is_living) ? <Tag label={lifespan(p.birth_date, p.death_date, p.is_living)} tone={p.is_living ? 'green' : 'bronze'} /> : null}
            {p.id === selfId ? <Tag label="You" tone="grey" /> : null}
            {!p.is_living ? <Tag label="Remembered" tone="bronze" /> : null}
          </Row>
        </View>
      </Row>

      <Row style={{ marginTop: 16, flexWrap: 'wrap' }}>
        {editable ? <Button title="Add relative" icon="plus" small onPress={() => setAdding((a) => !a)} style={{ flexGrow: 1, flexBasis: 140 }} /> : null}
        <Button title="See in tree" kind="secondary" small onPress={() => { setFocus(p.id); router.navigate('/tree'); }} style={{ flexGrow: 1, flexBasis: 140 }} />
        {editable ? <Button title="Edit" kind="secondary" small onPress={() => router.push({ pathname: '/person/edit', params: { id: p.id } })} style={{ flexGrow: 1, flexBasis: 100 }} /> : null}
      </Row>

      {adding ? (
        <Card style={{ marginTop: 12, borderColor: color.emerald }}>
          <T v="h3" style={{ marginBottom: 4 }}>{`Add ${p.given_name || name}'s…`}</T>
          {(['parent', 'spouse', 'child', 'sibling'] as Relation[]).map((r) => (
            <ListRow key={r} icon={r === 'parent' ? 'users' : r === 'spouse' ? 'heart' : r === 'child' ? 'user' : 'users'} title={RELATION_LABEL[r]} onPress={() => addRel(r)} />
          ))}
        </Card>
      ) : null}

      {!selfId && !p.linked_user_id ? (
        <View style={{ marginTop: 12 }}>
          {claimErr ? <Banner tone="red"><T v="caption">{claimErr}</T></Banner> : null}
          <Button title="This is me" kind="bronze" small onPress={() => claimPerson(p.id).catch((e) => setClaimErr((e as Error).message))} />
        </View>
      ) : null}

      {p.bio ? <Card style={{ marginTop: 16 }}><T v="story">{p.bio}</T></Card> : null}

      <Section title="Family" action={editable && family.some((g) => g.ids.length) && !editLinks ? 'Edit links' : editLinks ? 'Done' : undefined} onAction={() => setEditLinks((e) => !e)}>
        {family.some((g) => g.ids.length) ? (
          <Card style={{ paddingVertical: 4 }}>
            {family.filter((g) => g.ids.length).map((g) => (
              <View key={g.label} style={{ paddingTop: 10 }}>
                <T v="label">{g.label}</T>
                {g.ids.map((x) => {
                  const r = relFor(x);
                  return (
                    <ListRow key={x} title={fullName(byId[x])} sub={lifespan(byId[x].birth_date, byId[x].death_date, byId[x].is_living)}
                      onPress={editLinks ? undefined : () => router.push(`/person/${x}`)}
                      right={editLinks && r && g.label !== 'Brothers and sisters' ? (
                        <Pressable accessibilityRole="button" accessibilityLabel={`Unlink ${fullName(byId[x])}`} onPress={() => unlink(r.id)} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}>
                          <T v="h3" style={{ color: color.danger, fontSize: 14 }}>Unlink</T>
                        </Pressable>
                      ) : undefined} />
                  );
                })}
              </View>
            ))}
          </Card>
        ) : (
          <Card><T v="muted">No relatives linked yet.{editable ? ' Use Add relative to connect them.' : ''}</T></Card>
        )}
      </Section>

      <Section title={`Photos${photos.length ? ` (${photos.length})` : ''}`}>
        {photos.length ? <PhotoGrid items={photos.slice(0, 9)} /> : !editable ? <Card><T v="muted">No photos yet.</T></Card> : null}
        {editable && (showPhotos || !photos.length) ? (
          <View style={{ marginTop: 10 }}>
            <AddPhotoButtons personIds={[p.id]} onAdded={(m) => { if (!p.photo_media_id) savePerson({ id: p.id, photo_media_id: m.id }); router.push(`/media/${m.id}?new=1`); }} />
            {mode !== 'cloud' ? <T v="caption" style={{ marginTop: 6 }}>In the sample family, photos stay on this device.</T> : null}
          </View>
        ) : editable ? <Button title="Add a photo" kind="ghost" small icon="plus" onPress={() => setShowPhotos(true)} style={{ marginTop: 6, alignSelf: 'flex-start' }} /> : null}
      </Section>

      <Section title="Life story" action={editable ? 'Add' : undefined} onAction={() => router.push({ pathname: '/record/edit', params: { kind: 'milestone', person: p.id } })}>
        {events.length ? (
          <View>
            {events.map((e, i) => (
              <Row key={e.key} gap={12} style={{ alignItems: 'stretch' }}>
                <View style={{ width: 14, alignItems: 'center' }}>
                  <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: e.kind === 'Death' ? color.bronze : color.emerald, marginTop: 18 }} />
                  {i < events.length - 1 ? <View style={{ flex: 1, width: 2, backgroundColor: color.line }} /> : null}
                </View>
                <Card style={{ flex: 1, marginBottom: 8, paddingVertical: 12 }} onPress={e.go}>
                  <T v="eyebrow">{e.kind}{e.date ? ` · ${formatDate(e.date)}` : ''}</T>
                  <Serif size={16} style={{ marginTop: 2 }}>{e.title}</Serif>
                </Card>
              </Row>
            ))}
          </View>
        ) : <Card><T v="muted">{`Add dates, stories and milestones to build ${p.given_name ? p.given_name + "'s" : 'their'} life story.`}</T></Card>}
      </Section>
    </Screen>
  );
}
