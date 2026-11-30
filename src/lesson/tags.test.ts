import {
  audioUrl,
  matchBlockLessonTag,
  matchLessonTag,
  plainText,
  youTubeVideo,
  type LessonTag,
} from './tags';

const tag = (name: LessonTag['name'], attributes: Record<string, string> = {}): LessonTag => ({
  name,
  attributes,
  inner: '',
});

describe('matchLessonTag', () => {
  it('matches a self-closing tag and its attributes', () => {
    expect(matchLessonTag('<AudioButton src="https://a.test/a.mp3" /> = rice')).toEqual({
      raw: '<AudioButton src="https://a.test/a.mp3" />',
      tag: { name: 'AudioButton', attributes: { src: 'https://a.test/a.mp3' }, inner: '' },
    });
    expect(matchLessonTag("<YouTube list='PL1' autoplay/>")?.tag.attributes).toEqual({
      list: 'PL1',
      autoplay: '',
    });
  });

  it('reads attribute values written without quotes, as HTML allows', () => {
    // As the old app's lessons write their videos.
    expect(matchLessonTag('<YouTube id=6swm1JYafsE />')).toEqual({
      raw: '<YouTube id=6swm1JYafsE />',
      tag: { name: 'YouTube', attributes: { id: '6swm1JYafsE' }, inner: '' },
    });
    expect(matchLessonTag('<YouTube id=a_b-c/>')?.tag.attributes).toEqual({ id: 'a_b-c' });
    expect(matchLessonTag('<AudioButton src=https://a.test/a.mp3 />')?.tag.attributes).toEqual({
      src: 'https://a.test/a.mp3',
    });
  });

  it('matches a tag up to its own closing tag, keeping the Markdown inside', () => {
    expect(matchLessonTag('<Spoiler>a **student**</Spoiler>, <Spoiler>b</Spoiler>')).toEqual({
      raw: '<Spoiler>a **student**</Spoiler>',
      tag: { name: 'Spoiler', attributes: {}, inner: 'a **student**' },
    });
    expect(matchLessonTag('<Spoiler>a <Spoiler>b</Spoiler> c</Spoiler> d')?.raw).toBe(
      '<Spoiler>a <Spoiler>b</Spoiler> c</Spoiler>',
    );
  });

  it('matches only the lesson tags, by their exact name, and only when closed', () => {
    expect(matchLessonTag('<spoiler>a</spoiler>')).toBeNull();
    expect(matchLessonTag('<Button label="x" />')).toBeNull();
    expect(matchLessonTag('<span class="spoiler">a</span>')).toBeNull();
    expect(matchLessonTag('<Spoiler>never closed')).toBeNull();
    expect(matchLessonTag('rice <Spoiler>a</Spoiler>')).toBeNull();
  });
});

describe('matchBlockLessonTag', () => {
  it('matches a self-closing tag alone on its line', () => {
    expect(matchBlockLessonTag('<YouTube id="abc" />  \nnext')?.raw).toBe(
      '<YouTube id="abc" />  \n',
    );
    expect(matchBlockLessonTag('<YouTube id="abc" /> and text')).toBeNull();
  });

  it('matches a tag whose opening tag ends its line', () => {
    const text = '<Spoiler>\n\nA paragraph.\n\n</Spoiler>\n\nAfter.';
    expect(matchBlockLessonTag(text)).toEqual({
      raw: '<Spoiler>\n\nA paragraph.\n\n</Spoiler>\n',
      tag: { name: 'Spoiler', attributes: {}, inner: '\n\nA paragraph.\n\n' },
    });
  });

  it('leaves a tag with text on its opening line to the sentence', () => {
    expect(matchBlockLessonTag('<Spoiler>rice</Spoiler>')).toBeNull();
    expect(matchBlockLessonTag('<Spoiler>rice\nmore</Spoiler>')).toBeNull();
  });
});

describe('plainText', () => {
  it('drops Markdown marks, tags and extra spaces', () => {
    expect(plainText(' 밥 **먹었어요**?\n<AudioButton src="x" /> `a` ')).toBe('밥 먹었어요? a');
  });
});

describe('audioUrl', () => {
  it('takes only a web address', () => {
    expect(audioUrl(tag('AudioButton', { src: ' https://a.test/a.mp3 ' }))).toBe(
      'https://a.test/a.mp3',
    );
    expect(audioUrl(tag('AudioButton', { src: 'a.mp3' }))).toBeNull();
    expect(audioUrl(tag('AudioButton', { src: 'javascript:alert(1)' }))).toBeNull();
    expect(audioUrl(tag('AudioButton'))).toBeNull();
  });
});

describe('youTubeVideo', () => {
  it('plays a video, with its thumbnail', () => {
    expect(youTubeVideo(tag('YouTube', { id: 'dQw4w9WgXcQ' }))).toEqual({
      embedUrl: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
      watchUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      thumbnailUrl: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
    });
  });

  it('plays a playlist, from a video in it when one is given', () => {
    expect(youTubeVideo(tag('YouTube', { list: 'PLx-1' }))).toEqual({
      embedUrl: 'https://www.youtube-nocookie.com/embed/videoseries?list=PLx-1',
      watchUrl: 'https://www.youtube.com/playlist?list=PLx-1',
      thumbnailUrl: null,
    });
    expect(youTubeVideo(tag('YouTube', { id: 'abc', list: 'PLx' }))).toMatchObject({
      embedUrl: 'https://www.youtube-nocookie.com/embed/abc?list=PLx',
      watchUrl: 'https://www.youtube.com/watch?v=abc&list=PLx',
    });
  });

  it('names nothing when the id is missing or not an id', () => {
    expect(youTubeVideo(tag('YouTube'))).toBeNull();
    expect(youTubeVideo(tag('YouTube', { id: '"><script>' }))).toBeNull();
  });
});
