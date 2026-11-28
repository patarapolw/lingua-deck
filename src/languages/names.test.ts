import { Strings } from '@/constants/strings';

import { languageName } from './names';

describe('languageName', () => {
  it('names languages from the generated table, without Intl', () => {
    // Hermes has no Intl.DisplayNames: using it at all would fail there.
    const spy = jest.spyOn(Intl, 'DisplayNames').mockImplementation(() => {
      throw new Error('Intl.DisplayNames is not available on Hermes');
    });
    try {
      expect(languageName('ko')).toBe('Korean');
      expect(languageName('zh')).toBe('Chinese');
      expect(languageName('yue')).toBe('Cantonese');
      expect(spy).not.toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
  });

  it('shows an unnamed code in capitals, and und as unknown', () => {
    expect(languageName('qqq')).toBe('QQQ');
    expect(languageName('und')).toBe(Strings.languages.unknown);
  });
});
