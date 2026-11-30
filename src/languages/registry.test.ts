import { speechLanguage } from './registry';

describe('speechLanguage', () => {
  it("speaks in the lesson's language, and never in und", () => {
    expect(speechLanguage('ko')).toBe('ko');
    expect(speechLanguage('zh-TW')).toBe('zh');
    expect(speechLanguage('und')).toBeNull();
    expect(speechLanguage('und-Hani')).toBeNull();
    expect(speechLanguage('')).toBeNull();
  });
});
