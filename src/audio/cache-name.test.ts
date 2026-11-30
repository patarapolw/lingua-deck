import { audioCacheName } from './cache-name';

describe('audioCacheName', () => {
  it('keeps the extension, and names each address apart', () => {
    const a = audioCacheName('https://a.test/sounds/rice.MP3?v=2#t');
    expect(a).toMatch(/^[0-9a-f]{14}\.mp3$/);
    expect(audioCacheName('https://a.test/sounds/rice.MP3?v=2#t')).toBe(a);
    expect(audioCacheName('https://a.test/sounds/rice.MP3?v=3#t')).not.toBe(a);
  });

  it('names a file with no extension', () => {
    expect(audioCacheName('https://a.test/play?id=1')).toMatch(/^[0-9a-f]{14}\.audio$/);
  });
});
