import { router } from 'expo-router';
import { AddPhotoButtons, PhotoGrid } from '../../components/media';
import { Banner, Card, Empty, Header, Screen, T, useWide } from '../../components/ui';
import { canEdit, useMedia, useStore } from '../../lib/store';

export default function Gallery() {
  const wide = useWide();
  const { role, uploads, mode } = useStore();
  const photos = useMedia().filter((m) => m.kind === 'photo').sort((a, b) => (b.updated_at > a.updated_at ? 1 : -1));
  const editable = canEdit(role);
  return (
    <Screen>
      <Header back="Back" title="Photos" sub={`${photos.length} ${photos.length === 1 ? 'photo' : 'photos'} in your family archive`} />
      {editable ? <Card style={{ marginBottom: 16 }}><AddPhotoButtons onAdded={(m) => router.push(`/media/${m.id}?new=1`)} /></Card> : null}
      {mode === 'cloud' && uploads.length ? (
        <Banner icon="cloud"><T v="caption">{uploads.length} {uploads.length === 1 ? 'photo is' : 'photos are'} saved on this device and will upload when you are online.</T></Banner>
      ) : null}
      {photos.length ? <PhotoGrid items={photos} columns={wide ? 5 : 3} /> : (
        <Empty icon="image" title="No photos yet" body="Old family photos, certificates and letters. Add one, then tag who is in it." />
      )}
    </Screen>
  );
}
