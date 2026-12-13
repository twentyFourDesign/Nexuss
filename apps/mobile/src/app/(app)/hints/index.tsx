import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { LoadState, useLoad } from '../../../components/history';
import { PersonAvatar } from '../../../components/media';
import { Banner, Button, Card, Chips, Empty, Field, Header, Row, Screen, Section, Serif, T, Tag } from '../../../components/ui';
import { fullName } from '../../../lib/family';
import { answerRequest, fetchHintStates, fetchMatches, listRequests, sendConnect, setHintState, type ConnectRequest, type Match } from '../../../lib/hints';
import { historyHints } from '../../../lib/hintRules';
import { listEntries } from '../../../lib/history';
import { canEdit, usePeople, useStore } from '../../../lib/store';
import { color } from '../../../theme';

type View_ = 'new' | 'saved' | 'dismissed';

export default function Hints() {
  const people = usePeople();
  const { people: byId, role, selfId, mode, hintStates } = useStore();
  const [tab, setTab] = useState<View_>('new');
  const [asking, setAsking] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [note, setNote] = useState<{ tone: 'green' | 'red'; text: string } | null>(null);
  const { data, error, loading, reload } = useLoad(async () => {
    const [matches, entries, , requests] = await Promise.all([fetchMatches(), listEntries({}, 500), fetchHintStates(), listRequests()]);
    return { matches, history: historyHints(people, entries), requests };
  }, [people.length]);
  const editable = canEdit(role);

  const state = (key: string) => hintStates[key] ?? 'new';
  const show = (key: string) => state(key) === tab;
  const mark = async (key: string, s: 'saved' | 'dismissed') => { try { await setHintState(key, s); } catch (e) { setNote({ tone: 'red', text: (e as Error).message }); } };
  const ask = async (m: Match) => {
    if (msg.trim().length < 5) { setNote({ tone: 'red', text: 'Write a short message, for example how you think you are related.' }); return; }
    try { await sendConnect(m, msg.trim(), selfId && byId[selfId] ? fullName(byId[selfId]) : null); setAsking(null); setMsg(''); setNote({ tone: 'green', text: 'Sent. If they accept, you will get a code to view their tree.' }); reload(); }
    catch (e) { setNote({ tone: 'red', text: (e as Error).message }); }
  };
  const answer = async (r: ConnectRequest, accept: boolean) => {
    try { const code = await answerRequest(r.id, accept); setNote({ tone: 'green', text: accept ? `Accepted. They can now view your tree with code ${code}.` : 'Declined.' }); reload(); }
    catch (e) { setNote({ tone: 'red', text: (e as Error).message }); }
  };

  const matches = (data?.matches ?? []).filter((m) => show(`match:${m.match_id}`));
  const hist = (data?.history ?? []).filter((h) => show(h.key));
  const sentTo = new Set((data?.requests.sent ?? []).map((r) => r.to_person));
  const incoming = (data?.requests.received ?? []).filter((r) => r.status === 'pending');
  const accepted = (data?.requests.sent ?? []).filter((r) => r.status === 'accepted');

  const actions = (key: string) => editable ? (
    <Row style={{ marginTop: 10 }}>
      {tab !== 'saved' ? <Button title="Save" kind="secondary" small onPress={() => mark(key, 'saved')} style={{ flex: 1 }} /> : null}
      {tab !== 'dismissed' ? <Button title="Not relevant" kind="ghost" small onPress={() => mark(key, 'dismissed')} style={{ flex: 1 }} /> : null}
    </Row>
  ) : null;

  return (
    <Screen>
      <Header back="Back" title="Hints" sub="Possible relatives in other families, and history your family lived through." />
      {note ? <Banner tone={note.tone}><T v="body">{note.text}</T></Banner> : null}
      {incoming.map((r) => (
        <Card key={r.id} style={{ borderColor: color.bronze, marginBottom: 10 }}>
          <T v="eyebrow">Another family wants to connect</T>
          <T v="h3" style={{ marginTop: 4 }}>{r.from_name ?? 'A Nexuss family'} · about {fullName(byId[r.to_person])}</T>
          <T v="story" style={{ marginTop: 6 }}>{r.message}</T>
          <Row style={{ marginTop: 10 }}><Button title="Let them view our tree" small onPress={() => answer(r, true)} style={{ flex: 1.4 }} /><Button title="Decline" kind="secondary" small onPress={() => answer(r, false)} style={{ flex: 1 }} /></Row>
        </Card>
      ))}
      {accepted.map((r) => (
        <Banner key={r.id} tone="green" icon="check"><T v="body">A family accepted your request. Join their tree with code {r.invite_code} under You, then Join another family tree.</T></Banner>
      ))}
      <Chips value={tab} onChange={setTab} options={[{ value: 'new', label: 'New' }, { value: 'saved', label: 'Saved' }, { value: 'dismissed', label: 'Not relevant' }]} />
      <LoadState loading={loading} error={error} empty={!data}>
        <Section title="Possible matches in other families">
          {mode !== 'cloud' ? <T v="caption" style={{ marginBottom: 8 }}>Sample match for design review.</T> : null}
          {matches.length ? matches.map((m) => {
            const mine = byId[m.person_id];
            const key = `match:${m.match_id}`;
            return (
              <Card key={key} style={{ marginBottom: 10 }}>
                <Row style={{ justifyContent: 'space-between' }}><T v="eyebrow">{m.other_tree}</T><Tag label={m.score >= 80 ? 'Strong match' : 'Possible match'} tone={m.score >= 80 ? 'green' : 'bronze'} /></Row>
                <Serif size={18} style={{ marginTop: 4 }}>{m.given_name} {m.family_name}{m.birth_year ? `, born ${m.birth_year}` : ''}</Serif>
                <T v="caption">{[m.birth_place, m.death_year ? `died ${m.death_year}` : null].filter(Boolean).join(' · ')}</T>
                <Row gap={8} style={{ marginTop: 8 }}><PersonAvatar person={mine} size={28} /><T v="caption">Could be {fullName(mine)} in your tree</T></Row>
                {sentTo.has(m.match_id) ? <T v="caption" style={{ marginTop: 8, color: color.emerald }}>You asked this family to connect.</T> : editable && asking === key ? (
                  <View style={{ marginTop: 10 }}>
                    <Field label="Message to the other family" value={msg} onChangeText={setMsg} multiline placeholder="We think Lawrence is our grandfather. He taught in Enugu." maxLength={1000} />
                    <Button title="Send" small onPress={() => ask(m)} />
                  </View>
                ) : editable ? <Button title="Ask to connect" kind="bronze" small onPress={() => { setAsking(key); setNote(null); }} style={{ marginTop: 10 }} /> : null}
                {actions(key)}
              </Card>
            );
          }) : <T v="muted">{tab === 'new' ? 'No new matches. Matches appear when another family with the same surname allows it, for relatives who have died.' : 'Nothing here.'}</T>}
        </Section>
        <Section title="History your family lived through">
          {hist.length ? hist.slice(0, 20).map((h) => (
            <Card key={h.key} style={{ marginBottom: 10 }} onPress={() => router.push(`/history/${h.entry.id}`)} accessibilityLabel={h.entry.title}>
              <Row gap={10}>
                <PersonAvatar person={h.person} size={36} />
                <View style={{ flex: 1 }}>
                  <T v="eyebrow">{h.entry.year} · {h.reason}</T>
                  <Serif size={16} style={{ marginTop: 2 }}>{h.person.given_name} lived through: {h.entry.title}</Serif>
                </View>
              </Row>
              {editable && tab === 'new' ? (
                <Button title="Add their memory of it" kind="ghost" small style={{ alignSelf: 'flex-start', marginTop: 6 }}
                  onPress={() => router.push({ pathname: '/record/edit', params: { kind: 'story', person: h.person.id, title: `${h.person.given_name} and ${h.entry.title}`, date: h.entry.event_date ?? '', place: h.entry.place ?? '' } })} />
              ) : null}
              {actions(h.key)}
            </Card>
          )) : <Empty icon="wand" title="No history hints" body="Add birth years and places to people in your tree, and hints about the events they lived through will appear." />}
        </Section>
      </LoadState>
    </Screen>
  );
}
