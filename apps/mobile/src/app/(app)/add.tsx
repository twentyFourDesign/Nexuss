import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, ListRow, Row, T } from '../../components/ui';
import { canEdit, useStore } from '../../lib/store';
import { color } from '../../theme';

/** The Add chooser, shown as a sheet over the current screen. */
export default function Add() {
  const ins = useSafeAreaInsets();
  const { role, selfId } = useStore();
  const go = (fn: () => void) => { router.back(); setTimeout(fn, 0); };
  return (
    <View style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'center' }}>
      <Pressable accessibilityLabel="Close" style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(26,28,25,0.45)' }} onPress={() => router.back()} />
      <View style={{ width: '100%', maxWidth: 560, backgroundColor: color.parchment, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: Math.max(ins.bottom, 20) }}>
        <Row style={{ justifyContent: 'space-between', marginBottom: 6 }}>
          <T v="h2">Add to your archive</T>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="x" color={color.muted} />
          </Pressable>
        </Row>
        {canEdit(role) ? (
          <View>
            <ListRow icon="user" title="A relative" sub="Add a parent, child, partner or sibling" onPress={() => go(() => router.push(selfId ? `/person/${selfId}?add=1` : '/person/edit'))} />
            <ListRow icon="edit" title="A story" sub="A memory, in your own words" onPress={() => go(() => router.push({ pathname: '/record/edit', params: { kind: 'story' } }))} />
            <ListRow icon="flag" title="A milestone" sub="A birth, wedding, move or other event" onPress={() => go(() => router.push({ pathname: '/record/edit', params: { kind: 'milestone' } }))} />
            <ListRow icon="mic" title="A recording" sub="Record an elder telling a story" onPress={() => go(() => router.push('/stories/record'))} />
            <ListRow icon="image" title="A photo" sub="Old photos, then tag who is in them" onPress={() => go(() => router.push('/gallery'))} />
            <ListRow icon="file" title="A document" sub="Describe a certificate, letter or record you keep" onPress={() => go(() => router.push({ pathname: '/record/edit', params: { kind: 'document' } }))} />
          </View>
        ) : (
          <T v="muted">You can view this family tree. Ask its owner to make you an editor to add to it.</T>
        )}
      </View>
    </View>
  );
}
