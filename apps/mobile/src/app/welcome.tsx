import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Image, NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, type ScrollViewInstance, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandIcon, type BrandIconName } from '../components/BrandIcon';
import { Button, T } from '../components/ui';
import { useStore } from '../lib/store';
import { cloudConfigured } from '../lib/supabase';
import { WELCOME_SLIDES } from '../lib/welcome';
import { color, font } from '../theme';

/** The rings behind each slide's emblem, echoing the mark's radiating weave. */
function Emblem({ icon, orbit }: { icon: BrandIconName | 'mark'; orbit: BrandIconName[] }) {
  const R = 116;
  return (
    <View style={{ width: R * 2 + 40, height: R * 2 + 40, alignItems: 'center', justifyContent: 'center' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {[R, R * 0.74].map((r) => (
        <View key={r} style={{ position: 'absolute', width: r * 2, height: r * 2, borderRadius: r, borderWidth: 1, borderColor: color.sand }} />
      ))}
      <View style={{ width: 128, height: 128, borderRadius: 64, backgroundColor: color.white, borderWidth: 1, borderColor: color.sand, alignItems: 'center', justifyContent: 'center', shadowColor: '#5A4520', shadowOpacity: 0.12, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 3 }}>
        {icon === 'mark'
          ? <Image source={require('../../assets/logo-mark.png')} style={{ width: 100, height: 100 }} />
          : <BrandIcon name={icon} size={76} />}
      </View>
      {orbit.map((o, i) => {
        const a = (-90 + (360 / orbit.length) * i + 35) * (Math.PI / 180);
        return (
          <View key={o} style={{ position: 'absolute', left: R + 20 + Math.cos(a) * R - 26, top: R + 20 + Math.sin(a) * R - 26 }}>
            <BrandIcon name={o} size={52} badge />
          </View>
        );
      })}
    </View>
  );
}

/** The welcome tour: what Nexuss is and everything it does, before the first sign-in. */
export default function Welcome() {
  const { replay } = useLocalSearchParams<{ replay?: string }>();
  const insets = useSafeAreaInsets();
  const seeIntro = useStore((s) => s.seeIntro);
  const startDemo = useStore((s) => s.startDemo);
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);
  const scroller = useRef<ScrollViewInstance>(null);
  const last = WELCOME_SLIDES.length - 1;

  const go = (i: number) => { scroller.current?.scrollTo({ x: i * width, animated: true }); setPage(i); };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => { if (width) setPage(Math.round(e.nativeEvent.contentOffset.x / width)); };
  const leave = (to: 'start' | 'signin' | 'demo') => {
    seeIntro();
    if (replay) return router.back();
    if (to === 'demo') { startDemo(); router.replace('/'); }
    else if (to === 'signin') router.replace('/sign-in');
    else router.replace('/start');
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.parchment, paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 16) }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, height: 52 }}>
        <T v="eyebrow" style={{ letterSpacing: 2.4 }}>Nexuss</T>
        {page < last ? (
          <Pressable accessibilityRole="button" onPress={() => go(last)} hitSlop={12} style={{ minHeight: 44, justifyContent: 'center' }}>
            <T v="h3" style={{ color: color.muted, fontSize: 15 }}>Skip</T>
          </Pressable>
        ) : null}
      </View>

      <View style={{ flex: 1 }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width ? (
          <ScrollView ref={scroller} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={onScroll} onScroll={onScroll} scrollEventThrottle={64}>
            {WELCOME_SLIDES.map((sl, i) => (
              <ScrollView key={sl.title} style={{ width }} contentContainerStyle={{ alignItems: 'center', paddingHorizontal: 24, paddingBottom: 24 }} accessibilityLabel={`Page ${i + 1} of ${WELCOME_SLIDES.length}`}>
                <Emblem icon={sl.icon} orbit={sl.orbit} />
                <View style={{ maxWidth: 440, alignSelf: 'stretch', marginTop: 6 }}>
                  <T v="eyebrow" style={{ textAlign: 'center' }}>{sl.eyebrow}</T>
                  <T v="h1" style={{ textAlign: 'center', marginTop: 8, fontSize: 28, lineHeight: 34 }}>{sl.title}</T>
                  <T v="story" style={{ textAlign: 'center', marginTop: 12, fontSize: 17, lineHeight: 27, color: color.muted }}>{sl.body}</T>
                  {sl.points.length ? (
                    <View style={{ marginTop: 20, gap: 12 }}>
                      {sl.points.map((p) => (
                        <View key={p.title} style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
                          <BrandIcon name={p.icon} size={44} badge />
                          <View style={{ flex: 1 }}>
                            <T v="h3">{p.title}</T>
                            <T v="caption">{p.sub}</T>
                          </View>
                        </View>
                      ))}
                    </View>
                  ) : null}
                  {sl.motto ? (
                    <T style={{ textAlign: 'center', marginTop: 22, fontFamily: font.serifItalic, fontSize: 16, color: color.bronzeDark }}>{sl.motto}</T>
                  ) : null}
                </View>
              </ScrollView>
            ))}
          </ScrollView>
        ) : null}
      </View>

      <View style={{ paddingHorizontal: 20, gap: 14, maxWidth: 480, width: '100%', alignSelf: 'center' }}>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }} accessibilityLabel={`Page ${page + 1} of ${WELCOME_SLIDES.length}`}>
          {WELCOME_SLIDES.map((sl, i) => (
            <Pressable key={sl.title} onPress={() => go(i)} accessibilityRole="button" accessibilityLabel={`Go to page ${i + 1}`} hitSlop={8}>
              <View style={{ width: i === page ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: i === page ? color.emerald : color.sand }} />
            </Pressable>
          ))}
        </View>
        {page < last ? (
          <Button title="Next" onPress={() => go(page + 1)} />
        ) : replay ? (
          <Button title="Done" onPress={() => leave('start')} />
        ) : (
          <View style={{ gap: 10 }}>
            <Button title="Get started" onPress={() => leave(cloudConfigured ? 'signin' : 'start')} />
            <Button title="Explore a sample family" kind="secondary" onPress={() => leave('demo')} />
          </View>
        )}
      </View>
    </View>
  );
}
