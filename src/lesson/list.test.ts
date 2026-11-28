import { buildLessonList, type LessonSummary } from './list';

const lesson = (id: string, unitTitle: string, position: number): LessonSummary => ({
  id,
  title: id,
  unitTitle,
  language: 'xx',
  position,
  words: 0,
  due: 0,
  new: 0,
});

const shape = (items: ReturnType<typeof buildLessonList>) =>
  items.map((item) =>
    item.kind === 'folder'
      ? `${item.title}: ${item.lessons.map((l) => l.id).join(' ')}`
      : item.lesson.id,
  );

describe('buildLessonList', () => {
  const lessons = [
    lesson('t1', 'Theme', 0),
    lesson('u1', 'Unit 1', 1),
    lesson('u2', 'Unit 1', 2),
    lesson('loose', '', 3),
  ];

  it('groups lessons by unit title, keeping their order without saved positions', () => {
    expect(shape(buildLessonList(lessons, {}))).toEqual(['Theme: t1', 'Unit 1: u1 u2', 'loose']);
  });

  it('follows saved positions for folders, loose lessons and lessons in a folder', () => {
    const order = {
      'folder:unit 1': 0,
      'lesson:loose': 1,
      'folder:theme': 2,
      'lesson:u2': 0,
      'lesson:u1': 1,
    };
    expect(shape(buildLessonList(lessons, order))).toEqual(['Unit 1: u2 u1', 'loose', 'Theme: t1']);
  });

  it('puts items without a saved position last', () => {
    expect(shape(buildLessonList(lessons, { 'lesson:loose': 0 }))).toEqual([
      'loose',
      'Theme: t1',
      'Unit 1: u1 u2',
    ]);
  });
});
