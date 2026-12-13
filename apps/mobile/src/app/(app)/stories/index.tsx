import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { PersonAvatar } from '../../../components/media';
import { Banner, Button, Card, Chips, Empty, Header, Row, Screen, Serif, T, Tag } from '../../../components/ui';
import { fullName } from '../../../lib/family';
import { canEdit, useMedia, useStore } from '../../../lib/store';
import { fmtDuration } from '../../../lib/stories';

/** Oral history: every recording in the family archive. */
export default function Stories() {
  const { people, role, uploads } = useStore();
  const audio = useMedia().filter((m) => m.kind === 'audio').sort((a, b) => (b.updated_at > a.updated_at ? 1 : -1));
  const speakers = [...new Set(audio.flatMap((m) => m.person_ids))].filter((id) => people[id] && !people[id].deleted_at);
  const [who, setWho] = useState<string>('all');
  const list = who === 'all' ? audio : audio.filter((m) => m.person_ids.includes(who));
  const minutes = Math.round(audio.reduce((s, m) => s + (m.duration_ms ?? 0), 0) / 60000);
  const waiting = uploads.filter((u) => audio.some((a) => a.id === u.mediaId)).length;

  return (
    <Screen>
      <Header back="Back" title="Oral history" sub={`${audio.length} ${audio.length === 1 ? 'recording' : 'recordings'}${minutes ? ` · ${minutes} min` : ''}`}
        right={canEdit(role) ? <Button title="Record" icon="mic" small onPress={() => router.push('/stories/record')} style={{ paddingHorizontal: 14 }} /> : undefined} />
      {waiting ? <Banner icon="cloud"><T v="caption">{waiting} {waiting === 1 ? 'recording is' : 'recordings are'} saved on this phone and will upload when you are online.</T></Banner> : null}
      {speakers.length > 1 ? (
        <Chips value={who} onChange={setWho} options={[{ value: 'all', label: 'Everyone' }, ...speakers.map((id) => ({ value: id, label: people[id].given_name || fullName(people[id]) }))]} />
      ) : null}
      {list.length ? list.map((m) => {
        const sp = m.person_ids.map((id) => people[id]).find((p) => p && !p.deleted_at);
        return (
          <Card key={m.id} onPress={() => router.push(m.record_id ? `/record/${m.record_id}` : `/media/${m.id}`)} style={{ marginBottom: 10 }} accessibilityLabel={m.caption ?? 'Recording'}>
            <Row gap={12}>
              <PersonAvatar person={sp} size={44} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Serif size={16} numberOfLines={2}>{m.caption ?? 'Recording'}</Serif>
                <T v="caption">{[sp ? fullName(sp) : null, fmtDuration(m.duration_ms)].filter(Boolean).join(' · ')}</T>
              </View>
              {m.language ? <Tag label={m.language} tone="grey" /> : null}
            </Row>
          </Card>
        );
      }) : (
        <Empty icon="mic" title="No recordings yet" body="Record a grandparent telling the story of their childhood, their wedding, or Independence Day. It saves on your phone, even offline."
          action={canEdit(role) ? 'Record a story' : undefined} onAction={() => router.push('/stories/record')} />
      )}
    </Screen>
  );
}
