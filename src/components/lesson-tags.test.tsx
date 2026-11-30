import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking, StyleSheet } from 'react-native';

import { playAudio, speak } from '@/audio/play';
import { LessonLanguageContext } from '@/components/lesson-tags';
import { MarkdownView } from '@/components/markdown-view';
import { Strings } from '@/constants/strings';
import { Colors, LinkColor } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

jest.mock('@/audio/play', () => ({ playAudio: jest.fn(), speak: jest.fn() }));
jest.mock('@/hooks/use-color-scheme', () => ({ useColorScheme: jest.fn(() => 'light') }));
// The player is a WebView, which has no test renderer.
jest.mock('@/components/youtube-frame', () => {
  const { Text: MockText } = jest.requireActual('react-native');
  return { YouTubeFrame: ({ embedUrl }: { embedUrl: string }) => <MockText>{embedUrl}</MockText> };
});

afterEach(() => {
  jest.clearAllMocks();
  jest.mocked(useColorScheme).mockReturnValue('light');
});

/** A text style a piece of text is drawn with: its own, or the nearest one it inherits. */
type Element = ReturnType<typeof screen.getByText>;
function drawn(node: Element, key: 'color' | 'fontSize' | 'textShadowRadius'): unknown {
  for (let at: Element | null = node; at; at = at.parent) {
    const value = StyleSheet.flatten(at.props.style)?.[key];
    if (value != null) return value;
  }
  return undefined;
}

/**
 * Whether a piece of text is drawn blurred, as in a hidden spoiler: in a color at 1/255 opacity
 * (`#rrggbb01`, not `transparent`, which Android ignores on nested text), with a shadow.
 */
const blurred = (node: Element) =>
  /^#[0-9a-f]{6}01$/i.test(String(drawn(node, 'color'))) && drawn(node, 'textShadowRadius') != null;

const renderLesson = (text: string, language = 'ko') =>
  render(
    <LessonLanguageContext value={language}>
      <MarkdownView text={text} />
    </LessonLanguageContext>,
  );

const T = Strings.lessonTags;

describe('lesson tags', () => {
  it('blurs a spoiler in a sentence until tapped, keeping its text and Markdown, and blurs it again', async () => {
    await renderLesson('- 학생 = <Spoiler>a **student**</Spoiler>');

    // The text is there, in its place, only blurred: shown, it takes the same room.
    const bold = screen.getByText('student');
    expect(blurred(bold)).toBe(true);
    expect(blurred(screen.getByText(/학생/))).toBe(false);
    expect(screen.queryByText(/Spoiler/)).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: T.spoilerHiddenLabel }));
    expect(blurred(screen.getByText('student'))).toBe(false);
    // Drawn as text, not as a link.
    expect(drawn(screen.getByText('student'), 'color')).not.toBe(LinkColor);

    await fireEvent.press(screen.getByText('student'));
    expect(blurred(screen.getByText('student'))).toBe(true);
  });

  it('opens each spoiler on its own', async () => {
    await renderLesson('<Spoiler>a</Spoiler>, <Spoiler>b</Spoiler>');

    const [first] = screen.getAllByRole('button', { name: T.spoilerHiddenLabel });
    await fireEvent.press(first);
    expect(blurred(screen.getByText('a'))).toBe(false);
    expect(blurred(screen.getByText('b'))).toBe(true);
  });

  it('blurs a spoiler of whole paragraphs, headings and code included', async () => {
    await renderLesson(
      'Before.\n\n<Spoiler>\n\n# Answer\n\nIt is **rice** (`밥`).\n\n</Spoiler>\n\nAfter.',
    );

    expect(blurred(screen.getByText('After.'))).toBe(false);
    for (const text of ['Answer', 'rice', '밥']) expect(blurred(screen.getByText(text))).toBe(true);
    await fireEvent.press(screen.getByRole('button', { name: T.spoilerHiddenLabel }));
    for (const text of ['Answer', 'rice', '밥'])
      expect(blurred(screen.getByText(text))).toBe(false);
  });

  it("speaks a TTS tag's text in the lesson's language", async () => {
    await renderLesson('Say <TTS>밥 **먹었어요**?</TTS> now.');

    expect(screen.getByText('먹었어요')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: T.speak('밥 먹었어요?') }));
    expect(speak).toHaveBeenCalledWith('밥 먹었어요?', 'ko');
  });

  it('shows a TTS tag as text only when the language is unknown', async () => {
    await renderLesson('<TTS>밥</TTS>', 'und');

    expect(screen.getByText('밥')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('plays an audio button, and shows one without a web address as not available', async () => {
    await renderLesson(
      '- 학생 <AudioButton src="https://a.test/a.mp3" />\n- 밥 <AudioButton src="a.mp3" />',
    );

    await fireEvent.press(screen.getByRole('button', { name: T.playAudio }));
    expect(playAudio).toHaveBeenCalledWith('https://a.test/a.mp3');
    expect(screen.getByLabelText(T.audioUnavailable)).toBeTruthy();
  });

  it('starts a YouTube player from its thumbnail', async () => {
    await renderLesson('Watch:\n\n<YouTube id="dQw4w9WgXcQ" />\n\nThen answer.');

    expect(screen.getByText('Then answer.')).toBeTruthy();
    expect(screen.queryByText(/youtube-nocookie/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: T.youTube }));
    expect(screen.getByText('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ')).toBeTruthy();
  });

  it('links a YouTube tag written in a sentence to the video on YouTube', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderLesson('See <YouTube list="PL1" /> first.');

    await fireEvent.press(screen.getByRole('link', { name: T.openYouTube }));
    expect(open).toHaveBeenCalledWith('https://www.youtube.com/playlist?list=PL1');
  });

  it('keeps links in the link color, and tags in code as text', async () => {
    await renderLesson('[Docs](https://a.test) and `<Spoiler>x</Spoiler>`');

    const link = screen.getByRole('link');
    expect(link.props.style).toMatchObject({ color: LinkColor });
    expect(screen.getByText('<Spoiler>x</Spoiler>')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it("draws what is inside a tag like the text around it, in the dark theme's color", async () => {
    jest.mocked(useColorScheme).mockReturnValue('dark');
    await renderLesson(
      // A paragraph: in a list item, the item's style gives a color and a size.
      'Say <TTS>안녕</TTS> = <Spoiler>a **student**</Spoiler>, <Spoiler>rice</Spoiler> [Docs](https://a.test)',
    );
    for (const button of screen.getAllByRole('button', { name: T.spoilerHiddenLabel })) {
      await fireEvent.press(button);
    }

    const size = drawn(screen.getByText('Say'), 'fontSize');
    for (const text of [/^안녕/, 'student', 'rice']) {
      expect(drawn(screen.getByText(text), 'color')).toBe(Colors.dark.text);
      expect(drawn(screen.getByText(text), 'fontSize')).toBe(size);
    }
    expect(drawn(screen.getByText('Docs'), 'color')).toBe(LinkColor);
  });

  it('leaves other HTML and unknown capitalised tags as text', async () => {
    await renderLesson('<Button label="x" /> and <spoiler>y</spoiler>');

    expect(screen.getByText(/<Button label="x" \/>/)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
