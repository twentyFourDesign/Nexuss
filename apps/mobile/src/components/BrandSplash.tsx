import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, StyleSheet, View } from 'react-native';
import { color, font } from '../theme';

/** Same image and size as the native splash (app.json, expo-splash-screen imageWidth). */
const SPLASH = 220;
/** The mark's core sits this far above the centre of the splash image (points). */
const CORE_DY = -17;
const PILLARS = ['Lineage', 'Culture', 'Milestones', 'History'];

/**
 * The launch animation. It starts exactly where the native splash leaves off (the lockup on
 * parchment), lifts the logo, reveals the tagline and what Nexuss keeps, then fades into the
 * app. About two seconds; skipped straight to the app when the user has reduced motion on.
 */
export function BrandSplash({ onDone }: { onDone: () => void }) {
  const [gone, setGone] = useState(false);
  const [lift] = useState(() => new Animated.Value(0));
  const [tag] = useState(() => new Animated.Value(0));
  const [pillars] = useState(() => PILLARS.map(() => new Animated.Value(0)));
  const [ring] = useState(() => new Animated.Value(0));
  const [out] = useState(() => new Animated.Value(1));

  useEffect(() => {
    let cancelled = false;
    const finish = () => { if (!cancelled) { setGone(true); onDone(); } };
    void AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((reduce) => {
      if (cancelled) return;
      if (reduce) {
        Animated.timing(out, { toValue: 0, duration: 250, useNativeDriver: true }).start(finish);
        return;
      }
      const ease = Easing.out(Easing.cubic);
      Animated.sequence([
        Animated.parallel([
          Animated.timing(lift, { toValue: 1, duration: 520, easing: ease, useNativeDriver: true }),
          Animated.timing(ring, { toValue: 1, duration: 1100, easing: ease, useNativeDriver: true }),
          Animated.timing(tag, { toValue: 1, duration: 420, delay: 260, easing: ease, useNativeDriver: true }),
          Animated.stagger(110, pillars.map((v) => Animated.timing(v, { toValue: 1, duration: 320, delay: 520, easing: ease, useNativeDriver: true }))),
        ]),
        Animated.delay(650),
        Animated.timing(out, { toValue: 0, duration: 380, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ]).start(finish);
    });
    return () => { cancelled = true; };
  }, [lift, tag, pillars, ring, out, onDone]);

  if (gone) return null;
  const up = lift.interpolate({ inputRange: [0, 1], outputRange: [0, -64] });
  const scale = lift.interpolate({ inputRange: [0, 1], outputRange: [1, 0.9] });
  const rise = (v: Animated.Value) => ({ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] });

  return (
    <Animated.View style={[StyleSheet.absoluteFill, s.wrap, { opacity: out }]} accessibilityLabel="Nexuss. Connecting Nigeria's Stories." accessible>
      <Animated.View style={{ transform: [{ translateY: up }, { scale }] }}>
        <Animated.View style={[s.ring, { left: SPLASH / 2 - 60, top: SPLASH / 2 + CORE_DY - 60, opacity: ring.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 0.6, 0] }), transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.9, 2.3] }) }] }]} />
        <Image source={require('../../assets/splash-icon.png')} style={{ width: SPLASH, height: SPLASH }} />
      </Animated.View>
      <View style={s.below}>
        <Animated.Text style={[s.tagline, rise(tag)]}>{"CONNECTING NIGERIA'S STORIES"}</Animated.Text>
        <View style={s.pillars}>
          {PILLARS.map((p, i) => (
            <Animated.View key={p} style={[{ flexDirection: 'row', alignItems: 'center' }, rise(pillars[i])]}>
              {i ? <View style={s.dot} /> : null}
              <Animated.Text style={s.pillar}>{p}</Animated.Text>
            </Animated.View>
          ))}
        </View>
      </View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  wrap: { backgroundColor: color.parchment, alignItems: 'center', justifyContent: 'center', zIndex: 100 },
  ring: { position: 'absolute', width: 120, height: 120, borderRadius: 60, borderWidth: 2, borderColor: color.bronze },
  below: { position: 'absolute', top: '50%', marginTop: 40, alignItems: 'center', gap: 14, paddingHorizontal: 24 },
  tagline: { fontFamily: font.semibold, fontSize: 12, letterSpacing: 2.4, color: color.bronzeDark },
  pillars: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' },
  pillar: { fontFamily: font.serifItalic, fontSize: 17, color: color.slate },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: color.emerald, marginHorizontal: 10 },
});
