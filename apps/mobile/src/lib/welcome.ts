import type { BrandIconName } from '../components/BrandIcon';

export interface WelcomeSlide {
  eyebrow: string;
  title: string;
  body: string;
  icon: BrandIconName | 'mark';
  orbit: BrandIconName[];
  points: { icon: BrandIconName; title: string; sub: string }[];
  motto?: string;
}

/** The welcome tour: what Nexuss is, then each part of the app in the order people meet it. */
export const WELCOME_SLIDES: WelcomeSlide[] = [
  {
    eyebrow: 'Welcome to Nexuss',
    title: "Connecting Nigeria's Stories",
    body: "Nexuss maps your family's lineage, the places your people moved through, and the history of the nation they lived in, in one archive your family keeps together.",
    icon: 'mark',
    orbit: ['lineage', 'voice', 'history', 'today'],
    points: [],
    motto: 'Made to preserve lineage, culture, milestones and history.',
  },
  {
    eyebrow: 'Your family tree',
    title: 'Build your tree together',
    body: 'Add parents, grandparents, spouses, children and in-laws. Invite relatives with a code so everyone can add what they know.',
    icon: 'lineage',
    orbit: ['together', 'private', 'offline'],
    points: [
      { icon: 'together', title: 'Invite relatives to help', sub: 'Owners, editors and viewers, each with the right access' },
      { icon: 'private', title: 'Private to your family', sub: 'Only members of your tree can see it' },
      { icon: 'offline', title: 'Works without a connection', sub: 'Changes save on your phone and sync later' },
    ],
  },
  {
    eyebrow: 'Stories and memories',
    title: 'Keep every voice',
    body: "Record elders telling their stories, add old photographs and documents, and mark each person's milestones.",
    icon: 'voice',
    orbit: ['photos', 'stories', 'hints'],
    points: [
      { icon: 'voice', title: 'Record oral history', sub: 'Record now and add the written text later' },
      { icon: 'photos', title: 'Photos and documents', sub: 'Stored privately, opened only by your family' },
      { icon: 'hints', title: 'Hints', sub: 'Suggestions for relatives and records to add next' },
    ],
  },
  {
    eyebrow: 'Country history',
    title: 'The history they lived through',
    body: "Sourced events from 1900 to today, checked by Nexuss editors. Each one shows who in your tree was alive at the time.",
    icon: 'history',
    orbit: ['timeline', 'stories', 'orgs'],
    points: [
      { icon: 'history', title: 'Browse by subject, year or place', sub: 'Politics, culture, sport, heroes and more, every entry with sources' },
      { icon: 'timeline', title: 'Timelines', sub: 'Eras, lives and themes, told in order' },
      { icon: 'orgs', title: 'Organizations', sub: 'Associations, NGOs and government share verified history' },
    ],
  },
  {
    eyebrow: 'Today in History',
    title: 'Something to remember every day',
    body: "One message each morning with the memorable dates you choose, alongside your own family's birthdays and anniversaries.",
    icon: 'today',
    orbit: ['lineage', 'history', 'keepsake'],
    points: [
      { icon: 'today', title: 'Choose your subjects', sub: 'Only the kinds of history you care about' },
      { icon: 'lineage', title: 'Family dates too', sub: 'Births, marriages and remembrances in your tree' },
      { icon: 'keepsake', title: 'Plans and keepsakes', sub: 'Grow your tree and order printed keepsakes when you are ready' },
    ],
  },
  {
    eyebrow: 'Start your archive',
    title: "Your family's story starts here",
    body: 'Create your tree and invite a relative, or look around a sample family first.',
    icon: 'mark',
    orbit: ['together', 'voice', 'today', 'history'],
    points: [],
    motto: 'Lineage. Culture. Milestones. History.',
  },
];
