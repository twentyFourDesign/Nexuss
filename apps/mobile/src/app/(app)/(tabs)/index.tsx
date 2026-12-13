import { router } from 'expo-router';
import { View } from 'react-native';
import { Logo } from '../../../components/nav';
import { RecordCard } from '../../../components/RecordCard';
import { SyncPill } from '../../../components/SyncPill';
import { Card, Empty, ListRow, Row, Section, Screen, Serif, T, useWide } from '../../../components/ui';
import { dateSortKey } from '../../../lib/dates';
import { childrenOf, connected, parentsOf } from '../../../lib/family';
import { canEdit, usePeople, useRecords, useRels, useStore } from '../../../lib/store';
import { color } from '../../../theme';
import { DateBox, useLoad } from '../../../components/history';
import { onThisDay } from '../../../lib/history';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default function Home() {
  const wide = useWide();
  const { selfId, people: byId, role } = useStore();
  const people = usePeople();
  const rels = useRels();
  const records = useRecords();
  const me = selfId ? byId[selfId] : undefined;
  const editable = canEdit(role);

  // Next steps: the most useful gaps in the tree, closest generations first.
  const steps: { title: string; sub: string; go: () => void }[] = [];
  if (me && editable) {
    const ps = parentsOf(me.id, rels);
    if (ps.length < 2) steps.push({ title: ps.length ? 'Add your other parent' : 'Add your parents', sub: 'Your tree grows from here', go: () => router.push({ pathname: '/person/edit', params: { relation: 'parent', of: me.id } }) });
    for (const p of ps) {
      if (parentsOf(p, rels).length < 2) {
        steps.push({ title: `Add ${byId[p]?.given_name || 'a parent'}'s parents`, sub: 'Your grandparents', go: () => router.push({ pathname: '/person/edit', params: { relation: 'parent', of: p } }) });
        break;
      }
    }
    if (role === 'owner' && useStore.getState().mode === 'cloud' && useStore.getState().members.length < 2) {
      steps.push({ title: 'Invite your family', sub: 'Parents and cousins can add what they know', go: () => router.push('/circle') });
    }
    if (!records.length) steps.push({ title: 'Write your first story', sub: 'A memory, in your own words', go: () => router.push({ pathname: '/record/edit', params: { kind: 'story' } }) });
    const unlinked = me ? people.filter((p) => !connected(me.id, rels).has(p.id)) : [];
    if (unlinked.length) steps.push({ title: `Link ${unlinked.length} ${unlinked.length === 1 ? 'person' : 'people'} to the tree`, sub: 'They are in your archive but not connected to anyone', go: () => router.push(`/person/${unlinked[0].id}`) });
  }

  const recent = [...records].sort((a, b) => (b.updated_at > a.updated_at ? 1 : -1)).slice(0, 3);
  const oldest = [...people].filter((p) => p.birth_date).sort((a, b) => dateSortKey(a.birth_date).localeCompare(dateSortKey(b.birth_date)))[0];
  const gens = me ? countGenerations(me.id, rels) : 0;

  return (
    <Screen>
      {!wide ? <View style={{ marginBottom: 14 }}><Logo /></View> : null}
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <View style={{ flex: 1, minWidth: 220 }}>
          <T v="h1">{greeting()}{me?.given_name ? `, ${me.given_name}` : ''}</T>
          <T v="muted" style={{ marginTop: 2 }}>
            Your tree has {people.length} {people.length === 1 ? 'person' : 'people'}{gens > 1 ? ` across ${gens} generations` : ''}.
          </T>
        </View>
        <SyncPill />
      </Row>

      <Card style={{ backgroundColor: color.emerald, borderColor: color.emerald, marginTop: 16 }} onPress={() => router.navigate('/tree')} accessibilityLabel="Open family tree">
        <T v="eyebrow" style={{ color: color.sand }}>Your family</T>
        <Serif size={21} style={{ color: color.white, marginTop: 6 }}>
          {oldest ? `From ${oldest.given_name} ${oldest.family_name}, born ${oldest.birth_date!.slice(0, 4)}, to today.` : 'Start mapping your family.'}
        </Serif>
        <Row style={{ marginTop: 12 }} gap={18}>
          <Stat n={people.length} label="People" />
          <Stat n={records.length} label="Records" />
          <Stat n={people.filter((p) => !p.is_living).length} label="Remembered" />
        </Row>
      </Card>

      <TodayCard />

      {steps.length ? (
        <Section title="Next steps">
          <Card style={{ paddingVertical: 4 }}>
            {steps.slice(0, 3).map((s) => <ListRow key={s.title} icon="plus" title={s.title} sub={s.sub} onPress={s.go} />)}
          </Card>
        </Section>
      ) : null}

      <Section title="From your archive" action={records.length ? 'See all' : undefined} onAction={() => router.navigate('/archive')}>
        {recent.length ? recent.map((r) => <RecordCard key={r.id} r={r} people={byId} />) : (
          <Card><Empty icon="book" title="No stories yet" body="Stories, milestones and documents you add appear here." action={editable ? 'Write a story' : undefined} onAction={() => router.push({ pathname: '/record/edit', params: { kind: 'story' } })} /></Card>
        )}
      </Section>
    </Screen>
  );
}

function TodayCard() {
  const now = new Date();
  const { data } = useLoad(() => onThisDay(now.getMonth() + 1, now.getDate()));
  const top = data?.[0];
  return (
    <Card onPress={() => router.push('/history/today')} style={{ marginTop: 12 }} accessibilityLabel="Today in History">
      <Row gap={14} style={{ alignItems: 'flex-start' }}>
        <DateBox e={{ day: now.getDate(), month: now.getMonth() + 1, year: null }} size={52} />
        <View style={{ flex: 1 }}>
          <T v="eyebrow">Today in History</T>
          <Serif size={16} style={{ marginTop: 2 }}>{top ? `${top.year}: ${top.title}` : 'See what happened on this day'}</Serif>
          {data && data.length > 1 ? <T v="caption">and {data.length - 1} more</T> : null}
        </View>
      </Row>
    </Card>
  );
}

const Stat = ({ n, label }: { n: number; label: string }) => (
  <View><T v="h2" style={{ color: color.white }}>{n}</T><T v="caption" style={{ color: color.sand }}>{label}</T></View>
);

function countGenerations(id: string, rels: ReturnType<typeof useRels>): number {
  const up = (x: string, seen = new Set<string>()): number => {
    if (seen.has(x)) return 0; seen.add(x);
    return 1 + Math.max(0, ...parentsOf(x, rels).map((p) => up(p, seen)));
  };
  const down = (x: string, seen = new Set<string>()): number => {
    if (seen.has(x)) return 0; seen.add(x);
    return 1 + Math.max(0, ...childrenOf(x, rels).map((c) => down(c, seen)));
  };
  return up(id) + down(id) - 1;
}
