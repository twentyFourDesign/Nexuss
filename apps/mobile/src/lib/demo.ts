import type { FamilyRecord, Person, Relationship } from './types';

/** A sample family for demo mode, so the app can be explored before Supabase is connected. */
export function demoFamily(treeId: string, newId: () => string, now: string) {
  const base = { tree_id: treeId, created_by: null, updated_at: now, deleted_at: null };
  const person = (given: string, family: string, sex: Person['sex'], birth: string | null, extra: Partial<Person> = {}): Person => ({
    ...base, id: newId(), given_name: given, family_name: family, other_names: null, sex, birth_date: birth, birth_place: null,
    death_date: null, death_place: null, is_living: true, bio: null, linked_user_id: null, ...extra,
  });
  const lawrence = person('Lawrence', 'Okafor', 'male', '1931-01-15', { birth_place: 'Nsukka', death_date: '2004-06', is_living: false, bio: 'Teacher, then headmaster at a mission school in Enugu.' });
  const grace = person('Grace', 'Okafor', 'female', '1936', { birth_place: 'Onitsha', other_names: 'née Eze', death_date: '2011', is_living: false });
  const emeka = person('Emeka', 'Okafor', 'male', '1958-03', { birth_place: 'Enugu' });
  const ngozi = person('Ngozi', 'Okafor', 'female', '1962', { birth_place: 'Aba' });
  const chuka = person('Chukwuemeka', 'Okafor', 'male', '1964', { birth_place: 'Kano' });
  const you = person('Adaeze', 'Okafor', 'female', '1988-05-21', { birth_place: 'Lagos', bio: 'This is you in the sample family.' });
  const obi = person('Obinna', 'Okafor', 'male', '1991', { birth_place: 'Lagos' });

  const rel = (kind: Relationship['kind'], a: Person, b: Person): Relationship => ({ ...base, id: newId(), kind, person_a: a.id, person_b: b.id });
  const relationships = [
    rel('spouse', lawrence, grace),
    rel('parent', lawrence, emeka), rel('parent', grace, emeka),
    rel('parent', lawrence, chuka), rel('parent', grace, chuka),
    rel('spouse', emeka, ngozi),
    rel('parent', emeka, you), rel('parent', ngozi, you),
    rel('parent', emeka, obi), rel('parent', ngozi, obi),
  ];

  const rec = (kind: FamilyRecord['kind'], title: string, body: string, date: string | null, place: string | null, people: Person[]): FamilyRecord => ({
    ...base, id: newId(), kind, title, body, event_date: date, place, person_ids: people.map((p) => p.id),
  });
  const records = [
    rec('story', 'How we celebrated Independence in Enugu', 'Grandpa Lawrence walked the whole family to the square before sunrise, everyone in their best white. He kept the little flag he was given in his Bible for forty years.', '1960-10-01', 'Enugu', [lawrence, grace]),
    rec('milestone', 'Moving north to Kano', 'Lawrence took a teaching post in Kano. Chukwuemeka was born there the next year.', '1963', 'Kano', [lawrence, grace]),
    rec('milestone', 'Emeka and Ngozi marry', 'A church wedding at St Michael\'s, Aba, followed by the traditional ceremony in Ngozi\'s village.', '1986-12', 'Aba', [emeka, ngozi]),
    rec('document', 'Lawrence\'s teaching certificate', 'Grade II Teacher\'s Certificate. The original is with Uncle Chukwuemeka.', '1955', 'Enugu', [lawrence]),
  ];

  return { people: [lawrence, grace, emeka, ngozi, chuka, you, obi], relationships, records, selfId: you.id };
}
