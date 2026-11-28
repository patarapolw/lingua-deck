/**
 * User-facing text. Keep copy here so wording can be changed in one place.
 */
export const Strings = {
  appName: 'Lingua Deck',
  tabs: {
    lessons: 'Lessons',
    activity: 'Activity',
    settings: 'Settings',
  },
  lessons: {
    title: 'Lessons',
    empty: 'No lessons yet. Restore a backup or create a lesson to start.',
  },
  activity: {
    title: 'Activity',
    empty: "What's due today in each language, and your study history, will show here.",
  },
  settings: {
    title: 'Settings',
    empty: 'Backup, restore and the AI key will live here.',
  },
} as const;
