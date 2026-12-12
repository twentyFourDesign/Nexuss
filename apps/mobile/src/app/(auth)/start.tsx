import { router } from 'expo-router';
import { Image, View } from 'react-native';
import { Button, Screen, T, useWide } from '../../components/ui';
import { useStore } from '../../lib/store';
import { cloudConfigured } from '../../lib/supabase';
import { color, font } from '../../theme';

export default function Start() {
  const startDemo = useStore((s) => s.startDemo);
  const wide = useWide();
  return (
    <Screen maxWidth={520}
      footer={
        <View style={{ gap: 10 }}>
          <Button title="Get started" onPress={() => router.push('/sign-in')} disabled={!cloudConfigured} />
          <Button title="Explore a sample family" kind="secondary" onPress={() => { startDemo(); router.replace('/'); }} />
          {!cloudConfigured ? (
            <T v="caption" style={{ textAlign: 'center' }}>Accounts are switched off in this build. Add the Supabase keys to turn them on.</T>
          ) : null}
        </View>
      }>
      <View style={{ alignItems: 'center', paddingTop: wide ? 60 : 50, gap: 18 }}>
        <Image source={require('../../../assets/logo-mark.png')} style={{ width: 120, height: 120 }} accessibilityLabel="Nexuss logo" />
        <T v="h1" style={{ fontSize: 34, letterSpacing: 4, color: color.emerald, lineHeight: 40 }}>NEXUSS</T>
        <T v="eyebrow" style={{ letterSpacing: 2 }}>{"Connecting Nigeria's stories"}</T>
        <T v="story" style={{ textAlign: 'center', fontSize: 20, lineHeight: 30, marginTop: 18, fontFamily: font.serifMedium, maxWidth: 380 }}>
          Map your family, keep its stories, and see the history it lived through.
        </T>
        <View style={{ gap: 10, marginTop: 12, alignSelf: 'stretch', maxWidth: 380, marginHorizontal: 'auto' }}>
          {[
            ['Build your family tree together', 'Parents, grandparents, cousins and in-laws'],
            ['Keep stories in one place', 'Memories, milestones and documents'],
            ['Works without a connection', 'Changes save on your phone and sync later'],
          ].map(([a, b]) => (
            <View key={a} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color.bronze, marginTop: 8 }} />
              <View style={{ flex: 1 }}><T v="h3">{a}</T><T v="caption">{b}</T></View>
            </View>
          ))}
        </View>
      </View>
    </Screen>
  );
}
