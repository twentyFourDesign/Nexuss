import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { formatDate } from '../lib/dates';
import { categoryLabel, subjectLabel } from '../lib/subjects';
import type { HistoryEntry, PublicPost } from '../lib/types';
import { color, font, radius } from '../theme';
import { Banner, Card, Icon, Row, Serif, T, Tag } from './ui';

/** Loads data when the screen is shown, and again when it comes back into view. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const fnRef = useRef(fn);
  useEffect(() => { fnRef.current = fn; });
  const key = JSON.stringify(deps);
  const load = useCallback(() => {
    void key;
    let live = true;
    setLoading(true);
    fnRef.current().then((d) => { if (live) { setData(d); setError(null); } })
      .catch((e) => { if (live) setError((e as Error).message ?? 'Could not load. Check your connection.'); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [key]);
  useFocusEffect(load);
  return { data, error, loading, reload: load };
}

export function LoadState({ loading, error, empty, children }: { loading: boolean; error: string | null; empty?: boolean; children: React.ReactNode }) {
  if (error) return <Banner tone="red" icon="wifi"><T v="body">{error}</T></Banner>;
  if (loading && empty) return <View style={{ padding: 30, alignItems: 'center' }}><ActivityIndicator color={color.emerald} /></View>;
  return <>{children}</>;
}

export const VerifiedTag = ({ label = 'Verified' }: { label?: string }) => (
  <Row gap={4} style={{ backgroundColor: color.emeraldTint, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' }}>
    <Icon name="shield" size={12} color={color.emerald} />
    <Text style={{ fontFamily: font.semibold, fontSize: 12, color: color.emerald }}>{label}</Text>
  </Row>
);

/** Day and month in a green box, as in the designs. */
export const DateBox = ({ e, size = 50, inverse }: { e: Pick<HistoryEntry, 'day' | 'month' | 'year'>; size?: number; inverse?: boolean }) => {
  const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const fg = inverse ? color.emerald : color.white;
  // Day and month when known; otherwise the month and year, or just the year.
  const big = e.day ? String(e.day) : e.month ? MONTHS[e.month - 1] : e.year ? String(e.year) : '?';
  const small = e.day ? (e.month ? MONTHS[e.month - 1] : '') : e.month && e.year ? String(e.year) : '';
  const bigSize = big.length > 2 ? size * 0.28 : size * 0.38;
  return (
    <View style={{ width: size, height: size, borderRadius: 10, backgroundColor: inverse ? color.white : color.emerald, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: font.bold, fontSize: bigSize, lineHeight: bigSize * 1.15, color: fg }}>{big}</Text>
      {small ? <Text style={{ fontFamily: font.semibold, fontSize: Math.max(10, size * 0.2), letterSpacing: 1, color: fg }}>{small}</Text> : null}
    </View>
  );
};

export function EntryCard({ e, showYear = true }: { e: HistoryEntry; showYear?: boolean }) {
  return (
    <Card onPress={() => router.push(`/history/${e.id}`)} accessibilityLabel={e.title} style={{ marginBottom: 10, paddingVertical: 12 }}>
      <Row gap={12} style={{ alignItems: 'flex-start' }}>
        <DateBox e={e} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T v="eyebrow">{[showYear && e.year ? (e.recurring ? 'Every year' : String(e.year)) : null, categoryLabel(e.category)].filter(Boolean).join(' · ')}</T>
          <Serif size={16} style={{ marginTop: 2 }}>{e.title}</Serif>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
            {e.subjects.map((s) => <Tag key={s} label={subjectLabel(s)} tone="grey" />)}
          </View>
        </View>
      </Row>
    </Card>
  );
}

export function PostCard({ p, onReact }: { p: PublicPost; onReact?: () => void }) {
  return (
    <Card onPress={() => router.push(`/timeline/${p.id}`)} accessibilityLabel={p.title} style={{ marginBottom: 12 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T v="h3" style={{ fontSize: 14 }}>{p.author_name ?? 'A Nexuss family'}</T>
        {p.status === 'hidden' ? <Tag label="Hidden" tone="grey" /> : <T v="caption">{new Date(p.created_at).toLocaleDateString()}</T>}
      </Row>
      <T v="eyebrow" style={{ marginTop: 8 }}>{[formatDate(p.event_date), p.place].filter(Boolean).join(' · ') || 'Family story'}</T>
      <Serif size={18} style={{ marginTop: 2 }}>{p.title}</Serif>
      {p.body ? <T v="muted" numberOfLines={3} style={{ marginTop: 4, fontSize: 14 }}>{p.body}</T> : null}
      <Row gap={18} style={{ marginTop: 10 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={p.mine ? 'Remove your reaction' : 'React'} onPress={onReact} disabled={!onReact} hitSlop={10}>
          <Row gap={4}><Icon name="heart" size={18} color={p.mine ? color.danger : color.muted} /><T v="caption">{p.reactions ?? 0}</T></Row>
        </Pressable>
        <Row gap={4}><Icon name="msg" size={18} color={color.muted} /><T v="caption">{p.comments ?? 0}</T></Row>
      </Row>
    </Card>
  );
}
