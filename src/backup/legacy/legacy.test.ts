import { languageCounts } from '@/study/counts';

import { replaceAppData } from '../write';
import { convertLegacy, parseMarks, parseTime, rewriteLegacyMarkup } from './convert';
import { lessonIdFromFileName, readLegacyBackup, readSharedPreferencesXml } from './read';

import { legacyBackupJson } from '../../../test/fixtures/legacy';
import { migratedDatabase } from '../../../test/support/node-database';

const NOW = Date.parse('2026-11-28T12:00:00.000Z');

const convert = () => convertLegacy(readLegacyBackup(legacyBackupJson()), NOW);

describe('readLegacyBackup', () => {
  it('reads preferences and lesson texts, never the API key', () => {
    const input = readLegacyBackup(legacyBackupJson());
    expect(input.preferences.lingua_srs_active_language).toBe('ko');
    expect(input.preferences).not.toHaveProperty('lingua_srs_deepseek_api_key');
    expect(input.lessonTexts['lesson-ko']).toBe('# Food\n\n밥');
  });

  it('refuses other files', () => {
    expect(() => readLegacyBackup('{"format":"other","version":1}')).toThrow(
      'not a lingua_srs backup',
    );
  });
});

describe('readSharedPreferencesXml', () => {
  it('reads the same values as the backup file', () => {
    const xml = `<?xml version='1.0' encoding='utf-8' standalone='yes' ?>
<map>
    <string name="flutter.lingua_srs_lessons">[{&quot;id&quot;:&quot;a&amp;b&quot;,&quot;title&quot;:&quot;&#54620; &lt;1&gt;&quot;}]</string>
    <long name="flutter.lingua_srs_max_reviews_24h" value="100" />
    <boolean name="flutter.lingua_srs_autoplay" value="false" />
    <string name="flutter.lingua_srs_review_timestamps_24h">VGhpcyBpcyB0aGUgcHJlZml4IGZvciBhIGxpc3Qu![&quot;2026-11-28T08:00:00.000Z&quot;]</string>
    <string name="flutter.lingua_srs_deepseek_api_key">sk-secret</string>
    <string name="flutter.other_app_key">x</string>
</map>`;
    expect(readSharedPreferencesXml(xml)).toEqual({
      lingua_srs_lessons: '[{"id":"a&b","title":"한 <1>"}]',
      lingua_srs_max_reviews_24h: 100,
      lingua_srs_autoplay: false,
      lingua_srs_review_timestamps_24h: ['2026-11-28T08:00:00.000Z'],
    });
  });
});

describe('lessonIdFromFileName', () => {
  it('decodes the base64url id', () => {
    expect(lessonIdFromFileName('lesson_markdown/bGVzc29uLWtv.md')).toBe('lesson-ko');
    expect(lessonIdFromFileName('lesson_markdown/')).toBeNull();
  });
});

describe('parseTime', () => {
  it('reads Dart microseconds, and times without a zone as local', () => {
    expect(parseTime('2026-11-22T03:12:26.462464Z')).toBe(Date.UTC(2026, 10, 22, 3, 12, 26, 462));
    expect(parseTime('2026-11-08T09:00:00.000')).toBe(new Date(2026, 10, 8, 9).getTime());
    expect(parseTime('not a time')).toBeNull();
    expect(parseTime(null)).toBeNull();
  });
});

describe('parseMarks', () => {
  it('turns **marks** into spans', () => {
    expect(parseMarks('Did you eat **rice**?')).toEqual({
      text: 'Did you eat rice?',
      spans: [[12, 16]],
    });
    expect(parseMarks('**a** and **b**')).toEqual({
      text: 'a and b',
      spans: [
        [0, 1],
        [6, 7],
      ],
    });
    expect(parseMarks('no marks')).toEqual({ text: 'no marks', spans: [] });
    expect(parseMarks('**unpaired')).toBeNull();
  });
});

describe('rewriteLegacyMarkup', () => {
  it('writes the old spoiler spans as <Spoiler>, keeping what is inside', () => {
    expect(
      rewriteLegacyMarkup(
        '- 학생 <AudioButton src="a.mp3" /> = <span class="md spoiler">a **student**</span>',
      ),
    ).toBe('- 학생 <AudioButton src="a.mp3" /> = <Spoiler>a **student**</Spoiler>');
    expect(
      rewriteLegacyMarkup('<span class="spoiler">a</span>, <span class="spoiler">b</span>'),
    ).toBe('<Spoiler>a</Spoiler>, <Spoiler>b</Spoiler>');
  });

  it('leaves other spans and text alone', () => {
    const text = '<span class="note">x</span> <span style="color: red">y</span> # Food\n\n밥';
    expect(rewriteLegacyMarkup(text)).toBe(text);
  });
});

describe('convertLegacy', () => {
  it('rewrites lesson texts in the lesson tags', () => {
    const input = readLegacyBackup(legacyBackupJson());
    input.lessonTexts['lesson-ko'] = '밥 = <span class="md spoiler">rice</span>';
    const { data } = convertLegacy(input, NOW);
    expect(data.lessonTexts).toEqual([
      { lessonId: 'lesson-ko', text: '밥 = <Spoiler>rice</Spoiler>' },
    ]);
  });

  it('keeps lessons in order, with one language subtag each', () => {
    const { data } = convert();
    expect(data.lessons.map((l) => [l.id, l.language, l.nativeLanguage, l.position])).toEqual([
      ['lesson-ko', 'ko', 'en', 0],
      ['lesson-zh-1', 'zh', 'en', 1],
      ['lesson-zh-2', 'zh', 'en', 2],
    ]);
  });

  it('gives each word one entry per lesson, with readings and forms', () => {
    const { data } = convert();
    const entry = (lessonId: string, wordId: string) =>
      data.lessonWords.find((w) => w.lessonId === lessonId && w.wordId === wordId);

    expect(entry('lesson-ko', 'w-hakgyo')?.forms).toEqual([{ text: '學校', script: 'Hani' }]);
    expect(entry('lesson-zh-1', 'w-xuesheng')).toMatchObject({
      readings: ['xué sheng'],
      forms: [{ text: '學生', script: 'Hant' }],
    });
    // The same as the word: not a form.
    expect(entry('lesson-zh-1', 'w-ren')?.forms).toEqual([]);
    // Each lesson keeps its own translation.
    expect(entry('lesson-zh-2', 'w-xuesheng')?.translation).toBe('pupil');
    expect(data.lessonWords).toHaveLength(5);
  });

  it('takes words and cards from the shared vocab, once per word', () => {
    const { data, report } = convert();
    expect(data.words.map((w) => [w.id, w.language])).toEqual([
      ['w-bap', 'ko'],
      ['w-hakgyo', 'ko'],
      ['w-xuesheng', 'zh'],
      ['w-ren', 'zh'],
    ]);
    expect(data.words.find((w) => w.id === 'w-xuesheng')).toMatchObject({
      useAudio: false,
      tts: 'xuesheng',
    });
    expect(data.cards).toHaveLength(8);
    expect(data.cards.find((c) => c.id === 'c-bap-1')).toMatchObject({
      wordId: 'w-bap',
      direction: 'targetToNative',
      status: 'review',
      intervalDays: 6,
      repetitions: 2,
      ease: 2.36,
      dueAt: Date.UTC(2026, 10, 27, 9, 0, 0, 123),
      lastRating: 'good',
      introducedAt: Date.UTC(2026, 10, 15, 9),
    });
    expect(data.cards.find((c) => c.id === 'c-bap-2')?.enabled).toBe(false);
    expect(data.cards.find((c) => c.id === 'c-xs-1')?.suspended).toBe(true);
    expect(data.cards.find((c) => c.id === 'c-ren-1')?.status).toBe('new');
    expect(report.skipped['saved words that no lesson has']).toBe(1);
  });

  it('links sentences with their emphasis as spans', () => {
    const { data, report } = convert();
    const links = data.lessonWordSentences.filter((l) => l.wordId === 'w-bap');
    expect(links.map((l) => [l.sentenceId, l.position])).toEqual([
      ['s1', 0],
      ['s2', 1],
    ]);
    expect(links[0].emphasis).toEqual({ text: [[0, 1]], translation: [[12, 16]] });
    expect(links[1].emphasis).toBeNull();
    expect(report.skipped['emphasis that no longer matches its sentence']).toBe(1);
    expect(report.skipped['sentence links to a missing sentence']).toBe(1);

    // A word the lesson lists twice is one lesson word, with the sentences of both copies.
    expect(
      data.lessonWordSentences.filter((l) => l.lessonId === 'lesson-zh-1' && l.wordId === 'w-ren'),
    ).toEqual([
      { lessonId: 'lesson-zh-1', wordId: 'w-ren', sentenceId: 's3', position: 0, emphasis: null },
    ]);
    expect(report.notes).toEqual([
      'HSK 1: “人” is listed 2 times; merged into one, keeping every sentence',
    ]);

    // A sentence whose lesson is gone keeps its text, with an unknown language.
    expect(data.sentences.find((s) => s.id === 's3')).toMatchObject({
      lessonId: null,
      language: 'und',
    });
  });

  it('joins a word’s discussion threads, oldest first, and drops orphans', () => {
    const { data, report } = convert();
    expect(data.discussions).toHaveLength(2);
    const word = data.discussions.find((d) => 'wordId' in d.subject)!;
    expect(word.messages.map((m) => m.content)).toEqual([
      'And in s1?',
      'Like this.',
      'Why 밥?',
      'Because…',
    ]);
    expect(data.discussions.find((d) => 'lessonId' in d.subject)?.subject).toEqual({
      lessonId: 'lesson-zh-1',
    });
    expect(report.skipped['AI discussions about a deleted word']).toBe(1);
  });

  it('splits activity by language as the old app did, with old reviews going to the rest language', () => {
    const { data } = convert();
    const rows = data.activityDays.map(
      ({ day, language, device, reviews, again, hard, good, easy, newCards }) =>
        [day, language, device, reviews, again, hard, good, easy, newCards].join(' '),
    );
    expect(rows.sort()).toEqual(
      [
        // 10 reviews, 6 recorded by language; the other 4 (1 again, 3 good, 1 new) go to ko.
        '2026-11-27 ko  8 2 0 6 0 2',
        '2026-11-27 zh  2 0 0 2 0 1',
        '2026-11-26 ko  4 0 0 0 0 0',
        '2026-11-25 ko other-device 5 1 1 2 1 2',
        // zh-CN from another device is the same language as this device's zh-cn.
        '2026-11-27 zh other-device 3 0 0 3 0 0',
      ].sort(),
    );
  });

  it('keeps recent review times for the 24-hour limit', () => {
    const { data } = convert();
    expect(
      data.reviewLog.map((r) => [r.language, new Date(r.reviewedAt).toISOString()]).sort(),
    ).toEqual([
      ['ko', '2026-11-28T08:00:00.000Z'],
      ['ko', '2026-11-28T08:30:00.000Z'],
      ['zh', '2026-11-27T20:00:00.000Z'],
    ]);
  });

  it('carries settings over and reports what it left behind', () => {
    const { data, report } = convert();
    expect(data.settings).toEqual({
      autoplay: false,
      showAi: true,
      activeLanguage: 'ko',
      lessonHierarchyOrder: { 'folder:unit 1': 0 },
    });
    // Limits and the AI prompt were one global value: every language starts with it. Suggested
    // questions go to the language each names (zh-cn is zh).
    expect(data.languageSettings).toEqual({
      ko: {
        maxReviewsPer24h: 100,
        maxNewCardsPer24h: 10,
        aiInstructions: 'Answer briefly.',
        aiTypedQuestions: {
          'ko:word:etymology': { language: 'ko', scope: 'word', template: 'Etymology?', uses: 2 },
        },
      },
      zh: {
        maxReviewsPer24h: 100,
        maxNewCardsPer24h: 10,
        aiInstructions: 'Answer briefly.',
        aiTypedQuestions: {
          'zh-cn:word:tones': { language: 'zh-cn', scope: 'word', template: 'Tones?', uses: 1 },
        },
      },
    });
    expect(report.droppedKeys).toEqual(['lingua_srs_sync_state', 'lingua_srs_vocab_merge_history']);
    expect(report.unknownKeys).toEqual(['lingua_srs_some_future_setting']);
    expect(data.lessonTexts).toEqual([{ lessonId: 'lesson-ko', text: '# Food\n\n밥' }]);
    expect(report.skipped['lesson texts of no lesson']).toBe(1);
  });

  it('reads the old app’s 0, “no limit”, as null', () => {
    const input = readLegacyBackup(legacyBackupJson());
    input.preferences.lingua_srs_max_new_cards_24h = 0;
    const { data } = convertLegacy(input, NOW);
    expect(data.languageSettings.ko).toMatchObject({
      maxNewCardsPer24h: null,
      maxReviewsPer24h: 100,
    });
  });

  it('survives missing and malformed values', () => {
    const { data } = convertLegacy(
      { preferences: { lingua_srs_lessons: 'not json' }, lessonTexts: {} },
      NOW,
    );
    expect(data.lessons).toEqual([]);
    // No lessons, so no language to give the old limits to.
    expect(data.languageSettings).toEqual({});
  });
});

describe('replaceAppData', () => {
  it('writes the converted data, and the counts come out of SQL', async () => {
    const db = await migratedDatabase();
    const { data } = convert();
    await replaceAppData(db, data);

    const counts = await languageCounts(db, NOW);
    // ko: c-bap-1 due (27th), c-hakgyo-1 is learning and due at 10:00. zh: c-xs-2 and c-ren-1 new.
    expect(counts.get('ko')).toEqual({ due: 2, new: 0 });
    expect(counts.get('zh')).toEqual({ due: 0, new: 2 });

    const messages = await db.getFirstAsync<{ n: number }>(
      'SELECT count(*) AS n FROM discussion_messages',
      [],
    );
    expect(messages?.n).toBe(5);
  });

  it('replaces what was there, and keeps it if writing fails', async () => {
    const db = await migratedDatabase();
    const { data } = convert();
    await replaceAppData(db, data);
    await replaceAppData(db, data);
    const lessons = await db.getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM lessons', []);
    expect(lessons?.n).toBe(3);

    const broken = { ...data, cards: [...data.cards, { ...data.cards[0] }] }; // duplicate id
    await expect(replaceAppData(db, broken)).rejects.toThrow();
    const after = await db.getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM cards', []);
    expect(after?.n).toBe(8);
  });
});
