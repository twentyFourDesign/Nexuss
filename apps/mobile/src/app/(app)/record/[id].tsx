import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';
import { KIND_LABEL } from '../../../components/RecordCard';
import { Avatar, Button, Card, Empty, Header, Row, Screen, Serif, T } from '../../../components/ui';
import { formatDate } from '../../../lib/dates';
import { fullName, initials } from '../../../lib/family';
import { canEdit, useStore } from '../../../lib/store';
import { color } from '../../../theme';

export default function RecordPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { records, people, role, members } = useStore();
  const r = records[id];
  if (!r || r.deleted_at) {
    return <Screen><Empty icon="book" title="This record was deleted" body="Someone in your family circle may have removed it." action="Go to the archive" onAction={() => router.replace('/archive')} /></Screen>;
  }
  const who = r.person_ids.map((x) => people[x]).filter((p) => p && !p.deleted_at);
  const author = members.find((m) => m.user_id === r.created_by)?.display_name;
  const meta = [formatDate(r.event_date), r.place].filter(Boolean).join(' · ');

  return (
    <Screen footer={canEdit(role) ? <Button title="Edit" kind="secondary" onPress={() => router.push({ pathname: '/record/edit', params: { id: r.id } })} /> : undefined}>
      <Header back="Back" title="" />
      <T v="eyebrow">{KIND_LABEL[r.kind]}{meta ? ` · ${meta}` : ''}</T>
      <Serif size={26} style={{ marginTop: 6, marginBottom: 14 }}>{r.title}</Serif>
      {r.body ? <T v="story" style={{ fontSize: 17, lineHeight: 28 }}>{r.body}</T> : <T v="muted">No text yet.</T>}
      {who.length ? (
        <Card style={{ marginTop: 22 }}>
          <T v="label" style={{ marginBottom: 6 }}>In this {KIND_LABEL[r.kind].toLowerCase()}</T>
          {who.map((p) => (
            <Pressable key={p.id} accessibilityRole="link" onPress={() => router.push(`/person/${p.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }}>
              <Avatar label={initials(p)} size={32} tone={p.is_living ? 'emerald' : 'bronze'} />
              <T v="h3" style={{ color: color.emerald }}>{fullName(p)}</T>
            </Pressable>
          ))}
        </Card>
      ) : null}
      <View style={{ marginTop: 16 }}>
        <Row><T v="caption">{author ? `Added by ${author} · ` : ''}Last changed {new Date(r.updated_at).toLocaleDateString()}</T></Row>
      </View>
    </Screen>
  );
}
