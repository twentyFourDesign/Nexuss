import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { ConfirmDelete, DateField, PeoplePicker } from '../../../components/forms';
import { AudioPlayer } from '../../../components/audio';
import { Photo } from '../../../components/media';
import { Button, Card, Empty, Field, Header, ListRow, Screen, T } from '../../../components/ui';
import { formatDate } from '../../../lib/dates';
import { fullName } from '../../../lib/family';
import { canEdit, usePeople, useStore } from '../../../lib/store';
import type { PartialDate } from '../../../lib/types';

export default function MediaPage() {
  const { id, new: isNew } = useLocalSearchParams<{ id: string; new?: string }>();
  const { media, people: byId, records, role, saveMedia, deleteMedia, savePerson, uploads } = useStore();
  const people = usePeople();
  const m = media[id];
  const editable = canEdit(role);
  const [editing, setEditing] = useState(isNew === '1');
  const [caption, setCaption] = useState(m?.caption ?? '');
  const [date, setDate] = useState<PartialDate | null | undefined>(m?.taken_date ?? null);
  const [who, setWho] = useState<string[]>(m?.person_ids ?? []);
  const [err, setErr] = useState<string | null>(null);

  if (!m || m.deleted_at) return <Screen><Empty icon="image" title="This photo was deleted" body="Someone in your family circle may have removed it." action="See all photos" onAction={() => router.replace('/gallery')} /></Screen>;
  const waiting = uploads.find((u) => u.mediaId === m.id);
  const tagged = m.person_ids.map((p) => byId[p]).filter((p) => p && !p.deleted_at);
  const record = m.record_id ? records[m.record_id] : undefined;

  const save = () => {
    if (date === undefined) { setErr('Check the date.'); return; }
    saveMedia({ id: m.id, caption: caption.trim() || null, taken_date: date ?? null, person_ids: who });
    setEditing(false);
  };

  return (
    <Screen footer={editing ? <Button title="Save" onPress={save} /> : undefined}>
      <Header back="Back" title={m.caption || 'Photo'} sub={[formatDate(m.taken_date), waiting ? 'Waiting to upload' : null].filter(Boolean).join(' · ') || undefined} />
      {m.kind === 'audio' ? <AudioPlayer media={m} /> : <Photo media={m} contentFit="contain" style={{ width: '100%', aspectRatio: m.width && m.height ? Math.max(0.6, Math.min(1.8, m.width / m.height)) : 4 / 3, borderRadius: 12 }} />}
      {editing ? (
        <View style={{ marginTop: 16 }}>
          <Field label="Caption" value={caption} onChangeText={setCaption} placeholder="Grandma at her wedding, Aba" maxLength={500} />
          <DateField label="When was it taken? (optional)" value={m.taken_date} onChange={setDate} error={err} />
          <T v="label" style={{ marginBottom: 8 }}>Who is in it</T>
          <PeoplePicker people={people} selected={who} onToggle={(p) => setWho((w) => (w.includes(p) ? w.filter((x) => x !== p) : [...w, p]))} />
        </View>
      ) : (
        <View style={{ marginTop: 16, gap: 12 }}>
          {tagged.length ? (
            <Card style={{ paddingVertical: 4 }}>
              <T v="label" style={{ marginTop: 10 }}>In this photo</T>
              {tagged.map((p) => (
                <ListRow key={p.id} title={fullName(p)} onPress={() => router.push(`/person/${p.id}`)}
                  right={editable && p.photo_media_id !== m.id ? <Button title="Profile photo" kind="ghost" small onPress={() => savePerson({ id: p.id, photo_media_id: m.id })} /> : undefined} />
              ))}
            </Card>
          ) : <T v="muted">No one is tagged yet.</T>}
          {record ? <ListRow icon="book" title={record.title} sub="Attached to this record" onPress={() => router.push(`/record/${record.id}`)} /> : null}
          {editable ? <Button title="Edit details" kind="secondary" onPress={() => setEditing(true)} /> : null}
          {editable ? <ConfirmDelete label="Delete photo" onConfirm={() => { deleteMedia(m.id); router.back(); }} /> : null}
        </View>
      )}
    </Screen>
  );
}
