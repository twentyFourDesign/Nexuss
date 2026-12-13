import { router } from 'expo-router';
import { View } from 'react-native';
import { LoadState, useLoad, VerifiedTag } from '../../../components/history';
import { Card, Header, Icon, Row, Screen, Serif, T } from '../../../components/ui';
import { listTimelines } from '../../../lib/history';
import { color } from '../../../theme';

/** Named timelines: a ruler's years, a life, or a theme such as scandals or political killings. */
export default function Timelines() {
  const { data, error, loading } = useLoad(listTimelines);
  return (
    <Screen>
      <Header back="Back" title="Timelines" sub="Eras, lives and themes, told in order with sources." right={<VerifiedTag />} />
      <LoadState loading={loading} error={error} empty={!data?.length}>
        {data?.map((t) => (
          <Card key={t.id} onPress={() => router.push(`/history/timeline/${t.id}`)} accessibilityLabel={`${t.title}, ${t.period}`} style={{ marginBottom: 10 }}>
            <Row gap={12} style={{ alignItems: 'flex-start' }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: color.sand, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="clock" color={color.emerald} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T v="eyebrow">{`${t.period} · ${t.count} ${t.count === 1 ? 'event' : 'events'}`}</T>
                <Serif size={18} style={{ marginTop: 2 }}>{t.title}</Serif>
                <T v="caption" numberOfLines={3} style={{ marginTop: 4 }}>{t.summary}</T>
              </View>
              <Icon name="chev" color={color.muted} />
            </Row>
          </Card>
        ))}
      </LoadState>
      <T v="caption" style={{ marginTop: 4, marginBottom: 16 }}>
        Each event links to its sources. Where a court ruled, the entry says what it decided; killings with no conviction are marked unsolved.
      </T>
    </Screen>
  );
}
