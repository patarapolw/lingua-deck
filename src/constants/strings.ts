/**
 * User-facing text. Keep copy here so wording can be changed in one place.
 */

/** 1,234 */
const count = (n: number) => n.toLocaleString();
const plural = (n: number, one: string, many: string) => `${count(n)} ${n === 1 ? one : many}`;
/** Infinity (no limit) as a word. */
const left = (n: number) => (Number.isFinite(n) ? count(n) : 'no limit');

export const Strings = {
  appName: 'Lingua Deck',
  tabs: {
    lessons: 'Lessons',
    activity: 'Activity',
    discussions: 'Discussions',
    settings: 'Settings',
  },
  languages: {
    unknown: 'Unknown language',
    picker: (name: string) => `Language: ${name}`,
    pickerHint: 'Shows a list of your languages',
    choose: 'Language',
  },
  lessons: {
    title: 'Lessons',
    empty: 'No lessons yet. Restore a backup in Settings to start.',
    words: (n: number) => plural(n, 'word', 'words'),
    due: (n: number) => `${count(n)} due`,
    new: (n: number) => `${count(n)} new`,
    rowLabel: (title: string, due: number, fresh: number) =>
      `${title}: ${count(due)} due, ${count(fresh)} new`,
    /** The back button's label in an opened lesson. */
    back: 'Lessons',
    notFound: 'This lesson no longer exists.',
    noText: 'This lesson has no text.',
    /** The reader's header button that opens the Markdown editor. */
    edit: 'Edit lesson text',
  },
  lessonEditor: {
    title: 'Edit lesson text',
    /** The two views of the editor. */
    markdown: 'Markdown',
    preview: 'Preview',
    placeholder: 'Write the lesson in Markdown, or paste a web page.',
    paste: 'Paste from clipboard',
    pasteHelp:
      'A copied web page is pasted as Markdown, with its links kept as links, also with the Paste of a long press.',
    pastedAsMarkdown: 'Pasted the web page as Markdown.',
    clipboardEmpty: 'The clipboard has no text to paste.',
    save: 'Save',
    saving: 'Saving…',
    saveFailed: (message: string) => `Couldn't save: ${message}`,
    previewEmpty: 'Nothing to preview yet.',
    discardTitle: 'Discard your changes?',
    discardMessage: 'The lesson text keeps what it had before you started editing.',
    discard: 'Discard',
  },
  activity: {
    title: 'Activity',
    empty: "What's due today in each language, and your study history, will show here.",
    today: 'Today',
    dueNew: (due: number, fresh: number) => `${count(due)} due · ${count(fresh)} new`,
    left: (reviews: number, newCards: number) =>
      `Left today: ${left(reviews)} reviews, ${left(newCards)} new`,
    history: 'History',
    streak: (days: number) => `Streak: ${plural(days, 'day', 'days')}`,
    total: (reviews: number) => `${plural(reviews, 'review', 'reviews')} in all`,
    calendarLabel: (reviews: number, streakDays: number) =>
      `Study calendar. ${plural(reviews, 'review', 'reviews')} in all; streak of ${plural(streakDays, 'day', 'days')}.`,
    /** Calendar month labels, January first. */
    months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    /** Calendar row labels, Monday first; blank rows have no label. */
    weekdays: ['Mon', '', 'Wed', '', 'Fri', '', ''],
    legendNone: 'No reviews',
    /**
     * The legend's short labels, on one line: "Reviews ■ 0 ■ 1–25 … ■ 76–100+". The last range ends
     * at the scale's top, so the daily limit shows; `orMore` adds "+" since days past it share
     * the darkest shade.
     */
    legendUnit: 'Reviews',
    legendShortNone: '0',
    legendShortUnused: '–',
    legendShort: (lowest: number, highest: number, orMore: boolean) =>
      (lowest === highest ? count(lowest) : `${count(lowest)}–${count(highest)}`) +
      (orMore ? '+' : ''),
    /** What a legend shade stands for: `lowest`–`highest` reviews; `orMore` for the darkest with a limit. */
    legendRange: (lowest: number, highest: number, orMore: boolean) =>
      orMore
        ? `${plural(lowest, 'review', 'reviews')} or more`
        : lowest === highest
          ? plural(lowest, 'review', 'reviews')
          : `${count(lowest)}–${count(highest)} reviews`,
    legendUnused: 'Not used yet',
    legendScale: (top: number, isLimit: boolean) =>
      isLimit
        ? `Shades are quarters of the daily limit, ${plural(top, 'review', 'reviews')}.`
        : `Shades are quarters of the busiest day shown, ${plural(top, 'review', 'reviews')}.`,
  },
  discussions: {
    title: 'Discussions',
    empty: 'No discussions yet. Discussions about a word or a lesson will show here.',
    /** What a discussion is about, before its title. */
    kind: { word: 'Word', lesson: 'Lesson' },
    /**
     * A discussion's last time in the list, by how long ago it was (see `discussionListDate`):
     * the time today, "Yesterday", "3 days ago" up to 6 days, then the date.
     */
    when: {
      today: (time: number) =>
        new Date(time).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }),
      yesterday: 'Yesterday',
      daysAgo: (days: number) => `${days} days ago`,
      thisYear: (time: number) =>
        new Date(time).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      otherYear: (time: number) =>
        new Date(time).toLocaleDateString(undefined, {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        }),
    },
    /** A message's date and time. */
    messageTime: (time: number) =>
      new Date(time).toLocaleString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }),
    /** A message's time as a screen reader says it, with who wrote it. */
    messageLabel: (author: string, time: number) =>
      `${author}, ${Strings.discussions.messageTime(time)}`,
    rowLabel: (kind: string, title: string, messages: number) =>
      `${kind}: ${title}, ${plural(messages, 'message', 'messages')}`,
    /** Who wrote a message, by its role; other roles show as they are. */
    roles: { user: 'You', assistant: 'AI' } as Record<string, string | undefined>,
    notFound: 'This discussion is no longer saved.',
    back: 'Discussions',
    delete: 'Delete',
    deleteTitle: 'Delete this discussion?',
    deleteMessage: (title: string) =>
      `The saved discussion about “${title}” will be deleted for good.`,
    deleteFailedTitle: 'Could not delete',
    deleteFailed: (message: string) => `The discussion could not be deleted: ${message}`,
    /** Ends in an ellipsis, as a menu item that opens more to choose from does. */
    related: 'Related…',
    relatedTitle: 'Related discussions',
    relatedSearch: 'Search discussions',
    /** The list's search box. */
    search: 'Search discussions',
    clearSearch: 'Clear search',
    close: 'Close',
    /** Why a related discussion is listed: its word is spelled like this one's. */
    sameSpelling: 'Same spelling',
    noRelated: 'No related discussions yet. Edit the search to look further.',
    noMatch: (query: string) => `No discussions match “${query}”.`,
  },
  /** The app's own confirmation dialog (see `useConfirm`). */
  confirm: {
    cancel: 'Cancel',
    /** A notice's only button. */
    ok: 'OK',
    /** The area around a notice, for screen readers: tapping it closes the notice. */
    close: 'Close',
  },
  /** A header's More menu, which holds a screen's actions. */
  menu: {
    /** What screen readers hear for the More button, a ⋮ icon. */
    more: 'More',
    /** The area around an open menu, for screen readers: tapping it closes the menu. */
    close: 'Close menu',
  },
  markdown: {
    /** A `<details>` block's summary when it has none, as browsers show it. */
    details: 'Details',
  },
  /** The lesson tags in a lesson's text (src/lesson/tags.ts). */
  lessonTags: {
    spoilerHiddenLabel: 'Hidden text',
    spoilerHiddenHint: 'Shows the hidden text',
    spoilerShownHint: 'Hides the text again',
    speak: (text: string) => `Speak: ${text}`,
    playAudio: 'Play audio',
    /** An `<AudioButton>` whose `src` is not a web address. */
    audioUnavailable: 'Audio not available',
    youTube: 'YouTube video',
    youTubePlaylist: 'YouTube playlist',
    playYouTube: 'Plays the video here',
    /** A `<YouTube>` written in a sentence: a link to the video on YouTube. */
    openYouTube: '▶ YouTube',
    /** A `<YouTube>` that names no video or playlist. */
    youTubeUnavailable: 'Video not available',
  },
  settings: {
    title: 'Settings',
    languageHeading: (name: string) => `${name} settings`,
    languageHelp: 'These apply to this language only. Pick another language at the top.',
    maxReviews: 'Reviews per 24 hours',
    maxNewCards: 'New cards per 24 hours',
    noLimit: 'No limit',
    /** Shown after the new-card limit was cut to the review limit. */
    newCutToReviews: (limit: number) =>
      `Saved. New cards cut to ${count(limit)}, the review limit: they can't be more than reviews.`,
    /** Shown when the new-card limit is above the review limit (null new cards: no limit). */
    moreNewThanReviews: (newCards: number | null, reviews: number) =>
      newCards === null
        ? `New cards have no limit, but reviews are limited to ${count(reviews)} per 24 hours: the cards you start may not get their next reviews in time.`
        : `More new cards (${count(newCards)}) than reviews (${count(reviews)}) per 24 hours. New cards will be cut to ${count(reviews)} when you leave the field.`,
    noLimitFor: (field: string) => `No limit on ${field.toLowerCase()}`,
    aiInstructions: 'AI system prompt',
    aiInstructionsHelp: 'Added to every discussion with the AI about this language.',
    saved: 'Saved',
    invalidNumber: (minimum: number) =>
      `Enter a number, ${minimum} or more. For no limit, tick “No limit”.`,
    allLanguagesHeading: 'All languages',
    backupHeading: 'Back up',
    backupHelp:
      'Saves everything in this app (lessons, cards and progress, sentences, discussions, activity and settings) to one file, in a folder you choose on this phone or in Drive.',
    backupButton: 'Choose backup folder…',
    /** Once a folder is known, backing up is one tap. */
    backupNow: (folder: string) => `Back up to ${folder}`,
    backupChooseOther: 'Choose another folder…',
    backupFolderUnnamed: 'the last folder',
    backingUp: 'Saving…',
    savedTo: (fileName: string, folder: string) => `Saved ${fileName} in ${folder}`,
    backupFailed: (message: string) => `Backup failed: ${message}`,
    /** In the browser, which can't save into a folder: a backup is a download. */
    backupHelpDownload:
      'Saves everything in this app (lessons, cards and progress, sentences, discussions, activity and settings) to one file, as a download.',
    backupDownload: 'Download backup',
    downloaded: (fileName: string) => `Downloaded ${fileName}`,
    restoreHeading: 'Restore',
    /** Restore's help, around a link to the old app: before, the link's text, after. */
    restoreHelp: [
      'Pick a backup from this app, or one exported from ',
      'lingua_srs',
      ". It replaces everything here with the backup's lessons, cards, sentences, discussions, activity and settings.",
    ] as const,
    linguaSrsUrl: 'https://github.com/patarapolw/lingua_srs',
    restoreButton: 'Restore from backup file…',
    restoring: 'Restoring…',
    confirmTitle: 'Replace everything?',
    confirmMessage: 'Everything in this app will be replaced by the backup.',
    confirmReplace: 'Replace',
    restored: (s: {
      lessons: number;
      words: number;
      cards: number;
      sentences: number;
      discussions: number;
      activityDays: number;
    }) =>
      `Restored ${plural(s.lessons, 'lesson', 'lessons')}, ${plural(s.words, 'word', 'words')}, ` +
      `${plural(s.cards, 'card', 'cards')}, ${plural(s.sentences, 'sentence', 'sentences')}, ` +
      `${plural(s.discussions, 'discussion', 'discussions')} and ${plural(s.activityDays, 'day', 'days')} of activity.`,
    skipped: (what: string, n: number) => `Skipped ${count(n)}: ${what}`,
    failed: (message: string) => `Restore failed: ${message}`,
  },
} as const;
