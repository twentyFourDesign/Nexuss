import { router } from 'expo-router';
import { View } from 'react-native';
import { formatDate } from '../lib/dates';
import { fullName } from '../lib/family';
import type { FamilyRecord, Person } from '../lib/types';
import { Card, Serif, T } from './ui';

export const KIND_LABEL: Record<FamilyRecord['kind'], string> = { story: 'Story', milestone: 'Milestone', document: 'Document' };

export function RecordCard({ r, people }: { r: FamilyRecord; people: Record<string, Person> }) {
  const names = r.person_ids.map((id) => people[id]).filter((p) => p && !p.deleted_at).map(fullName);
  const meta = [formatDate(r.event_date), r.place].filter(Boolean).join(' · ');
  return (
    <Card onPress={() => router.push(`/record/${r.id}`)} accessibilityLabel={r.title} style={{ marginBottom: 10 }}>
      <T v="eyebrow">{KIND_LABEL[r.kind]}{meta ? ` · ${meta}` : ''}</T>
      <Serif size={18} style={{ marginTop: 4 }} numberOfLines={2}>{r.title}</Serif>
      {r.body ? <T v="muted" numberOfLines={2} style={{ marginTop: 4, fontSize: 14 }}>{r.body}</T> : null}
      {names.length ? (
        <View style={{ marginTop: 8 }}><T v="caption" style={{ color: '#0A5E2E' }} numberOfLines={1}>{names.join(', ')}</T></View>
      ) : null}
    </Card>
  );
}
