import { Redirect, Stack } from 'expo-router';
import { View } from 'react-native';
import { Sidebar } from '../../components/nav';
import { useWide } from '../../components/ui';
import { useStore } from '../../lib/store';
import { color } from '../../theme';

/** Signed-in area. Wide screens get the sidebar around every page; phones get tabs from (tabs)/_layout. */
export default function AppLayout() {
  const mode = useStore((s) => s.mode);
  const treeId = useStore((s) => s.treeId);
  const selfId = useStore((s) => s.selfId);
  const selfSkipped = useStore((s) => s.selfSkipped);
  const wide = useWide();

  if (!mode || !treeId) return <Redirect href="/start" />;
  if (mode === 'cloud' && !selfId && !selfSkipped) return <Redirect href="/setup" />;

  const stack = (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.parchment }, animation: wide ? 'none' : 'default' }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="add" options={{ presentation: 'transparentModal', animation: 'fade' }} />
    </Stack>
  );
  if (!wide) return stack;
  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: color.parchment }}>
      <Sidebar />
      <View style={{ flex: 1 }}>{stack}</View>
    </View>
  );
}
