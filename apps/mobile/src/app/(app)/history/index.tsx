import { router } from 'expo-router';
import { View } from 'react-native';
import { DateBox, EntryCard, LoadState, useLoad, VerifiedTag } from '../../../components/history';
import { Button, Card, Field, Header, Icon, Row, Screen, Section, Serif, T, useWide } from '../../../components/ui';
import { categoryCounts, listEntries, onThisDay, recentEntries } from '../../../lib/history';
import { CATEGORIES, SUBJECTS } from '../../../lib/subjects';
import { useStore } from '../../../lib/store';
import { color } from '../../../theme';
import { useState } from 'react';

export default function HistoryHome() {
  const wide = useWide();
  const mode = useStore((s) => s.mode);
  const now = new Date();
  const [q, setQ] = useState('');
  const { data, error, loading } = useLoad(async () => {
    const [featured, counts, recent, today] = await Promise.all([listEntries({ featured: true }, 1), categoryCounts(), recentEntries(4), onThisDay(now.getMonth() + 1, now.getDate())]);
    return { featured: featured[0], counts, recent, today };
  });

  return (
    <Screen>
      <Header back="Back" title="Country history" sub="Nigeria's story, checked by Nexuss admins before it is listed." right={<VerifiedTag />} />
      <Field label="Search" value={q} onChangeText={setQ} placeholder="A year, event, place or person" returnKeyType="search"
        onSubmitEditing={() => q.trim() && router.push({ pathname: '/history/browse', params: { q: q.trim() } })} />
      <LoadState loading={loading} error={error} empty={!data}>
        {data ? (
          <View>
            {data.featured ? (
              <Card onPress={() => router.push(`/history/${data.featured.id}`)} style={{ backgroundColor: color.emerald, borderColor: color.emerald }}>
                <T v="eyebrow" style={{ color: color.sand }}>Featured</T>
                <Serif size={22} style={{ color: color.white, marginTop: 6 }}>{data.featured.title}</Serif>
                <T v="caption" style={{ color: color.sand, marginTop: 4 }}>{data.featured.place ?? ''}</T>
              </Card>
            ) : null}

            <Card onPress={() => router.push('/history/today')} style={{ marginTop: 12 }} accessibilityLabel="Today in History">
              <Row gap={14}>
                <DateBox e={{ day: now.getDate(), month: now.getMonth() + 1, year: null }} size={52} />
                <View style={{ flex: 1 }}>
                  <T v="h3">Today in History</T>
                  <T v="caption">{data.today.length ? `${data.today.length} memorable ${data.today.length === 1 ? 'date' : 'dates'} today` : 'Nothing listed for today yet'}</T>
                </View>
                <Icon name="chev" color={color.muted} />
              </Row>
            </Card>

            <Card onPress={() => router.push('/history/timelines')} style={{ marginTop: 10 }} accessibilityLabel="Timelines">
              <Row gap={14}>
                <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: color.sand, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="clock" color={color.emerald} />
                </View>
                <View style={{ flex: 1 }}>
                  <T v="h3">Timelines</T>
                  <T v="caption">Babangida, Abacha, the Abiolas, Awolowo, politics since 1999 and more</T>
                </View>
                <Icon name="chev" color={color.muted} />
              </Row>
            </Card>

            <Section title="Browse by category">
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {CATEGORIES.map((c) => (
                  <Card key={c.id} onPress={() => router.push({ pathname: '/history/browse', params: { category: c.id } })}
                    style={{ width: wide ? '23.5%' : '48.5%', paddingVertical: 10, paddingHorizontal: 12 }}>
                    <Row gap={10}><Icon name={c.icon} color={color.emerald} /><View><T v="h3" style={{ fontSize: 14 }}>{c.label}</T><T v="caption">{data.counts[c.id] ?? 0}</T></View></Row>
                  </Card>
                ))}
              </View>
            </Section>

            <Section title="Memorable dates by subject" action="All" onAction={() => router.push('/history/browse')}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {SUBJECTS.map((s) => (
                  <Button key={s.id} title={s.label} kind="secondary" small onPress={() => router.push({ pathname: '/history/browse', params: { subject: s.id } })} style={{ paddingHorizontal: 12 }} />
                ))}
              </View>
            </Section>

            <Section title="Recently added">
              {data.recent.map((e) => <EntryCard key={e.id} e={e} />)}
            </Section>
          </View>
        ) : null}
      </LoadState>

      <Section title="Contribute">
        <Row style={{ flexWrap: 'wrap' }}>
          <Button title="Suggest an entry" icon="plus" onPress={() => router.push('/history/submit')} style={{ flexGrow: 1, flexBasis: 180 }} />
          <Button title="My submissions" kind="secondary" onPress={() => router.push('/history/mine')} style={{ flexGrow: 1, flexBasis: 180 }} />
        </Row>
        {mode !== 'cloud' ? <T v="caption" style={{ marginTop: 8 }}>Sample content for design review. Real entries come from your Nexuss admins.</T> : null}
      </Section>
    </Screen>
  );
}
