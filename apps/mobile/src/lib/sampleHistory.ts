import { HISTORY_DATA } from './historyData';
import type { HistoryEntry, PublicPost } from './types';

// Demo mode uses the same sourced events that the database seed loads (see data/history and scripts/build-history.mjs).
export const SAMPLE_HISTORY: HistoryEntry[] = HISTORY_DATA;

export const SAMPLE_POSTS: PublicPost[] = [
  { id: 'p-enugu', author_id: 'sample', author_name: 'A. O.', title: 'How we celebrated Independence in Enugu', body: 'We woke to drums before sunrise and walked to the square in our best white. My father kept the little flag he was given in his Bible for forty years.', event_date: '1960-10-01', place: 'Enugu', kind: 'story', history_entry_id: 'ng-1960-independence', allow_comments: true, status: 'public', created_at: '2026-12-10T09:00:00Z', reactions: 128, comments: 14 },
  { id: 'p-kano', author_id: 'sample', author_name: 'Tunde A.', title: 'Race Course, 1960', body: 'My grandfather took this photo from the stands. He always said the noise was louder than any football match.', event_date: '1960-10-01', place: 'Lagos', kind: 'story', history_entry_id: 'ng-1960-independence', allow_comments: true, status: 'public', created_at: '2026-12-09T18:00:00Z', reactions: 96, comments: 9 },
  { id: 'p-festac', author_id: 'sample', author_name: 'Ngozi E.', title: 'My mother danced at FESTAC', body: 'She was nineteen and part of the troupe from Imo. She still has the programme.', event_date: '1977-01', place: 'Lagos', kind: 'story', history_entry_id: 'ng-1977-festac-opens', allow_comments: true, status: 'public', created_at: '2026-12-08T12:00:00Z', reactions: 41, comments: 3 },
];
