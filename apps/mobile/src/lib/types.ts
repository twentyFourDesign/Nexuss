// Shapes shared by the local store and the Supabase tables (see supabase/migrations).
// Every row carries updated_at and deleted_at so devices can sync changes, including deletions.

export type Role = 'owner' | 'editor' | 'viewer';
export type Sex = 'female' | 'male' | 'unknown';
export type RelKind = 'parent' | 'spouse';
export type RecordKind = 'story' | 'milestone' | 'document';

/** A date as precise as the family knows it: "1960", "1960-10" or "1960-10-01". */
export type PartialDate = string;

interface Row {
  id: string;
  tree_id: string;
  created_by: string | null;
  updated_at: string;
  deleted_at: string | null;
}

export interface Tree {
  id: string;
  name: string;
  owner_id: string;
  updated_at: string;
}

export interface TreeMember {
  tree_id: string;
  user_id: string;
  role: Role;
  display_name: string | null;
}

export interface Person extends Row {
  given_name: string;
  family_name: string;
  other_names: string | null;
  sex: Sex;
  birth_date: PartialDate | null;
  birth_place: string | null;
  death_date: PartialDate | null;
  death_place: string | null;
  is_living: boolean;
  bio: string | null;
  linked_user_id: string | null;
  photo_media_id?: string | null;
}

/** kind 'parent': person_a is a parent of person_b. kind 'spouse': a and b are partners. */
export interface Relationship extends Row {
  kind: RelKind;
  person_a: string;
  person_b: string;
}

export interface FamilyRecord extends Row {
  kind: RecordKind;
  title: string;
  body: string;
  event_date: PartialDate | null;
  place: string | null;
  person_ids: string[];
}

export type MediaKind = 'photo' | 'audio' | 'document';
export interface Media extends Row {
  kind: MediaKind;
  storage_path: string;
  mime_type: string | null;
  width: number | null;
  height: number | null;
  duration_ms: number | null;
  size_bytes: number | null;
  caption: string | null;
  taken_date: PartialDate | null;
  language: string | null;
  person_ids: string[];
  record_id: string | null;
}

/** A file waiting to be uploaded before its media row is sent. */
export interface Upload { mediaId: string; path: string; uri: string; mime: string; attempts: number; error?: string }

export interface TreeSummary { id: string; name: string; role: Role }

export type TableName = 'people' | 'relationships' | 'records' | 'media';
export type RowFor<T extends TableName> = T extends 'people'
  ? Person
  : T extends 'relationships'
    ? Relationship
    : T extends 'records'
      ? FamilyRecord
      : Media;

/** One local change waiting to be sent to the server. */
export interface Change {
  id: string;
  table: TableName;
  row: Person | Relationship | FamilyRecord | Media;
  at: string;
  attempts: number;
  error?: string;
}

export type EntryStatus = 'pending' | 'changes' | 'approved' | 'declined';
export interface Source { title: string; url?: string }
export interface HistoryEntry {
  id: string;
  title: string;
  body: string;
  event_date: PartialDate | null;
  year: number | null;
  month: number | null;
  day: number | null;
  recurring: boolean;
  place: string | null;
  category: string;
  subjects: string[];
  sources: Source[];
  status: EntryStatus;
  featured: boolean;
  review_note: string | null;
  submitted_by: string | null;
  published_at: string | null;
  created_at: string;
  org_id?: string | null;
  /** Ids of the named timelines this entry belongs to (see HistoryTimeline). */
  timelines?: string[];
}

/** A named run of history entries: a ruler's years, a life, or a theme. */
export interface HistoryTimeline {
  id: string;
  title: string;
  period: string;
  summary: string;
  sort: number;
}

export interface PublicPost {
  id: string;
  author_id: string;
  author_name: string | null;
  title: string;
  body: string;
  event_date: PartialDate | null;
  place: string | null;
  kind: 'story' | 'milestone' | 'document' | 'photo';
  history_entry_id: string | null;
  allow_comments: boolean;
  status: 'public' | 'hidden' | 'removed';
  created_at: string;
  reactions?: number;
  comments?: number;
  mine?: boolean;
}
export interface PostComment { id: string; post_id: string; user_id: string; author_name: string | null; body: string; created_at: string }
