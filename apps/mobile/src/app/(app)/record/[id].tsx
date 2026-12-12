import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';
import { KIND_LABEL } from '../../../components/RecordCard';
import { AudioPlayer } from '../../../components/audio';
import { AddPhotoButtons, PersonAvatar, PhotoGrid } from '../../../components/media';
import { Button, Card, Empty, Header, Row, Screen, Serif, T } from '../../../components/ui';
import { formatDate } from '../../../lib/dates';
import { fullName } from '../../../lib/family';
import { canEdit, useMedia, useStore } from '../../../lib/store';
import { color } from '../../../theme';

export default function RecordPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { records, people, role, members } = useStore();
  const r = records[id];
  const attached = useMedia().filter((m) => m.record_id === id);
  const photos = attached.filter((m) => m.kind === 'photo');
  const audio = attached.filter((m) => m.kind === 'audio');
  if (!r || r.deleted_at) {
    return <Screen><Empty icon="book" title="This record was deleted" body="Someone in your family circle may have removed it." action="Go to the archive" onAction={() => router.replace('/archive')} /></Screen>;
  }
  const who = r.person_ids.map((x) => people[x]).filter((p) => p && !p.deleted_at);
  const author = members.find((m) => m.user_id === r.created_by)?.display_name;
  const meta = [formatDate(r.event_date), r.place].filter(Boolean).join(' · ');

  return (
    <Screen footer={<Row>{canEdit(role) ? <Button title="Edit" kind="secondary" onPress={() => router.push({ pathname: '/record/edit', params: { id: r.id } })} style={{ flex: 1 }} /> : null}<Button title="Share to Timeline" icon="share" onPress={() => router.push({ pathname: '/timeline/share', params: { record: r.id } })} style={{ flex: 1.4 }} /></Row>}>
      <Header back="Back" title="" />
      <T v="eyebrow">{KIND_LABEL[r.kind]}{meta ? ` · ${meta}` : ''}</T>
      <Serif size={26} style={{ marginTop: 6, marginBottom: 14 }}>{r.title}</Serif>
      {audio.map((a) => <View key={a.id} style={{ marginBottom: 14 }}><AudioPlayer media={a} />{a.language ? <T v="caption" style={{ marginTop: 4 }}>{a.language}</T> : null}</View>)}
      {r.body ? <T v="story" style={{ fontSize: 17, lineHeight: 28 }}>{r.body}</T> : audio.length ? null : <T v="muted">No text yet.</T>}
      {who.length ? (
        <Card style={{ marginTop: 22 }}>
          <T v="label" style={{ marginBottom: 6 }}>In this {KIND_LABEL[r.kind].toLowerCase()}</T>
          {who.map((p) => (
            <Pressable key={p.id} accessibilityRole="link" onPress={() => router.push(`/person/${p.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }}>
              <PersonAvatar person={p} size={32} />
              <T v="h3" style={{ color: color.emerald }}>{fullName(p)}</T>
            </Pressable>
          ))}
        </Card>
      ) : null}
      {photos.length || canEdit(role) ? (
        <View style={{ marginTop: 22, gap: 10 }}>
          <T v="label">Photos and documents</T>
          {photos.length ? <PhotoGrid items={photos} /> : null}
          {canEdit(role) ? <AddPhotoButtons recordId={r.id} personIds={r.person_ids} /> : null}
        </View>
      ) : null}
      <View style={{ marginTop: 16 }}>
        <Row><T v="caption">{author ? `Added by ${author} · ` : ''}Last changed {new Date(r.updated_at).toLocaleDateString()}</T></Row>
      </View>
    </Screen>
  );
}
