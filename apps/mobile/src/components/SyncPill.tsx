import { Pressable, Text } from 'react-native';
import { useStore } from '../lib/store';
import { syncNow } from '../lib/sync';
import { color, font, radius } from '../theme';
import { Icon } from './ui';

/** Shows whether changes are saved to the cloud. Tapping it syncs now. */
export function SyncPill() {
  const { mode, syncStatus, outbox } = useStore();
  if (mode !== 'cloud') {
    return (
      <Pill icon="eye" text="Sample family" bg={color.bronzeTint} fg={color.bronzeDark} />
    );
  }
  const waiting = outbox.length;
  const v =
    syncStatus === 'syncing' ? { icon: 'refresh' as const, text: 'Saving…', bg: color.emeraldTint, fg: color.emerald }
    : syncStatus === 'offline' ? { icon: 'wifi' as const, text: waiting ? `Offline · ${waiting} to send` : 'Offline · saved on this device', bg: color.bronzeTint, fg: color.bronzeDark }
    : syncStatus === 'error' ? { icon: 'refresh' as const, text: 'Not saved · tap to retry', bg: color.dangerTint, fg: color.danger }
    : waiting ? { icon: 'cloud' as const, text: `${waiting} waiting to send`, bg: color.bronzeTint, fg: color.bronzeDark }
    : { icon: 'check' as const, text: 'All saved', bg: color.emeraldTint, fg: color.emerald };
  return <Pill {...v} onPress={() => void syncNow()} />;
}

function Pill({ icon, text, bg, fg, onPress }: { icon: 'eye' | 'refresh' | 'wifi' | 'cloud' | 'check'; text: string; bg: string; fg: string; onPress?: () => void }) {
  return (
    <Pressable accessibilityRole={onPress ? 'button' : 'text'} accessibilityLabel={text} onPress={onPress} disabled={!onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: 10, minHeight: 30, alignSelf: 'flex-start' }}>
      <Icon name={icon} size={14} color={fg} />
      <Text style={{ fontFamily: font.semibold, fontSize: 12, color: fg }}>{text}</Text>
    </Pressable>
  );
}
