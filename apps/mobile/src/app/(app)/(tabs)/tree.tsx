import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { Button, Card, Empty, Icon, Row, T, useWide } from '../../../components/ui';
import { lifespan } from '../../../lib/dates';
import { fullName, initials } from '../../../lib/family';
import { canEdit, usePeople, useRels, useStore } from '../../../lib/store';
import { layoutTree } from '../../../lib/treeLayout';
import { color, font } from '../../../theme';

const R = 28;

export default function TreeScreen() {
  const ins = useSafeAreaInsets();
  const wide = useWide();
  const { focusId, selfId, setFocus, role } = useStore();
  const people = usePeople();
  const rels = useRels();
  const [selected, setSelected] = useState<string | null>(null);
  const byId = useMemo(() => Object.fromEntries(people.map((p) => [p.id, p])), [people]);
  const focus = focusId && byId[focusId] ? focusId : selfId;
  const L = useMemo(() => layoutTree(people.map((p) => p.id), rels, focus), [people, rels, focus]);
  const sel = selected ? byId[selected] : undefined;

  if (!people.length) {
    return <View style={{ flex: 1, justifyContent: 'center' }}><Empty icon="tree" title="Your tree is empty" body="Add yourself or a relative to begin." action="Add a person" onAction={() => router.push('/person/edit')} /></View>;
  }

  return (
    <View style={{ flex: 1, backgroundColor: color.parchment }}>
      <View style={{ paddingTop: wide ? 28 : Math.max(ins.top, 12) + 4, paddingHorizontal: wide ? 32 : 20, paddingBottom: 8 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <T v="h1">Family tree</T>
            <T v="muted">Centred on {fullName(byId[focus!])} · {L.nodes.length} of {people.length} people</T>
          </View>
          {focus !== selfId && selfId ? <Button title="Back to me" kind="secondary" small onPress={() => { setFocus(selfId); setSelected(null); }} style={{ paddingHorizontal: 14 }} /> : null}
        </Row>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }}>
        <ScrollView horizontal contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
          <View style={{ width: L.width, height: L.height + 40 }} accessibilityLabel="Family tree diagram">
            <Svg width={L.width} height={L.height + 40} style={{ position: 'absolute' }}>
              {L.edges.map((e) => (
                <Path key={e.key} d={e.d} stroke={e.kind === 'spouse' ? color.bronze : '#CFC4AB'} strokeWidth={2} fill="none" strokeDasharray={e.kind === 'spouse' ? '0' : undefined} />
              ))}
            </Svg>
            {L.nodes.map((n) => {
              const p = byId[n.id];
              const on = n.id === selected;
              const me = n.id === selfId;
              return (
                <Pressable key={n.id} accessibilityRole="button" accessibilityLabel={`${fullName(p)}${p.birth_date ? ', ' + lifespan(p.birth_date, p.death_date, p.is_living) : ''}`}
                  onPress={() => setSelected(on ? null : n.id)}
                  style={{ position: 'absolute', left: n.x - 54, top: n.y - R, width: 108, alignItems: 'center' }}>
                  <View style={{ width: R * 2, height: R * 2, borderRadius: R, alignItems: 'center', justifyContent: 'center',
                    backgroundColor: p.is_living ? color.emerald : color.bronze, borderWidth: on || me ? 3 : 0, borderColor: on ? color.slate : color.bronzeTint }}>
                    <Text style={{ color: color.white, fontFamily: font.semibold, fontSize: 16 }}>{initials(p)}</Text>
                  </View>
                  <Text numberOfLines={1} style={{ fontFamily: font.semibold, fontSize: 13, color: color.slate, marginTop: 6, maxWidth: 108 }}>{p.given_name || 'Unnamed'}</Text>
                  <Text numberOfLines={1} style={{ fontFamily: font.regular, fontSize: 11, color: color.muted }}>{lifespan(p.birth_date, p.death_date, p.is_living) || (me ? 'You' : ' ')}</Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
        {L.unlinked.length ? (
          <View style={{ paddingHorizontal: 20, paddingBottom: 20, maxWidth: 760, alignSelf: 'center', width: '100%' }}>
            <T v="label" style={{ marginBottom: 6 }}>Not linked to this tree yet</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {L.unlinked.map((id) => (
                <Pressable key={id} onPress={() => router.push(`/person/${id}`)} accessibilityRole="button"
                  style={{ minHeight: 40, paddingHorizontal: 12, borderRadius: 20, backgroundColor: color.sand, justifyContent: 'center' }}>
                  <Text style={{ fontFamily: font.semibold, fontSize: 14 }}>{fullName(byId[id])}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>

      <View style={{ paddingHorizontal: 16, paddingBottom: 12, width: '100%', maxWidth: 640, alignSelf: 'center' }}>
        {sel ? (
          <Card style={{ shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 12, elevation: 4 }}>
            <Row>
              <View style={{ flex: 1 }}>
                <T v="h2">{fullName(sel)}</T>
                <T v="caption">{[lifespan(sel.birth_date, sel.death_date, sel.is_living), sel.birth_place].filter(Boolean).join(' · ') || 'No dates yet'}</T>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => setSelected(null)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="x" color={color.muted} />
              </Pressable>
            </Row>
            <Row gap={8} style={{ marginTop: 12 }}>
              <Button title="Open" small onPress={() => router.push(`/person/${sel.id}`)} style={{ flex: 1, paddingHorizontal: 6 }} />
              {canEdit(role) ? <Button title="Add relative" kind="bronze" small onPress={() => router.push(`/person/${sel.id}?add=1`)} style={{ flex: 1.3, paddingHorizontal: 6 }} /> : null}
              {sel.id !== focus ? <Button title="Centre" kind="secondary" small onPress={() => { setFocus(sel.id); }} style={{ flex: 1, paddingHorizontal: 6 }} /> : null}
            </Row>
          </Card>
        ) : (
          <T v="caption" style={{ textAlign: 'center' }}>Tap a person to see options. Green: living. Bronze: remembered.</T>
        )}
      </View>
    </View>
  );
}
