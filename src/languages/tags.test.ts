import { languageOf, UNDETERMINED } from './tags';

describe('languageOf', () => {
  it.each([
    ['ko', 'ko'],
    ['zh', 'zh'],
    ['zh-CN', 'zh'],
    ['zh-cn', 'zh'],
    ['zh_TW', 'zh'],
    ['zh-Hant-TW', 'zh'],
    ['EN', 'en'],
    [' yue ', 'yue'],
  ])('%s is %s', (tag, language) => {
    expect(languageOf(tag)).toBe(language);
  });

  it.each([[''], [null], [undefined], ['x'], ['english'], ['123'], ['und']])(
    '%s is undetermined',
    (tag) => {
      expect(languageOf(tag)).toBe(UNDETERMINED);
    },
  );
});
