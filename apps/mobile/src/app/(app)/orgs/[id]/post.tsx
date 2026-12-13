import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { DateField } from '../../../../components/forms';
import { useLoad } from '../../../../components/history';
import { Banner, Button, Chips, Field, Header, Screen, T, Toggle } from '../../../../components/ui';
import { getOrg, savePost, suggestPost, type OrgPost } from '../../../../lib/orgs';
import { SUBJECTS } from '../../../../lib/subjects';
import type { PartialDate } from '../../../../lib/types';

export default function OrgPostEdit() {
  const { id, post } = useLocalSearchParams<{ id: string; post?: string }>();
  const { data } = useLoad(() => getOrg(id), [id]);
  const existing = data?.posts.find((p) => p.id === post);
  const editor = data?.role === 'owner' || data?.role === 'editor';
  return data ? <Form key={existing?.id ?? 'new'} orgId={id} existing={existing} editor={editor} verified={data.org.verification_status === 'verified'} /> : <Screen><Header back="Back" title="New post" /></Screen>;
}

function Form({ orgId, existing, editor, verified }: { orgId: string; existing?: OrgPost; editor: boolean; verified: boolean }) {
  const [kind, setKind] = useState<OrgPost['kind']>(existing?.kind ?? 'memorable_date');
  const [title, setTitle] = useState(existing?.title ?? '');
  const [body, setBody] = useState(existing?.body ?? '');
  const [date, setDate] = useState<PartialDate | null | undefined>(existing?.event_date ?? null);
  const [subjects, setSubjects] = useState<string[]>(existing?.subjects ?? []);
  const [suggest, setSuggest] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async (publish: boolean) => {
    if (title.trim().length < 2) { setErr('Give it a title.'); return; }
    if (date === undefined) { setErr('Check the date.'); return; }
    if (kind === 'memorable_date' && (!date || date.length < 10)) { setErr('A memorable date needs a day, month and year.'); return; }
    setBusy(true); setErr(null);
    try {
      const pid = await savePost({ id: existing?.id, org_id: orgId, kind, title: title.trim(), body: body.trim(), event_date: date ?? null, subjects, status: publish ? 'published' : 'draft' });
      if (publish && suggest && kind === 'memorable_date') await suggestPost(pid);
      router.replace(`/orgs/${orgId}`);
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  };

  return (
    <Screen footer={editor ? <Button title="Publish to our page" onPress={() => save(true)} busy={busy} /> : <Button title="Save draft for an editor" onPress={() => save(false)} busy={busy} />}>
      <Header back="Back" title={existing ? 'Edit post' : 'New post'} sub={editor ? undefined : 'As a contributor, your post is saved as a draft for an editor to publish.'} />
      {err ? <Banner tone="red"><T v="body">{err}</T></Banner> : null}
      <Chips value={kind} onChange={setKind} options={[{ value: 'memorable_date', label: 'Memorable date' }, { value: 'milestone', label: 'Milestone' }, { value: 'announcement', label: 'Announcement' }]} />
      <Field label="Title" value={title} onChangeText={setTitle} placeholder="First shop opens at Onitsha Main Market" maxLength={200} />
      <DateField label="Date" value={existing?.event_date ?? null} onChange={setDate} />
      <Chips label="Subjects (up to 3)" value={subjects} onChange={(s) => setSubjects((c) => (c.includes(s) ? c.filter((x) => x !== s) : c.length >= 3 ? c : [...c, s]))} options={SUBJECTS.map((s) => ({ value: s.id, label: s.label }))} />
      <Field label="Story" value={body} onChangeText={setBody} multiline maxLength={10000} />
      {editor && kind === 'memorable_date' && verified && !existing?.history_entry_id ? (
        <Toggle label="Suggest for Memorable Dates" sub="Reviewed by Nexuss before it is listed for everyone" value={suggest} onChange={setSuggest} />
      ) : null}
      {editor && !existing ? <Button title="Save as draft" kind="ghost" small onPress={() => save(false)} style={{ marginTop: 10, alignSelf: 'flex-start' }} /> : null}
    </Screen>
  );
}
