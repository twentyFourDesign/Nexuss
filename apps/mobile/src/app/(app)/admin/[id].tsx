import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { LoadState, useLoad } from '../../../components/history';
import { Banner, Button, Card, Field, Header, Icon, Row, Screen, Section, Serif, T, Tag } from '../../../components/ui';
import { formatDate } from '../../../lib/dates';
import { getEntry, review, setFeatured } from '../../../lib/history';
import { categoryLabel, subjectLabel } from '../../../lib/subjects';
import { color } from '../../../theme';

const CHECKS = ['The date matches the source', 'Names are spelled correctly', 'No private details of living people', 'The source opens and is credible', 'Neutral wording, no abuse'];

export default function ReviewEntry() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: e, error, loading } = useLoad(() => getEntry(id), [id]);
  const [checked, setChecked] = useState<number[]>([]);
  const [note, setNote] = useState('');
  const [feature, setFeature] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const decide = async (d: 'approved' | 'changes' | 'declined') => {
    if (d !== 'approved' && !note.trim()) { setErr('Write a note so the contributor knows what to change.'); return; }
    if (d === 'approved' && checked.length < CHECKS.length) { setErr('Tick every check before approving.'); return; }
    setBusy(true); setErr(null);
    try { await review(id, d, note.trim() || null); if (d === 'approved' && feature) await setFeatured(id, true); router.replace('/admin'); }
    catch (x) { setErr((x as Error).message); setBusy(false); }
  };

  return (
    <Screen footer={
      <View style={{ gap: 8 }}>
        <Row><Button title="Approve" onPress={() => decide('approved')} busy={busy} style={{ flex: 1.3 }} /><Button title="Ask for changes" kind="secondary" onPress={() => decide('changes')} style={{ flex: 1 }} /></Row>
        <Button title="Decline" kind="danger" small onPress={() => decide('declined')} />
      </View>
    }>
      <Header back="Queue" title="Review entry" />
      <LoadState loading={loading} error={error} empty={!e}>
        {e ? (
          <View>
            <Card>
              <T v="eyebrow">{[formatDate(e.event_date), categoryLabel(e.category), e.place].filter(Boolean).join(' · ')}{e.recurring ? ' · every year' : ''}</T>
              <Serif size={20} style={{ marginTop: 4 }}>{e.title}</Serif>
              <T v="story" style={{ marginTop: 8 }}>{e.body || 'No description.'}</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>{e.subjects.map((s) => <Tag key={s} label={subjectLabel(s)} tone="grey" />)}</View>
            </Card>
            <Section title="Sources">
              {e.sources.map((s, i) => (
                <Pressable key={i} accessibilityRole="link" disabled={!s.url} onPress={() => s.url && Linking.openURL(s.url)} style={{ minHeight: 44, justifyContent: 'center' }}>
                  <T v="body" style={{ color: s.url ? color.emerald : color.slate }}>{s.title}{s.url ? ' · open' : ''}</T>
                </Pressable>
              ))}
            </Section>
            <Section title="Check before approving">
              {CHECKS.map((c, i) => {
                const on = checked.includes(i);
                return (
                  <Pressable key={c} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => setChecked((x) => (on ? x.filter((y) => y !== i) : [...x, i]))}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
                    <View style={{ width: 22, height: 22, borderRadius: 5, borderWidth: 2, borderColor: color.emerald, backgroundColor: on ? color.emerald : color.white, alignItems: 'center', justifyContent: 'center' }}>
                      {on ? <Icon name="check" size={14} color={color.white} /> : null}
                    </View>
                    <T v="body">{c}</T>
                  </Pressable>
                );
              })}
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: feature }} onPress={() => setFeature((f) => !f)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
                <View style={{ width: 22, height: 22, borderRadius: 5, borderWidth: 2, borderColor: color.bronze, backgroundColor: feature ? color.bronze : color.white }} />
                <T v="body">Feature on Country history</T>
              </Pressable>
            </Section>
            {err ? <Banner tone="red"><T v="body">{err}</T></Banner> : null}
            <Field label="Note to the contributor" value={note} onChangeText={setNote} multiline placeholder="Needed when asking for changes or declining" maxLength={1000} />
          </View>
        ) : null}
      </LoadState>
    </Screen>
  );
}
