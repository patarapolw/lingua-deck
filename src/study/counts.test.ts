import { insertRows } from '@/data/database';

import { DAY, HOUR } from './card';
import { languageCounts, lessonCounts, remainingToday } from './counts';

import { migratedDatabase } from '../../test/support/node-database';

const NOW = Date.UTC(2026, 10, 28, 12);

type CardSpec = {
  status?: 'new' | 'learning' | 'review';
  dueAt?: number;
  enabled?: boolean;
  suspended?: boolean;
  introducedAt?: number | null;
};

/** Lessons A and B share word `shared`; each card spec becomes one card of its own word. */
async function setUp(cards: Record<string, CardSpec & { lessons: string[]; language?: string }>) {
  const db = await migratedDatabase();
  await insertRows(
    db,
    'lessons',
    ['id', 'title', 'language', 'native_language', 'position'],
    [
      ['A', 'A', 'xx', 'en', 0],
      ['B', 'B', 'xx', 'en', 1],
    ],
  );
  let position = 0;
  for (const [word, spec] of Object.entries(cards)) {
    await insertRows(db, 'words', ['id', 'language'], [[word, spec.language ?? 'xx']]);
    for (const lesson of spec.lessons) {
      await insertRows(
        db,
        'lesson_words',
        ['lesson_id', 'word_id', 'position', 'text'],
        [[lesson, word, position++, word]],
      );
    }
    await insertRows(
      db,
      'cards',
      [
        'id',
        'word_id',
        'direction',
        'enabled',
        'suspended',
        'status',
        'interval_days',
        'repetitions',
        'ease',
        'due_at',
        'lapses',
        'introduced_at',
      ],
      [
        [
          `${word}-card`,
          word,
          'targetToNative',
          spec.enabled === false ? 0 : 1,
          spec.suspended ? 1 : 0,
          spec.status ?? 'new',
          0,
          0,
          2.5,
          spec.dueAt ?? NOW,
          0,
          spec.introducedAt ?? null,
        ],
      ],
    );
  }
  return db;
}

describe('lessonCounts and languageCounts', () => {
  it('count due and new cards, skipping off and suspended ones', async () => {
    const db = await setUp({
      due: { lessons: ['A'], status: 'review', dueAt: NOW - HOUR },
      later: { lessons: ['A'], status: 'review', dueAt: NOW + HOUR },
      relearning: { lessons: ['A'], status: 'learning', dueAt: NOW },
      fresh: { lessons: ['A'], status: 'new' },
      off: { lessons: ['A'], status: 'new', enabled: false },
      suspended: { lessons: ['A'], status: 'review', dueAt: NOW - HOUR, suspended: true },
      shared: { lessons: ['A', 'B'], status: 'review', dueAt: NOW - DAY },
    });

    const lessons = await lessonCounts(db, NOW);
    expect(lessons.get('A')).toEqual({ due: 3, new: 1 });
    expect(lessons.get('B')).toEqual({ due: 1, new: 0 });

    // The shared word's card counts once for the language.
    expect((await languageCounts(db, NOW)).get('xx')).toEqual({ due: 3, new: 1 });
  });

  it('keep languages apart', async () => {
    const db = await setUp({
      one: { lessons: ['A'], status: 'new', language: 'xx' },
      two: { lessons: ['A'], status: 'new', language: 'yy' },
    });
    const counts = await languageCounts(db, NOW);
    expect(counts.get('xx')).toEqual({ due: 0, new: 1 });
    expect(counts.get('yy')).toEqual({ due: 0, new: 1 });
  });
});

describe('remainingToday', () => {
  const limits = { maxReviews: 100, maxNewCards: 10 };

  async function withReviews(times: number[], cards: Parameters<typeof setUp>[0] = {}) {
    const db = await setUp(cards);
    await insertRows(
      db,
      'review_log',
      ['language', 'reviewed_at'],
      times.map((t) => ['xx', t]),
    );
    return db;
  }

  it('counts reviews in the last 24 hours against the review limit', async () => {
    const db = await withReviews([NOW - HOUR, NOW - 23 * HOUR, NOW - 25 * HOUR]);
    expect((await remainingToday(db, 'xx', limits, NOW)).reviews).toBe(98);
  });

  it('counts a new card’s first review against the new-card limit instead', async () => {
    const db = await withReviews([NOW - HOUR, NOW - HOUR], {
      started: { lessons: ['A'], status: 'review', introducedAt: NOW - HOUR },
    });
    const left = await remainingToday(db, 'xx', limits, NOW);
    expect(left.reviews).toBe(99);
    expect(left.newCards).toBe(9);
  });

  it('gives each language its own limits', async () => {
    const db = await withReviews([NOW - HOUR]);
    expect((await remainingToday(db, 'yy', limits, NOW)).reviews).toBe(100);
  });

  it('treats null as no limit, and 0 as none allowed', async () => {
    const db = await withReviews([NOW - HOUR]);
    expect(await remainingToday(db, 'xx', { maxReviews: null, maxNewCards: null }, NOW)).toEqual({
      reviews: Infinity,
      newCards: Infinity,
    });
    expect(await remainingToday(db, 'xx', { maxReviews: 0, maxNewCards: 0 }, NOW)).toEqual({
      reviews: 0,
      newCards: 0,
    });
  });
});
