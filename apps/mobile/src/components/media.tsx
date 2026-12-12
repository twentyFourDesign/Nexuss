import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { initials } from '../lib/family';
import { pickMessage, pickPhoto, useMediaUri } from '../lib/media';
import { useStore } from '../lib/store';
import type { Media, Person } from '../lib/types';
import { color, radius } from '../theme';
import { Avatar, Banner, Button, Icon, Row, T } from './ui';

export function Photo({ media, style, contentFit = 'cover' }: { media: Media; style?: StyleProp<ViewStyle>; contentFit?: 'cover' | 'contain' }) {
  const uri = useMediaUri(media);
  return (
    <View style={[{ backgroundColor: color.sand, overflow: 'hidden' }, style]}>
      {uri ? (
        <Image source={{ uri }} style={{ width: '100%', height: '100%' }} contentFit={contentFit} transition={150} accessibilityLabel={media.caption ?? 'Photo'} />
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Icon name="image" color={color.muted} /></View>
      )}
    </View>
  );
}

/** A person's profile photo, or their initials. */
export function PersonAvatar({ person, size = 40 }: { person: Person | undefined; size?: number }) {
  const m = useStore((s) => (person?.photo_media_id ? s.media[person.photo_media_id] : undefined));
  if (person && m && !m.deleted_at) return <Photo media={m} style={{ width: size, height: size, borderRadius: size / 2 }} />;
  return <Avatar label={initials(person)} size={size} tone={person?.is_living === false ? 'bronze' : 'emerald'} />;
}

/** Square photo grid; each tile opens the photo. */
export function PhotoGrid({ items, columns = 3 }: { items: Media[]; columns?: number }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {items.map((m) => (
        <Pressable key={m.id} accessibilityRole="imagebutton" accessibilityLabel={m.caption ?? 'Open photo'} onPress={() => router.push(`/media/${m.id}`)}
          style={{ width: `${100 / columns - 2}%`, aspectRatio: 1 }}>
          <Photo media={m} style={{ width: '100%', height: '100%', borderRadius: radius.sm }} />
        </Pressable>
      ))}
    </View>
  );
}

/** Two buttons to add a photo from the library or the camera, with the reason shown if it fails. */
export function AddPhotoButtons({ personIds, recordId, onAdded, small = true }: { personIds?: string[]; recordId?: string | null; onAdded?: (m: Media) => void; small?: boolean }) {
  const [msg, setMsg] = useState<string | null>(null);
  const go = async (src: 'library' | 'camera') => {
    setMsg(null);
    const r = await pickPhoto(src, { personIds, recordId });
    if (r.ok) onAdded?.(r.media);
    else if (r.reason !== 'cancelled') setMsg(pickMessage[r.reason]);
  };
  return (
    <View>
      <Row gap={8}>
        <Button title="Choose photo" icon="image" kind="secondary" small={small} onPress={() => go('library')} style={{ flex: 1 }} />
        <Button title="Take photo" icon="eye" kind="secondary" small={small} onPress={() => go('camera')} style={{ flex: 1 }} />
      </Row>
      {msg ? <View style={{ marginTop: 8 }}><Banner tone="red"><T v="caption">{msg}</T></Banner></View> : null}
    </View>
  );
}
