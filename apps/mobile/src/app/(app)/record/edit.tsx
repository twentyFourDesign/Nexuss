import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { ConfirmDelete, DateField, PeoplePicker } from '../../../components/forms';
import { Button, Chips, Field, Header, Screen, T } from '../../../components/ui';
import { usePeople, useStore } from '../../../lib/store';
import type { PartialDate, RecordKind } from '../../../lib/types';

const TITLES: Record<RecordKind, { add: string; ph: string; body: string }> = {
  story: { add: 'Write a story', ph: 'How we celebrated Independence in Enugu', body: 'Tell it the way it was told to you.' },
  milestone: { add: 'Add a milestone', ph: 'Moving north to Kano', body: 'What happened, and who was there.' },
  document: { add: 'Add a document', ph: "Grandpa's teaching certificate", body: 'What it is, what it says, and who keeps the original.' },
};

export default function EditRecord() {
  const params = useLocalSearchParams<{ id?: string; kind?: RecordKind; person?: string; title?: string; date?: string; place?: string }>();
  const { records, saveRecord, deleteRecord } = useStore();
  const people = usePeople();
  const existing = params.id ? records[params.id] : undefined;

  const [kind, setKind] = useState<RecordKind>(existing?.kind ?? params.kind ?? 'story');
  const [title, setTitle] = useState(existing?.title ?? params.title ?? '');
  const [body, setBody] = useState(existing?.body ?? '');
  const [date, setDate] = useState<PartialDate | null | undefined>(existing?.event_date ?? (params.date || null));
  const [place, setPlace] = useState(existing?.place ?? params.place ?? '');
  const [who, setWho] = useState<string[]>(existing?.person_ids ?? (params.person ? [params.person] : []));
  const [err, setErr] = useState<Record<string, string>>({});

  const save = () => {
    const e: Record<string, string> = {};
    if (!title.trim()) e.title = 'Give it a title.';
    if (date === undefined) e.date = 'Check the date: the year needs 4 digits and the day must exist in that month.';
    setErr(e);
    if (Object.keys(e).length) return;
    const r = saveRecord({ id: existing?.id, kind, title: title.trim(), body: body.trim(), event_date: date ?? null, place: place.trim() || null, person_ids: who });
    router.replace(`/record/${r.id}`);
  };

  return (
    <Screen footer={<Button title="Save" onPress={save} />}>
      <Header back="Back" title={existing ? 'Edit record' : TITLES[kind].add} />
      <Chips value={kind} onChange={setKind} options={[{ value: 'story', label: 'Story' }, { value: 'milestone', label: 'Milestone' }, { value: 'document', label: 'Document' }]} />
      <Field label="Title" value={title} onChangeText={setTitle} error={err.title} placeholder={TITLES[kind].ph} maxLength={200} />
      <DateField label="When (optional)" value={existing?.event_date ?? (params.date || null)} onChange={setDate} error={err.date} />
      <Field label="Where (optional)" value={place} onChangeText={setPlace} placeholder="Town or city" />
      <Field label={kind === 'document' ? 'Description' : 'The story'} value={body} onChangeText={setBody} multiline placeholder={TITLES[kind].body} maxLength={20000} />
      <T v="label" style={{ marginTop: 4, marginBottom: 8 }}>Who is in it</T>
      <PeoplePicker people={people} selected={who} onToggle={(id) => setWho((w) => (w.includes(id) ? w.filter((x) => x !== id) : [...w, id]))} />
      {existing ? <View style={{ marginTop: 24 }}><ConfirmDelete label="Delete record" onConfirm={() => { deleteRecord(existing.id); router.replace('/archive'); }} /></View> : null}
    </Screen>
  );
}
