import { Slot } from 'expo-router';
import { View } from 'react-native';
import { BottomBar } from '../../../components/nav';
import { useWide } from '../../../components/ui';

export default function TabsLayout() {
  const wide = useWide();
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}><Slot /></View>
      {wide ? null : <BottomBar />}
    </View>
  );
}
