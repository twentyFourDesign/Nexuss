import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { demoFamily } from './demo';
import { enqueue } from './syncCore';
import type { Change, FamilyRecord, Media, Person, RelKind, Relationship, Role, TableName, TreeMember, TreeSummary, Upload } from './types';

export const newId = () => randomUUID();
const now = () => new Date().toISOString();

export type Mode = 'demo' | 'cloud';
export type SyncStatus = 'idle' | 'syncing' | 'offline' | 'error';

interface State {
  mode: Mode | null;
  userId: string | null;
  email: string | null;
  treeId: string | null;
  treeName: string;
  role: Role;
  selfId: string | null;
  focusId: string | null;
  members: TreeMember[];
  people: Record<string, Person>;
  relationships: Record<string, Relationship>;
  records: Record<string, FamilyRecord>;
  media: Record<string, Media>;
  /** Files kept on this device, by media id. */
  localFiles: Record<string, string>;
  uploads: Upload[];
  trees: TreeSummary[];
  selfSkipped: boolean;
  isAdmin: boolean;
  hintStates: Record<string, 'saved' | 'dismissed'>;
  cart: { product_id: string; qty: number; options: Record<string, string> }[];
  currency: 'NGN' | 'USD';
  plan: { plan: 'plus' | 'family'; expires_at: string } | null;
  freeLimit: number;
  /** Today in History notifications. */
  notify: { enabled: boolean; hour: number; minute: number; subjects: string[]; familyDates: boolean };
  outbox: Change[];
  lastPulledAt: string | null;
  syncStatus: SyncStatus;
  syncError: string | null;
  lastSyncedAt: string | null;
  hydrated: boolean;
  /** The welcome tour has been seen on this device (kept across sign-outs). */
  introSeen: boolean;
}

interface Actions {
  seeIntro(): void;
  startDemo(): void;
  startCloud(userId: string, email: string | null): void;
  setTree(treeId: string, name: string, role: Role): void;
  reset(): void;
  setFocus(id: string | null): void;
  setSelf(id: string): void;
  savePerson(p: Partial<Person> & { id?: string }): Person;
  deletePerson(id: string): void;
  link(kind: RelKind, a: string, b: string): Relationship;
  unlink(relId: string): void;
  saveRecord(r: Partial<FamilyRecord> & { id?: string }): FamilyRecord;
  deleteRecord(id: string): void;
  saveMedia(m: Partial<Media> & { id?: string }): Media;
  deleteMedia(id: string): void;
  queueUpload(u: Omit<Upload, 'attempts'>): void;
  skipSelf(): void;
  setNotify(n: Partial<State['notify']>): void;
  _patch(p: Partial<State>): void;
}

const empty: Omit<State, 'hydrated' | 'introSeen'> = {
  mode: null, userId: null, email: null, treeId: null, treeName: 'My family', role: 'owner', selfId: null, focusId: null,
  members: [], people: {}, relationships: {}, records: {}, media: {}, localFiles: {}, uploads: [], trees: [], selfSkipped: false, isAdmin: false, hintStates: {}, cart: [], currency: 'NGN', plan: null, freeLimit: 25,
  notify: { enabled: false, hour: 7, minute: 0, subjects: [], familyDates: true },
  outbox: [], lastPulledAt: null,
  syncStatus: 'idle', syncError: null, lastSyncedAt: null,
};

/** Called after each local change; the sync module registers itself here to avoid an import cycle. */
let onChange: () => void = () => {};
export const setChangeListener = (fn: () => void) => { onChange = fn; };

export const useStore = create<State & Actions>()(
  persist(
    (set, get) => {
      /** Applies a row locally and queues it for the server (cloud mode only). */
      const put = <T extends Person | Relationship | FamilyRecord | Media>(table: TableName, row: T) => {
        const s = get();
        const patch = { [table]: { ...s[table], [row.id]: row } } as Partial<State>;
        if (s.mode === 'cloud') patch.outbox = enqueue(s.outbox, table, row, newId(), now());
        set(patch);
        onChange();
        return row;
      };
      const stamp = () => ({ updated_at: now(), created_by: get().userId });

      return {
        ...empty,
        hydrated: false,
        introSeen: false,
        seeIntro() { set({ introSeen: true }); },
        startDemo() {
          const treeId = newId();
          const fam = demoFamily(treeId, newId, now());
          const byId = <T extends { id: string }>(xs: T[]) => Object.fromEntries(xs.map((x) => [x.id, x]));
          set({
            ...empty, mode: 'demo', userId: 'demo', treeId, treeName: 'Okafor family (sample)', role: 'owner',
            selfId: fam.selfId, focusId: fam.selfId,
            people: byId(fam.people), relationships: byId(fam.relationships), records: byId(fam.records),
            members: [{ tree_id: treeId, user_id: 'demo', role: 'owner', display_name: 'Adaeze Okafor' }],
          });
        },
        startCloud(userId, email) {
          const s = get();
          // A different account on this device starts from a clean slate.
          if (s.mode !== 'cloud' || s.userId !== userId) set({ ...empty, mode: 'cloud', userId, email });
          else set({ email });
        },
        setTree(treeId, name, role) {
          const s = get();
          if (s.treeId && s.treeId !== treeId) {
            set({ people: {}, relationships: {}, records: {}, media: {}, outbox: [], uploads: [], lastPulledAt: null, selfId: null, focusId: null, selfSkipped: false, members: [], hintStates: {}, plan: null });
          }
          set({ treeId, treeName: name, role });
        },
        reset() { set({ ...empty }); },
        setFocus(id) { set({ focusId: id }); },
        setSelf(id) { set({ selfId: id, focusId: get().focusId ?? id }); },

        savePerson(p) {
          const s = get();
          const prev = p.id ? s.people[p.id] : undefined;
          const row: Person = {
            given_name: '', family_name: '', other_names: null, sex: 'unknown', birth_date: null, birth_place: null,
            death_date: null, death_place: null, is_living: true, bio: null, linked_user_id: null, deleted_at: null,
            ...prev, ...p, id: p.id ?? newId(), tree_id: s.treeId!, ...stamp(),
            created_by: prev?.created_by ?? s.userId,
          };
          return put('people', row);
        },
        deletePerson(id) {
          const s = get();
          const p = s.people[id];
          if (!p) return;
          for (const r of Object.values(s.relationships)) {
            if (!r.deleted_at && (r.person_a === id || r.person_b === id)) get().unlink(r.id);
          }
          put('people', { ...p, deleted_at: now(), updated_at: now() });
          if (get().focusId === id) set({ focusId: get().selfId });
        },
        link(kind, a, b) {
          const s = get();
          const row: Relationship = { id: newId(), tree_id: s.treeId!, kind, person_a: a, person_b: b, deleted_at: null, ...stamp() };
          return put('relationships', row);
        },
        unlink(relId) {
          const r = get().relationships[relId];
          if (r) put('relationships', { ...r, deleted_at: now(), updated_at: now() });
        },
        saveRecord(r) {
          const s = get();
          const prev = r.id ? s.records[r.id] : undefined;
          const row: FamilyRecord = {
            kind: 'story', title: '', body: '', event_date: null, place: null, person_ids: [], deleted_at: null,
            ...prev, ...r, id: r.id ?? newId(), tree_id: s.treeId!, ...stamp(),
            created_by: prev?.created_by ?? s.userId,
          };
          return put('records', row);
        },
        deleteRecord(id) {
          const r = get().records[id];
          if (r) put('records', { ...r, deleted_at: now(), updated_at: now() });
        },
        saveMedia(m) {
          const s = get();
          const prev = m.id ? s.media[m.id] : undefined;
          const row: Media = {
            kind: 'photo', storage_path: '', mime_type: null, width: null, height: null, duration_ms: null, size_bytes: null,
            caption: null, taken_date: null, language: null, person_ids: [], record_id: null, deleted_at: null,
            ...prev, ...m, id: m.id ?? newId(), tree_id: s.treeId!, ...stamp(), created_by: prev?.created_by ?? s.userId,
          };
          return put('media', row);
        },
        deleteMedia(id) {
          const s = get();
          const m = s.media[id];
          if (!m) return;
          for (const p of Object.values(s.people)) if (p.photo_media_id === id) get().savePerson({ id: p.id, photo_media_id: null });
          put('media', { ...m, deleted_at: now(), updated_at: now() });
        },
        queueUpload(u) {
          const s = get();
          set({ localFiles: { ...s.localFiles, [u.mediaId]: u.uri } });
          if (s.mode === 'cloud') set({ uploads: [...get().uploads.filter((x) => x.mediaId !== u.mediaId), { ...u, attempts: 0 }] });
          onChange();
        },
        skipSelf() { set({ selfSkipped: true }); },
        setNotify(n) { set({ notify: { ...get().notify, ...n } }); },
        _patch(p) { set(p); },
      };
    },
    {
      name: 'nexuss-store-v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ hydrated, syncStatus, syncError, ...rest }) => rest,
      onRehydrateStorage: () => () => useStore.setState({ hydrated: true }),
    },
  ),
);

// ---- Selectors ----
const alive = <T extends { deleted_at: string | null }>(m: Record<string, T>) => Object.values(m).filter((x) => !x.deleted_at);
export const usePeople = () => alive(useStore((s) => s.people));
export const useRels = () => alive(useStore((s) => s.relationships));
export const useRecords = () => alive(useStore((s) => s.records));
export const useMedia = () => alive(useStore((s) => s.media));
export const canEdit = (role: Role) => role === 'owner' || role === 'editor';
