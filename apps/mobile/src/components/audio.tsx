import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Pressable, View } from 'react-native';
import { useMediaUri } from '../lib/media';
import { fmtDuration } from '../lib/stories';
import type { Media } from '../lib/types';
import { color } from '../theme';
import { Icon, Row, T } from './ui';

/** Plays a recording from this device or from the family archive. */
export function AudioPlayer({ media, uri: direct }: { media?: Media; uri?: string }) {
  const remote = useMediaUri(media);
  const uri = direct ?? remote;
  const player = useAudioPlayer(uri ? { uri } : null);
  const st = useAudioPlayerStatus(player);
  const dur = st.duration ? st.duration * 1000 : media?.duration_ms ?? 0;
  const pos = (st.currentTime ?? 0) * 1000;
  const pct = dur ? Math.min(1, pos / dur) : 0;
  const toggle = () => {
    if (st.playing) player.pause();
    else {
      if (st.didJustFinish || (dur && pos >= dur - 200)) void player.seekTo(0);
      player.play();
    }
  };
  return (
    <Row gap={12} style={{ backgroundColor: color.white, borderRadius: 14, borderWidth: 1, borderColor: color.line, padding: 12 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={st.playing ? 'Pause' : 'Play'} onPress={toggle} disabled={!uri}
        style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: uri ? color.emerald : color.sand, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={st.playing ? 'pause' : 'play'} color={color.white} />
      </Pressable>
      <View style={{ flex: 1, gap: 6 }}>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: color.sand, overflow: 'hidden' }}>
          <View style={{ width: `${pct * 100}%`, height: 6, backgroundColor: color.emerald }} />
        </View>
        <T v="caption">{uri ? `${fmtDuration(pos)} / ${fmtDuration(dur)}` : 'Loading recording…'}</T>
      </View>
    </Row>
  );
}

/** Simple level bars for the recorder. `levels` are 0 to 1. */
export function Levels({ levels, active }: { levels: number[]; active: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, height: 72 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {levels.map((l, i) => (
        <View key={i} style={{ width: 4, borderRadius: 2, height: 6 + l * 64, backgroundColor: active ? color.emerald : '#CFC4AB' }} />
      ))}
    </View>
  );
}
