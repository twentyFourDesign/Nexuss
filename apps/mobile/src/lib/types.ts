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

export type TableName = 'people' | 'relationships' | 'records';
export type RowFor<T extends TableName> = T extends 'people'
  ? Person
  : T extends 'relationships'
    ? Relationship
    : FamilyRecord;

/** One local change waiting to be sent to the server. */
export interface Change {
  id: string;
  table: TableName;
  row: Person | Relationship | FamilyRecord;
  at: string;
  attempts: number;
  error?: string;
}
