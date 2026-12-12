import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { newId, useStore } from './store';
import { supabase } from './supabase';
import type { Media, MediaKind } from './types';

export const BUCKET = 'media';
const MAX_PHOTO_BYTES = 15 * 1024 * 1024;

const extFor = (mime: string, fallback: string) =>
  ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'audio/mp4': 'm4a', 'audio/m4a': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac', 'audio/webm': 'webm', 'audio/mpeg': 'mp3', 'application/pdf': 'pdf' } as Record<string, string>)[mime] ?? fallback;

/** Copies a picked or recorded file into the app's own folder so it survives until uploaded. Web keeps the blob URL. */
function keepOnDevice(uri: string, name: string): string {
  if (Platform.OS === 'web') return uri;
  const dir = new Directory(Paths.document, 'media');
  if (!dir.exists) dir.create({ intermediates: true });
  const dest = new File(dir, name);
  if (dest.exists) dest.delete();
  new File(uri).copy(dest);
  return dest.uri;
}

/** Creates a media row for a local file and queues the upload. Returns the new media row. */
export function addLocalMedia(opts: {
  uri: string; mime: string; kind: MediaKind; width?: number | null; height?: number | null; durationMs?: number | null; size?: number | null;
  personIds?: string[]; recordId?: string | null; caption?: string | null; language?: string | null;
}): Media {
  const st = useStore.getState();
  const id = newId();
  const ext = extFor(opts.mime, opts.kind === 'audio' ? 'm4a' : 'jpg');
  const path = `${st.treeId}/${id}.${ext}`;
  const local = keepOnDevice(opts.uri, `${id}.${ext}`);
  const m = st.saveMedia({
    id, kind: opts.kind, storage_path: path, mime_type: opts.mime, width: opts.width ?? null, height: opts.height ?? null,
    duration_ms: opts.durationMs ?? null, size_bytes: opts.size ?? null, person_ids: opts.personIds ?? [], record_id: opts.recordId ?? null,
    caption: opts.caption ?? null, language: opts.language ?? null,
  });
  st.queueUpload({ mediaId: id, path, uri: local, mime: opts.mime });
  return m;
}

export type PickResult = { ok: true; media: Media } | { ok: false; reason: 'cancelled' | 'denied' | 'too-big' };

/** Opens the photo library or camera and adds the chosen photo to the tree. */
export async function pickPhoto(source: 'library' | 'camera', link: { personIds?: string[]; recordId?: string | null } = {}): Promise<PickResult> {
  const perm = source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return { ok: false, reason: 'denied' };
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.8, allowsEditing: false, exif: false };
  const res = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (res.canceled || !res.assets?.length) return { ok: false, reason: 'cancelled' };
  const a = res.assets[0];
  if (a.fileSize && a.fileSize > MAX_PHOTO_BYTES) return { ok: false, reason: 'too-big' };
  const media = addLocalMedia({ uri: a.uri, mime: a.mimeType ?? 'image/jpeg', kind: 'photo', width: a.width, height: a.height, size: a.fileSize ?? null, ...link });
  return { ok: true, media };
}

export const pickMessage = { denied: 'Nexuss needs permission to use your photos. You can allow it in your phone settings.', 'too-big': 'That photo is larger than 15 MB. Choose a smaller one.', cancelled: '' } as const;

/** Reads a local file for upload. */
async function readBytes(uri: string): Promise<ArrayBuffer> {
  if (Platform.OS === 'web') return (await fetch(uri)).arrayBuffer();
  return new File(uri).arrayBuffer();
}

/** Uploads queued files. Media rows wait in the outbox until their file is up. */
export async function pushUploads(): Promise<void> {
  if (!supabase) return;
  for (const u of [...useStore.getState().uploads]) {
    if (u.attempts >= 5) continue;
    let error: { message: string } | null = null;
    try {
      const body = await readBytes(u.uri);
      ({ error } = await supabase.storage.from(BUCKET).upload(u.path, body, { contentType: u.mime, upsert: true }));
    } catch (e) {
      error = { message: String((e as Error).message ?? e) };
      if (Platform.OS === 'web' && u.uri.startsWith('blob:')) error = { message: 'The file was lost when the page was reloaded. Add it again.' };
    }
    const s = useStore.getState();
    if (!error) s._patch({ uploads: s.uploads.filter((x) => x.mediaId !== u.mediaId) });
    else {
      if (/network|fetch/i.test(error.message)) throw error;
      s._patch({ uploads: s.uploads.map((x) => (x.mediaId === u.mediaId ? { ...x, attempts: x.attempts + 1, error: error!.message } : x)) });
    }
  }
}

// Signed links last an hour; cache them for 50 minutes.
const signed = new Map<string, { url: string; until: number }>();

/** The address to show a media file from: the copy on this device if there is one, otherwise a short-lived link. */
export function useMediaUri(m: Media | undefined | null): string | null {
  const local = useStore((s) => (m ? s.localFiles[m.id] : undefined));
  const path = m?.storage_path;
  const [fetched, setFetched] = useState<{ path: string; url: string } | null>(null);
  const fresh = path ? signed.get(path)?.url ?? null : null;
  useEffect(() => {
    if (!path || local || !supabase) return;
    const hit = signed.get(path);
    if (hit && hit.until > Date.now()) return;
    let live = true;
    supabase.storage.from(BUCKET).createSignedUrl(path, 3600).then(({ data }) => {
      if (!data?.signedUrl || !live) return;
      signed.set(path, { url: data.signedUrl, until: Date.now() + 50 * 60 * 1000 });
      setFetched({ path, url: data.signedUrl });
    });
    return () => { live = false; };
  }, [path, local, fresh]);
  return local ?? fresh ?? (fetched && fetched.path === path ? fetched.url : null);
}
