import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { DateField } from '../../../components/forms';
import { Banner, Button, Card, Chips, Field, Header, Row, Screen, T, Toggle } from '../../../components/ui';
import { getEntry, NEEDS_ACCOUNT, saveEntry } from '../../../lib/history';
import { useStore } from '../../../lib/store';
import { CATEGORIES, SUBJECTS } from '../../../lib/subjects';
import type { PartialDate, Source } from '../../../lib/types';
import { color } from '../../../theme';

const URL_RE = /^https?:\/\/\S+\.\S+/;

/**
 * Suggest a Country history entry or memorable date. With ?id it edits and resubmits your own entry;
 * with ?correction it starts from a published entry. Admins publish directly.
 */
export default function Submit() {
  const { id, correction } = useLocalSearchParams<{ id?: string; correction?: string }>();
  const { mode, isAdmin } = useStore();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [date, setDate] = useState<PartialDate | null | undefined>(null);
  const [dateKey, setDateKey] = useState(0);
  const [place, setPlace] = useState('');
  const [category, setCategory] = useState('event');
  const [subjects, setSubjects] = useState<string[]>([]);
  const [sources, setSources] = useState<Source[]>([]);
  const [srcTitle, setSrcTitle] = useState('');
  const [srcUrl, setSrcUrl] = useState('');
  const [recurring, setRecurring] = useState(false);
  const [publish, setPublish] = useState(isAdmin);
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    const from = id ?? correction;
    if (!from) return;
    getEntry(from).then((e) => {
      if (!e) return;
      setTitle(correction ? e.title : e.title); setBody(e.body); setDate(e.event_date); setDateKey((k) => k + 1);
      setPlace(e.place ?? ''); setCategory(e.category); setSubjects(e.subjects); setRecurring(e.recurring);
      if (id) { setSources(e.sources); setNote(e.review_note); }
    });
  }, [id, correction]);

  const addSource = () => {
    if (!srcTitle.trim()) { setErr({ src: 'Name the source: a book, a newspaper, an archive or a website.' }); return; }
    if (srcUrl.trim() && !URL_RE.test(srcUrl.trim())) { setErr({ src: 'The link should start with https://' }); return; }
    setSources((s) => [...s, { title: srcTitle.trim(), url: srcUrl.trim() || undefined }]);
    setSrcTitle(''); setSrcUrl(''); setErr({});
  };

  const save = async () => {
    const e: Record<string, string> = {};
    if (title.trim().length < 3) e.title = 'Give it a short title.';
    if (date === undefined) e.date = 'Check the date: the year needs 4 digits and the day must exist in that month.';
    if (recurring && (!date || date.length < 10)) e.date = 'A date that repeats every year needs a day and month.';
    if (!isAdmin && !sources.length) e.src = 'Add at least one source. Entries without one are declined.';
    if (subjects.length > 3) e.subjects = 'Choose up to 3 subjects.';
    setErr(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const body2 = correction ? `${body.trim()}\n\nCorrection to an existing entry.` : body.trim();
      const newId = await saveEntry({ title: title.trim(), body: body2, event_date: date ?? null, place: place.trim() || null, category, subjects, sources, recurring }, id, isAdmin && publish);
      router.replace(isAdmin && publish ? `/history/${newId}` : '/history/mine');
    } catch (x) { setErr({ form: (x as Error).message }); setBusy(false); }
  };

  return (
    <Screen footer={<Button title={isAdmin && publish ? 'Publish' : id ? 'Resubmit for review' : 'Submit for review'} onPress={save} busy={busy} disabled={mode !== 'cloud'} />}>
      <Header back="Back" title={id ? 'Edit your suggestion' : correction ? 'Suggest a correction' : 'Suggest an entry'} sub={isAdmin ? 'As an admin you can publish directly.' : 'A Nexuss admin checks it before anyone else can see it.'} />
      {mode !== 'cloud' ? <Banner><T v="body">{NEEDS_ACCOUNT}</T></Banner> : null}
      {note ? <Banner icon="msg"><T v="body">Note from the admin: {note}</T></Banner> : null}
      {err.form ? <Banner tone="red"><T v="body">{err.form}</T></Banner> : null}
      <Field label="Title" value={title} onChangeText={setTitle} error={err.title} placeholder="Abuja becomes the capital" maxLength={200} />
      <DateField key={dateKey} label="Date" value={date ?? null} onChange={setDate} error={err.date} />
      <Toggle label="Repeats every year" sub="For days like Democracy Day or Armed Forces Remembrance Day" value={recurring} onChange={setRecurring} />
      <View style={{ height: 12 }} />
      <Field label="Place (optional)" value={place} onChangeText={setPlace} placeholder="Town, city or state" />
      <Chips label="Category" value={category} onChange={setCategory} options={CATEGORIES.map((c) => ({ value: c.id, label: c.label }))} />
      <Chips label="Subjects (up to 3)" value={subjects} onChange={(s) => setSubjects((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : cur.length >= 3 ? cur : [...cur, s]))}
        options={SUBJECTS.map((s) => ({ value: s.id, label: s.label }))} />
      <Field label="What happened" value={body} onChangeText={setBody} multiline placeholder="Two or three plain sentences." maxLength={10000} />

      <T v="label" style={{ marginBottom: 6 }}>Sources</T>
      {sources.map((s, i) => (
        <Card key={i} style={{ marginBottom: 6, paddingVertical: 10 }}>
          <Row><View style={{ flex: 1 }}><T v="h3" style={{ fontSize: 14 }}>{s.title}</T>{s.url ? <T v="caption" numberOfLines={1}>{s.url}</T> : null}</View>
            <Pressable accessibilityRole="button" onPress={() => setSources((x) => x.filter((_, j) => j !== i))} style={{ minHeight: 44, justifyContent: 'center' }}><T v="h3" style={{ color: color.danger, fontSize: 13 }}>Remove</T></Pressable>
          </Row>
        </Card>
      ))}
      <Card style={{ borderStyle: 'dashed' }}>
        <Field label="Source" value={srcTitle} onChangeText={setSrcTitle} placeholder="National Archives of Nigeria, Ibadan" />
        <Field label="Link (optional)" value={srcUrl} onChangeText={setSrcUrl} placeholder="https://" autoCapitalize="none" keyboardType="url" />
        {err.src ? <T v="caption" style={{ color: color.danger, marginBottom: 8 }}>{err.src}</T> : null}
        <Button title="Add source" icon="plus" kind="secondary" small onPress={addSource} />
      </Card>
      {isAdmin ? <View style={{ marginTop: 12 }}><Toggle label="Publish now" sub="Off: save it to the review queue instead" value={publish} onChange={setPublish} /></View> : null}
    </Screen>
  );
}
