import type { HistoryEntry, PublicPost } from './types';

// Sample content for demo mode and design review. Check every entry against a primary source before launch.
const e = (id: string, title: string, date: string | null, category: string, subjects: string[], place: string | null, body: string, extra: Partial<HistoryEntry> = {}): HistoryEntry => {
  const [y, m, d] = (date ?? '').split('-');
  return {
    id, title, body, event_date: date, year: y ? +y : null, month: m ? +m : null, day: d ? +d : null, recurring: false, place, category, subjects,
    sources: [{ title: 'Sample source: check before launch' }], status: 'approved', featured: false, review_note: null, submitted_by: null,
    published_at: '2026-10-12T00:00:00Z', created_at: '2026-10-12T00:00:00Z', ...extra,
  };
};

export const SAMPLE_HISTORY: HistoryEntry[] = [
  e('s-indep', 'Nigeria becomes independent', '1960-10-01', 'date', ['politics', 'big-news'], 'Lagos', 'Nigeria became independent from the United Kingdom. The new flag was raised in Lagos, and Abubakar Tafawa Balewa led the government as Prime Minister.', { featured: true }),
  e('s-un', 'Nigeria joins the United Nations', '1960-10-07', 'milestone', ['politics'], 'New York', 'Nigeria was admitted as a member of the United Nations a week after independence.'),
  e('s-repub', 'Nigeria becomes a republic', '1963-10-01', 'government', ['politics'], 'Lagos', 'Nigeria ended its ties to the British monarch as head of state. Nnamdi Azikiwe became the first President.'),
  e('s-coup', 'First military coup ends the First Republic', '1966-01-15', 'politics', ['politics', 'military'], 'Lagos', 'A military coup ended the First Republic and began a long period of military rule.'),
  e('s-states', 'Twelve states replace the four regions', '1967-05-27', 'government', ['politics'], null, 'The federal government divided the country into twelve states.'),
  e('s-biafra', 'The Eastern Region declares secession as Biafra', '1967-05-30', 'politics', ['politics', 'war'], 'Enugu', 'The Eastern Region declared itself the Republic of Biafra.'),
  e('s-war', 'The Civil War begins', '1967-07-06', 'event', ['war', 'military'], null, 'Fighting began between federal and Biafran forces.'),
  e('s-warend', "Nigeria's Civil War ends", '1970-01-15', 'event', ['war', 'military'], 'Lagos', 'Thirty months after it began, the war ended when Biafran leaders formally surrendered to the Federal Government.'),
  e('s-afrd', 'Armed Forces Remembrance Day', '1970-01-15', 'date', ['military', 'heroes'], null, 'Held every year on 15 January to honour members of the armed forces who died in service.', { recurring: true }),
  e('s-festac', "FESTAC '77 opens in Lagos", '1977-01-15', 'event', ['culture', 'tourism'], 'Lagos', 'The Second World Black and African Festival of Arts and Culture opened in Lagos.'),
  e('s-soyinka', 'Wole Soyinka wins the Nobel Prize in Literature', '1986-10-16', 'people', ['literature', 'heroes'], null, 'Soyinka became the first African writer to receive the Nobel Prize in Literature.'),
  e('s-tfa', 'Things Fall Apart is published', '1958', 'milestone', ['literature', 'culture'], null, "Chinua Achebe's first novel, which shaped how Nigerians tell their own story."),
  e('s-achebe', 'Chinua Achebe is born', '1930-11-16', 'people', ['literature', 'heroes'], 'Ogidi', 'Novelist, poet and critic, author of Things Fall Apart.'),
  e('s-frk', 'Funmilayo Ransome-Kuti is born', '1900-10-25', 'people', ['heroes', 'politics'], 'Abeokuta', 'Educator and campaigner for the rights of women.'),
  e('s-abuja', 'Abuja becomes the capital', '1991-12-12', 'government', ['politics'], 'Abuja', 'The seat of government moved from Lagos to Abuja, a planned city at the centre of the country.'),
  e('s-1993', 'Presidential election, later annulled', '1993-06-12', 'politics', ['politics', 'big-news'], null, 'The election was annulled. 12 June is now marked as Democracy Day.'),
  e('s-1999', 'Return to civilian rule', '1999-05-29', 'politics', ['politics'], 'Abuja', 'A civilian government was sworn in, beginning the Fourth Republic.'),
  e('s-eagles', 'Super Eagles win Olympic football gold', '1996-08-03', 'event', ['sports', 'big-news'], 'Atlanta', 'Nigeria beat Argentina in the final of the Olympic football tournament.'),
  e('s-ebola', 'Nigeria declared free of Ebola', '2014-10-20', 'news', ['health', 'big-news'], null, 'The World Health Organization declared the outbreak in Nigeria over.'),
  e('s-ui', 'University College Ibadan founded', '1948', 'milestone', ['education'], 'Ibadan', "The country's first university college, later the University of Ibadan."),
  e('s-osun', 'Osun-Osogbo Sacred Grove named a World Heritage Site', '2005', 'milestone', ['tourism', 'culture'], 'Osogbo', 'UNESCO added the sacred forest and its shrines to the World Heritage List.'),
];

export const SAMPLE_POSTS: PublicPost[] = [
  { id: 'p-enugu', author_id: 'sample', author_name: 'A. O.', title: 'How we celebrated Independence in Enugu', body: 'We woke to drums before sunrise and walked to the square in our best white. My father kept the little flag he was given in his Bible for forty years.', event_date: '1960-10-01', place: 'Enugu', kind: 'story', history_entry_id: 's-indep', allow_comments: true, status: 'public', created_at: '2026-12-10T09:00:00Z', reactions: 128, comments: 14 },
  { id: 'p-kano', author_id: 'sample', author_name: 'Tunde A.', title: 'Race Course, 1960', body: 'My grandfather took this photo from the stands. He always said the noise was louder than any football match.', event_date: '1960-10-01', place: 'Lagos', kind: 'story', history_entry_id: 's-indep', allow_comments: true, status: 'public', created_at: '2026-12-09T18:00:00Z', reactions: 96, comments: 9 },
  { id: 'p-festac', author_id: 'sample', author_name: 'Ngozi E.', title: 'My mother danced at FESTAC', body: 'She was nineteen and part of the troupe from Imo. She still has the programme.', event_date: '1977-01', place: 'Lagos', kind: 'story', history_entry_id: 's-festac', allow_comments: true, status: 'public', created_at: '2026-12-08T12:00:00Z', reactions: 41, comments: 3 },
];
