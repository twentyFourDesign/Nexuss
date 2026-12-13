import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { EntryCard, useLoad } from '../../../components/history';
import { Banner, Button, Card, Chips, Empty, Header, Screen, Serif, T, Toggle } from '../../../components/ui';
import { formatDate, yearOf } from '../../../lib/dates';
import { fullName } from '../../../lib/family';
import { listEntries } from '../../../lib/history';
import { hideLivingNames } from '../../../lib/privacy';
import { usePeople, useStore } from '../../../lib/store';
import { sharePost } from '../../../lib/timeline';

/** Share a record to the public Timeline. Living relatives' names are always replaced with initials. */
export default function Share() {
  const { record } = useLocalSearchParams<{ record: string }>();
  const { records, selfId, people: byId } = useStore();
  const people = usePeople();
  const r = records[record];
  const [showName, setShowName] = useState(true);
  const [comments, setComments] = useState(true);
  const [link, setLink] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const year = yearOf(r?.event_date);
  const { data: related } = useLoad(() => (year ? listEntries({ from: year, to: year }, 10) : Promise.resolve([])), [year]);
  const title = useMemo(() => (r ? hideLivingNames(r.title, people) : ''), [r, people]);
  const body = useMemo(() => (r ? hideLivingNames(r.body, people) : ''), [r, people]);

  if (!r || r.deleted_at) return <Screen><Empty icon="book" title="Record not found" body="Open a story from your archive to share it." /></Screen>;
  const me = selfId ? byId[selfId] : undefined;
  const authorName = showName && me ? hideLivingNames(fullName(me), []) : null;

  const share = async () => {
    setBusy(true); setErr(null);
    try {
      const id = await sharePost({ title, body, event_date: r.event_date, place: r.place, kind: r.kind, author_name: authorName, allow_comments: comments, history_entry_id: link || null, source_record_id: r.id });
      router.replace(`/timeline/${id}`);
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  };

  return (
    <Screen footer={<Button title="Share publicly" icon="share" onPress={share} busy={busy} />}>
      <Header back="Back" title="Share to Timeline" sub="Anyone on Nexuss will be able to read this. You can unshare it at any time." />
      {err ? <Banner tone="red"><T v="body">{err}</T></Banner> : null}
      <Card>
        <T v="eyebrow">Preview · {[formatDate(r.event_date), r.place].filter(Boolean).join(' · ')}</T>
        <Serif size={18} style={{ marginTop: 4 }}>{title}</Serif>
        <T v="muted" numberOfLines={6} style={{ marginTop: 6 }}>{body}</T>
        <T v="caption" style={{ marginTop: 8 }}>By {authorName ?? 'a Nexuss family'}</T>
      </Card>
      <View style={{ marginTop: 12 }}>
        <Toggle label="Hide names of living people" sub="Always on for public posts" value onChange={() => {}} />
        <Toggle label="Show my name" sub={me ? fullName(me) : undefined} value={showName} onChange={setShowName} />
        <Toggle label="Allow comments" value={comments} onChange={setComments} />
      </View>
      {related?.length ? (
        <View style={{ marginTop: 16 }}>
          <Chips label={`Link to an event from ${year}`} value={link} onChange={(v) => setLink(v === link ? '' : v)} options={related.map((e) => ({ value: e.id, label: e.title.length > 38 ? e.title.slice(0, 36) + '…' : e.title }))} />
          {link ? <EntryCard e={related.find((e) => e.id === link)!} /> : null}
        </View>
      ) : null}
    </Screen>
  );
}
