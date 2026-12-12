import { Redirect, Stack } from 'expo-router';
import { useStore } from '../../lib/store';
import { color } from '../../theme';

export default function AuthLayout() {
  const mode = useStore((s) => s.mode);
  const treeId = useStore((s) => s.treeId);
  if (mode && treeId) return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.parchment } }} />;
}
