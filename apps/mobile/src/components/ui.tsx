import { router } from 'expo-router';
import type { ReactNode } from 'react';
import {
  ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, Text as RNText, TextInput, View,
  type StyleProp, type TextInputProps, type TextStyle, type ViewStyle, useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { color, font, radius, space, TOUCH, WIDE } from '../theme';
import { ICONS, type IconName } from './icons';

export const useWide = () => useWindowDimensions().width >= WIDE;

// ---------- Icon ----------
export function Icon({ name, size = 20, color: c = color.slate, strokeWidth = 1.8 }: { name: IconName; size?: number; color?: string; strokeWidth?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      {ICONS[name].map((el, i) => {
        const { t, ...a } = el as Record<string, string>;
        if (t === 'circle') return <Circle key={i} cx={a.cx} cy={a.cy} r={a.r} />;
        if (t === 'rect') return <Rect key={i} x={a.x} y={a.y} width={a.width} height={a.height} rx={a.rx} />;
        return <Path key={i} d={a.d} />;
      })}
    </Svg>
  );
}

// ---------- Text ----------
type TV = 'h1' | 'h2' | 'h3' | 'body' | 'muted' | 'caption' | 'label' | 'story' | 'eyebrow';
const tv: Record<TV, TextStyle> = {
  h1: { fontFamily: font.bold, fontSize: 26, lineHeight: 32, color: color.slate },
  h2: { fontFamily: font.semibold, fontSize: 20, lineHeight: 26, color: color.slate },
  h3: { fontFamily: font.semibold, fontSize: 16, lineHeight: 22, color: color.slate },
  body: { fontFamily: font.regular, fontSize: 15, lineHeight: 22, color: color.slate },
  muted: { fontFamily: font.regular, fontSize: 15, lineHeight: 22, color: color.muted },
  caption: { fontFamily: font.regular, fontSize: 13, lineHeight: 18, color: color.muted },
  label: { fontFamily: font.semibold, fontSize: 12, letterSpacing: 0.8, color: color.muted, textTransform: 'uppercase' },
  eyebrow: { fontFamily: font.semibold, fontSize: 11, letterSpacing: 1.2, color: color.bronzeDark, textTransform: 'uppercase' },
  story: { fontFamily: font.serif, fontSize: 16, lineHeight: 26, color: color.slate },
};
export function T({ v = 'body', style, children, numberOfLines }: { v?: TV; style?: StyleProp<TextStyle>; children: ReactNode; numberOfLines?: number }) {
  return <RNText style={[tv[v], style]} numberOfLines={numberOfLines}>{children}</RNText>;
}
export const Serif = ({ size = 18, style, children, numberOfLines }: { size?: number; style?: StyleProp<TextStyle>; children: ReactNode; numberOfLines?: number }) => (
  <RNText numberOfLines={numberOfLines} style={[{ fontFamily: font.serifMedium, fontSize: size, lineHeight: size * 1.3, color: color.slate }, style]}>{children}</RNText>
);

// ---------- Layout ----------
/** A scrolling screen with the standard gutter. `footer` stays pinned at the bottom (primary action). */
export function Screen({ children, footer, scroll = true, pad = true, maxWidth = 760 }: { children: ReactNode; footer?: ReactNode; scroll?: boolean; pad?: boolean; maxWidth?: number }) {
  const ins = useSafeAreaInsets();
  const wide = useWide();
  const inner = <View style={[pad && { paddingHorizontal: wide ? 32 : 20 }, { width: '100%', maxWidth, alignSelf: 'center', paddingTop: wide ? 28 : Math.max(ins.top, 12) + 4, paddingBottom: 24 }]}>{children}</View>;
  return (
    <View style={{ flex: 1, backgroundColor: color.parchment }}>
      {scroll ? <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>{inner}</ScrollView> : inner}
      {footer ? (
        <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: Math.max(ins.bottom, 16), borderTopWidth: 1, borderTopColor: color.line, backgroundColor: color.parchment }}>
          <View style={{ width: '100%', maxWidth: maxWidth - 40, alignSelf: 'center' }}>{footer}</View>
        </View>
      ) : null}
    </View>
  );
}

/** Title block with an optional back link and a right-hand action. */
export function Header({ title, back, sub, right }: { title: string; back?: string; sub?: string; right?: ReactNode }) {
  return (
    <View style={{ marginBottom: space.lg }}>
      {back ? (
        <Pressable accessibilityRole="link" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={s.back} hitSlop={8}>
          <Icon name="back" color={color.emerald} />
          <T v="h3" style={{ color: color.emerald }}>{back}</T>
        </Pressable>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <T v="h1">{title}</T>
          {sub ? <T v="muted" style={{ marginTop: 4 }}>{sub}</T> : null}
        </View>
        {right}
      </View>
    </View>
  );
}

export function Card({ children, style, onPress, accessibilityLabel }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; accessibilityLabel?: string }) {
  if (onPress) {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} style={({ pressed }) => [s.card, pressed && { opacity: 0.85 }, style]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[s.card, style]}>{children}</View>;
}

export const Row = ({ children, gap = 10, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) => (
  <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>
);

export function Section({ title, action, onAction, children }: { title: string; action?: string; onAction?: () => void; children: ReactNode }) {
  return (
    <View style={{ marginTop: space.xl }}>
      <Row style={{ justifyContent: 'space-between', marginBottom: space.sm }}>
        <T v="h2" style={{ fontSize: 18 }}>{title}</T>
        {action ? <Pressable onPress={onAction} hitSlop={10} accessibilityRole="button"><T v="h3" style={{ color: color.emerald, fontSize: 14 }}>{action}</T></Pressable> : null}
      </Row>
      {children}
    </View>
  );
}

// ---------- Controls ----------
export function Button({ title, onPress, kind = 'primary', icon, disabled, busy, small, style }: {
  title: string; onPress?: () => void; kind?: 'primary' | 'secondary' | 'bronze' | 'danger' | 'ghost'; icon?: IconName;
  disabled?: boolean; busy?: boolean; small?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const k = {
    primary: { bg: color.emerald, fg: color.white, bd: color.emerald },
    secondary: { bg: 'transparent', fg: color.emerald, bd: color.emerald },
    bronze: { bg: color.bronze, fg: color.slate, bd: color.bronze },
    danger: { bg: 'transparent', fg: color.danger, bd: color.danger },
    ghost: { bg: 'transparent', fg: color.emerald, bd: 'transparent' },
  }[kind];
  const off = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ disabled: !!off, busy: !!busy }} disabled={off} onPress={onPress}
      style={({ pressed }) => [s.btn, { backgroundColor: k.bg, borderColor: k.bd, height: small ? 40 : 50, opacity: off ? 0.5 : pressed ? 0.85 : 1 }, style]}
    >
      {busy ? <ActivityIndicator color={k.fg} /> : (
        <Row gap={8}>
          {icon ? <Icon name={icon} size={18} color={k.fg} /> : null}
          <RNText style={{ fontFamily: font.semibold, fontSize: small ? 14 : 16, color: k.fg }}>{title}</RNText>
        </Row>
      )}
    </Pressable>
  );
}

export function Field({ label, error, hint, multiline, style, flex, ...rest }: TextInputProps & { label: string; error?: string | null; hint?: string; flex?: number }) {
  return (
    <View style={{ marginBottom: space.md, flex }}>
      <T v="label" style={{ marginBottom: 6 }}>{label}</T>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#8A8D85"
        multiline={multiline}
        style={[s.input, multiline && { height: 140, paddingTop: 12, textAlignVertical: 'top', fontFamily: font.serif, lineHeight: 24 }, !!error && { borderColor: color.danger, borderWidth: 1.5 }, style]}
        {...rest}
      />
      {error ? <T v="caption" style={{ color: color.danger, marginTop: 4 }}>{error}</T> : hint ? <T v="caption" style={{ marginTop: 4 }}>{hint}</T> : null}
    </View>
  );
}

export function Chips<V extends string>({ options, value, onChange, label }: { options: { value: V; label: string }[]; value: V | V[]; onChange: (v: V) => void; label?: string }) {
  const on = (v: V) => (Array.isArray(value) ? value.includes(v) : value === v);
  return (
    <View style={{ marginBottom: space.md }}>
      {label ? <T v="label" style={{ marginBottom: 6 }}>{label}</T> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map((o) => (
          <Pressable key={o.value} accessibilityRole="button" accessibilityState={{ selected: on(o.value) }} onPress={() => onChange(o.value)}
            style={[s.chip, on(o.value) && { backgroundColor: color.emerald, borderColor: color.emerald }]}>
            <RNText style={{ fontFamily: font.semibold, fontSize: 14, color: on(o.value) ? color.white : color.slate }}>{o.label}</RNText>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function Toggle({ label, sub, value, onChange }: { label: string; sub?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Row style={{ minHeight: 56, borderBottomWidth: 1, borderBottomColor: color.line }}>
      <View style={{ flex: 1 }}>
        <T v="h3" style={{ fontSize: 15 }}>{label}</T>
        {sub ? <T v="caption">{sub}</T> : null}
      </View>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: color.emerald, false: color.sand }} thumbColor={color.white} />
    </Row>
  );
}

/** A list row: icon, title, subtitle and a chevron. */
export function ListRow({ icon, title, sub, onPress, right }: { icon?: IconName; title: string; sub?: string; onPress?: () => void; right?: ReactNode }) {
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} onPress={onPress} disabled={!onPress}
      style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, borderBottomWidth: 1, borderBottomColor: color.line, opacity: pressed ? 0.7 : 1 }]}>
      {icon ? <View style={s.iconBox}><Icon name={icon} color={color.emerald} /></View> : null}
      <View style={{ flex: 1, minWidth: 0, paddingVertical: 8 }}>
        <T v="h3" style={{ fontSize: 15 }} numberOfLines={1}>{title}</T>
        {sub ? <T v="caption" numberOfLines={2}>{sub}</T> : null}
      </View>
      {right ?? (onPress ? <Icon name="chev" color={color.muted} /> : null)}
    </Pressable>
  );
}

export function Avatar({ label, size = 40, tone = 'emerald' }: { label: string; size?: number; tone?: 'emerald' | 'bronze' | 'muted' }) {
  const bg = tone === 'emerald' ? color.emerald : tone === 'bronze' ? color.bronze : '#8A8D85';
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <RNText style={{ color: color.white, fontFamily: font.semibold, fontSize: Math.max(11, size / 2.8) }}>{label}</RNText>
    </View>
  );
}

export function Tag({ label, tone = 'green' }: { label: string; tone?: 'green' | 'bronze' | 'grey' | 'red' }) {
  const t = { green: [color.emeraldTint, color.emeraldDark], bronze: [color.bronzeTint, color.bronzeDark], grey: [color.sand, color.muted], red: [color.dangerTint, color.danger] }[tone];
  return (
    <View style={{ backgroundColor: t[0], borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' }}>
      <RNText style={{ fontFamily: font.semibold, fontSize: 12, color: t[1] }}>{label}</RNText>
    </View>
  );
}

export function Empty({ icon, title, body, action, onAction }: { icon: IconName; title: string; body: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 40, paddingHorizontal: 20, gap: 8 }}>
      <View style={[s.iconBox, { width: 56, height: 56, borderRadius: 28 }]}><Icon name={icon} size={26} color={color.emerald} /></View>
      <T v="h3" style={{ textAlign: 'center' }}>{title}</T>
      <T v="muted" style={{ textAlign: 'center', maxWidth: 320 }}>{body}</T>
      {action ? <Button title={action} onPress={onAction} small style={{ marginTop: 8, paddingHorizontal: 20 }} /> : null}
    </View>
  );
}

export const Banner = ({ tone = 'bronze', icon, children }: { tone?: 'bronze' | 'green' | 'red'; icon?: IconName; children: ReactNode }) => {
  const t = { bronze: [color.bronzeTint, color.bronzeDark], green: [color.emeraldTint, color.emerald], red: [color.dangerTint, color.danger] }[tone];
  return (
    <View style={{ backgroundColor: t[0], borderRadius: radius.md, padding: 12, flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginBottom: space.md }}>
      {icon ? <Icon name={icon} size={18} color={t[1]} /> : null}
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
};

export const s = StyleSheet.create({
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: TOUCH, marginLeft: -6, alignSelf: 'flex-start' },
  card: { backgroundColor: color.white, borderRadius: radius.lg, borderWidth: 1, borderColor: color.line, padding: space.lg },
  btn: { borderRadius: radius.md, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  input: { minHeight: 50, borderRadius: radius.md, backgroundColor: color.sand, paddingHorizontal: 14, fontFamily: font.regular, fontSize: 16, color: color.slate },
  chip: { minHeight: 36, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1, borderColor: color.sand, backgroundColor: color.sand, justifyContent: 'center' },
  iconBox: { width: 40, height: 40, borderRadius: 20, backgroundColor: color.emeraldTint, alignItems: 'center', justifyContent: 'center' },
});
