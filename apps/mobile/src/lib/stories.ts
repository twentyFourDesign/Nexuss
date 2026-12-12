/** Languages a recording can be tagged with. Transcripts are planned for a later release. */
export const LANGUAGES = ['English', 'Pidgin', 'Yoruba', 'Igbo', 'Hausa', 'Other'] as const;

/** Guided interview questions, grouped by theme. */
export const PROMPTS: { theme: string; questions: string[] }[] = [
  { theme: 'Childhood', questions: [
    'Where were you born, and what was the house like?',
    'What was your village or town like when you were a child?',
    'What games did you play, and with whom?',
    'Who looked after you, and what do you remember about them?',
  ] },
  { theme: 'Family', questions: [
    'What were your parents like? What did they do for a living?',
    'What do you know about your grandparents?',
    'How did you meet your husband or wife?',
    'What was your wedding like?',
  ] },
  { theme: 'Work and moving', questions: [
    'What was your first job?',
    'Did the family ever move? Why, and what was it like?',
    'What did you hope your children would become?',
  ] },
  { theme: 'Culture and faith', questions: [
    'Which festivals did your family celebrate, and how?',
    'What songs, proverbs or stories were told at home?',
    'What does our family name mean, and where does it come from?',
  ] },
  { theme: 'History', questions: [
    'Where were you on Independence Day in 1960?',
    'How did the Civil War affect our family?',
    'What big news do you remember hearing on the radio?',
  ] },
];

export const fmtDuration = (ms: number | null | undefined) => {
  const s = Math.max(0, Math.round((ms ?? 0) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export function mimeForRecording(uri: string): string {
  const u = uri.toLowerCase();
  if (u.includes('.webm') || u.startsWith('blob:')) return 'audio/webm';
  if (u.includes('.mp3')) return 'audio/mpeg';
  if (u.includes('.aac')) return 'audio/aac';
  return 'audio/mp4';
}
