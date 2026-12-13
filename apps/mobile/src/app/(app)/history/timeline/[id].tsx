import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { EntryCard, LoadState, useLoad } from '../../../../components/history';
import { Empty, Header, Screen, T } from '../../../../components/ui';
import { getTimeline } from '../../../../lib/history';
import { byYear } from '../../../../lib/historyFilter';
import { color } from '../../../../theme';

export default function TimelinePage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, loading } = useLoad(() => getTimeline(id), [id]);
  const t = data?.timeline;

  if (!loading && !error && !t) return <Screen><Empty icon="clock" title="Timeline not found" body="It may have been renamed or removed." action="All timelines" onAction={() => router.replace('/history/timelines')} /></Screen>;

  return (
    <Screen>
      <Header back="Back" title={t?.title ?? ''} sub={t ? `${t.period} · ${data?.entries.length ?? 0} events` : undefined} />
      <LoadState loading={loading} error={error} empty={!t}>
        {t ? (
          <View>
            <T v="story" style={{ fontSize: 16, lineHeight: 25, marginBottom: 16 }}>{t.summary}</T>
            {byYear(data?.entries ?? []).map((g) => (
              <View key={g.year} style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ width: 52, alignItems: 'center' }}>
                  <T v="label" style={{ color: color.emerald, marginTop: 14 }}>{String(g.year)}</T>
                  <View style={{ flex: 1, width: 2, backgroundColor: color.line, marginTop: 6 }} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  {g.entries.map((e) => <EntryCard key={e.id} e={e} showYear={false} />)}
                </View>
              </View>
            ))}
          </View>
        ) : null}
      </LoadState>
    </Screen>
  );
}
