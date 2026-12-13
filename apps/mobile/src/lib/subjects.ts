import type { IconName } from '../components/icons';

/** Memorable Dates subjects. Ids match the database check on history_entries.subjects. */
export const SUBJECTS: { id: string; label: string; icon: IconName }[] = [
  { id: 'education', label: 'Education', icon: 'book' },
  { id: 'politics', label: 'Politics', icon: 'globe' },
  { id: 'health', label: 'Health', icon: 'heart' },
  { id: 'military', label: 'Military', icon: 'shield' },
  { id: 'war', label: 'War', icon: 'flag' },
  { id: 'heroes', label: 'Heroes & Heroines', icon: 'star' },
  { id: 'tourism', label: 'Tourism', icon: 'pin' },
  { id: 'literature', label: 'Literature', icon: 'edit' },
  { id: 'culture', label: 'Culture', icon: 'sun' },
  { id: 'security', label: 'Security', icon: 'lock' },
  { id: 'big-news', label: 'Big News', icon: 'bell' },
  { id: 'sports', label: 'Sports', icon: 'star' },
  { id: 'economy', label: 'Economy', icon: 'file' },
  { id: 'science', label: 'Science & Tech', icon: 'eye' },
];
export const subjectLabel = (id: string) => SUBJECTS.find((s) => s.id === id)?.label ?? id;

/** Country history categories. */
export const CATEGORIES: { id: string; label: string; icon: IconName }[] = [
  { id: 'news', label: 'News', icon: 'bell' },
  { id: 'date', label: 'Dates', icon: 'cal' },
  { id: 'event', label: 'Events', icon: 'flag' },
  { id: 'milestone', label: 'Milestones', icon: 'star' },
  { id: 'government', label: 'Government', icon: 'shield' },
  { id: 'politics', label: 'Politics', icon: 'globe' },
  { id: 'people', label: 'People', icon: 'users' },
];
export const categoryLabel = (id: string) => CATEGORIES.find((c) => c.id === id)?.label ?? id;
