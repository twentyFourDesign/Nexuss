import { router, usePathname } from 'expo-router';
import { Image, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../lib/store';
import { color, font, radius } from '../theme';
import type { IconName } from './icons';
import { Icon, Row, T } from './ui';

export const TABS: { href: '/' | '/tree' | '/archive' | '/you'; label: string; icon: IconName }[] = [
  { href: '/', label: 'Home', icon: 'home' },
  { href: '/tree', label: 'Tree', icon: 'tree' },
  { href: '/archive', label: 'Archive', icon: 'file' },
  { href: '/you', label: 'You', icon: 'user' },
];

const EXTRA: { href: '/timeline' | '/history' | '/admin' | '/stories' | '/hints' | '/store' | '/orgs'; label: string; icon: IconName; admin?: boolean }[] = [
  { href: '/timeline', label: 'Timeline', icon: 'share' },
  { href: '/history', label: 'Country history', icon: 'globe' },
  { href: '/stories', label: 'Oral history', icon: 'mic' },
  { href: '/hints', label: 'Hints', icon: 'wand' },
  { href: '/store', label: 'Store', icon: 'cart' },
  { href: '/orgs', label: 'Organizations', icon: 'bank' },
  { href: '/admin', label: 'Review queue', icon: 'shield', admin: true },
];

const isActive = (path: string, href: string) => (href === '/' ? path === '/' : path.startsWith(href));

export function Logo({ size = 28, withName = true }: { size?: number; withName?: boolean }) {
  return (
    <Row gap={8}>
      <Image source={require('../../assets/logo-mark.png')} style={{ width: size, height: size }} accessibilityIgnoresInvertColors />
      {withName ? <Text style={{ fontFamily: font.bold, fontSize: size * 0.55, letterSpacing: 2, color: color.emerald }}>NEXUSS</Text> : null}
    </Row>
  );
}

/** Phone navigation: four tabs with the Add button in the middle. */
export function BottomBar() {
  const path = usePathname();
  const ins = useSafeAreaInsets();
  const tab = (t: (typeof TABS)[number]) => {
    const on = isActive(path, t.href);
    return (
      <Pressable key={t.href} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.label}
        onPress={() => router.navigate(t.href)} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 52, gap: 2 }}>
        <Icon name={t.icon} size={22} color={on ? color.emerald : color.muted} />
        <Text style={{ fontFamily: on ? font.semibold : font.regular, fontSize: 11, color: on ? color.emerald : color.muted }}>{t.label}</Text>
      </Pressable>
    );
  };
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: color.white, borderTopWidth: 1, borderTopColor: color.line, paddingBottom: Math.max(ins.bottom, 6), paddingTop: 4 }}>
      {tab(TABS[0])}{tab(TABS[1])}
      <View style={{ flex: 1, alignItems: 'center' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Add" onPress={() => router.push('/add')}
          style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: color.emerald, alignItems: 'center', justifyContent: 'center', marginTop: -22, borderWidth: 4, borderColor: color.parchment }}>
          <Icon name="plus" size={24} color={color.white} strokeWidth={2.2} />
        </Pressable>
      </View>
      {tab(TABS[2])}{tab(TABS[3])}
    </View>
  );
}

/** Desktop and tablet navigation. */
export function Sidebar() {
  const path = usePathname();
  const treeName = useStore((s) => s.treeName);
  const mode = useStore((s) => s.mode);
  const isAdmin = useStore((s) => s.isAdmin);
  return (
    <View style={{ width: 248, backgroundColor: color.white, borderRightWidth: 1, borderRightColor: color.line, paddingVertical: 22, paddingHorizontal: 14 }}>
      <View style={{ paddingHorizontal: 8, marginBottom: 22 }}><Logo size={30} /></View>
      <Pressable accessibilityRole="button" onPress={() => router.push('/add')}
        style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 46, borderRadius: radius.md, backgroundColor: color.emerald, marginBottom: 16 }}>
        <Icon name="plus" size={18} color={color.white} />
        <Text style={{ fontFamily: font.semibold, fontSize: 15, color: color.white }}>Add</Text>
      </Pressable>
      {[...TABS.slice(0, 3), ...EXTRA.filter((e) => !e.admin || isAdmin), TABS[3]].map((t) => {
        const on = isActive(path, t.href) || (t.href === '/tree' && path.startsWith('/person'));
        return (
          <Pressable key={t.href} accessibilityRole="link" accessibilityState={{ selected: on }} onPress={() => router.navigate(t.href)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, height: 44, borderRadius: radius.md, paddingHorizontal: 12, backgroundColor: on ? color.emeraldTint : 'transparent' }}>
            <Icon name={t.icon} color={on ? color.emerald : color.muted} />
            <Text style={{ fontFamily: on ? font.semibold : font.regular, fontSize: 15, color: on ? color.emerald : color.slate }}>{t.label === 'Tree' ? 'Family tree' : t.label}</Text>
          </Pressable>
        );
      })}
      <View style={{ flex: 1 }} />
      <View style={{ borderWidth: 1, borderColor: color.line, borderRadius: radius.md, padding: 12 }}>
        <T v="caption">{mode === 'demo' ? 'Demo mode' : 'Family tree'}</T>
        <T v="h3" style={{ fontSize: 14 }} numberOfLines={2}>{treeName}</T>
      </View>
    </View>
  );
}
