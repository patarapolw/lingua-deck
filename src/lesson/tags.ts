/*
 * The lesson tags, decided in #9: Markdown stays Markdown, and each extra feature is a capitalised
 * tag, like a React component.
 *
 * - `<AudioButton src="https://…/a.mp3" />`: a button that plays an audio file.
 * - `<TTS>…</TTS>`: the text, with a button that speaks it in the lesson's language.
 * - `<YouTube id="…" />`, or `list="…"` for a playlist: a video player.
 * - `<Spoiler>…</Spoiler>`: hidden until tapped.
 *
 * This module finds them in lesson text; src/components/lesson-tags.tsx draws them.
 */

import { MarkedTokenizer, type Tokens } from 'react-native-marked';

export const LESSON_TAG_NAMES = ['AudioButton', 'TTS', 'YouTube', 'Spoiler'] as const;
export type LessonTagName = (typeof LESSON_TAG_NAMES)[number];

/** One lesson tag, as written in the text. */
export type LessonTag = {
  name: LessonTagName;
  /** The tag's attributes; one written without a value, such as `open`, is ''. */
  attributes: Record<string, string>;
  /** The Markdown between the opening and the closing tag; '' for a self-closing tag. */
  inner: string;
};

/** A lesson tag at the start of some text, and the text it takes up. */
export type LessonTagMatch = { raw: string; tag: LessonTag };

/*
 * An opening tag, and each of its attributes. A value is quoted, or unquoted as HTML allows, such
 * as the old app's `<YouTube id=6swm1JYafsE />`. An unquoted one runs to a space, `>` or `/>`, so
 * an address keeps its slashes. ATTRIBUTE reads only the attributes OPENING found, without `/>`.
 */
const OPENING =
  /^<([A-Z][A-Za-z]*)((?:\s+[A-Za-z][\w-]*(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+?(?=\s|\/?>)))?)*)\s*(\/?)>/;
const ATTRIBUTE = /([A-Za-z][\w-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

const isTagName = (name: string): name is LessonTagName =>
  (LESSON_TAG_NAMES as readonly string[]).includes(name);

function parseAttributes(text: string): Record<string, string> {
  const attributes: Record<string, string> = {};
  for (const match of text.matchAll(ATTRIBUTE)) {
    attributes[match[1]] = match[2] ?? match[3] ?? match[4] ?? '';
  }
  return attributes;
}

/**
 * The lesson tag that `src` starts with, or null when it starts with none. A tag with content runs
 * to its own closing tag, counting the same tag inside it; one that is never closed is not a tag.
 * Tag names are case-sensitive, so `<spoiler>` is HTML, not a lesson tag.
 */
export function matchLessonTag(src: string): LessonTagMatch | null {
  const opening = OPENING.exec(src);
  if (!opening || !isTagName(opening[1])) return null;
  const [openingTag, name, attributeText, selfClosing] = opening;
  const tag = { name, attributes: parseAttributes(attributeText) };
  if (selfClosing) return { raw: openingTag, tag: { ...tag, inner: '' } };

  const nested = new RegExp(`<${name}(?:\\s[^>]*)?>|</${name}\\s*>`, 'g');
  nested.lastIndex = openingTag.length;
  let depth = 1;
  for (let match = nested.exec(src); match; match = nested.exec(src)) {
    if (match[0].startsWith('</')) depth--;
    else if (!match[0].endsWith('/>')) depth++;
    if (depth === 0) {
      return {
        raw: src.slice(0, match.index + match[0].length),
        tag: { ...tag, inner: src.slice(openingTag.length, match.index) },
      };
    }
  }
  return null;
}

/**
 * The lesson tag that `src` starts with when it stands as a block of its own: a self-closing tag
 * alone on its line, or a tag whose opening tag ends its line, such as
 * `<Spoiler>\n\nA paragraph.\n\n</Spoiler>`. Anything else, such as `<Spoiler>rice</Spoiler>` in a
 * sentence, is inline. The match takes in the rest of the closing tag's line.
 */
export function matchBlockLessonTag(src: string): LessonTagMatch | null {
  const match = matchLessonTag(src);
  if (!match) return null;
  const rest = /^[ \t]*(?:\n|$)/.exec(src.slice(match.raw.length));
  if (!rest) return null;
  if (match.tag.inner && !/^[ \t]*\n/.test(match.tag.inner)) return null;
  return { raw: match.raw + rest[0], tag: match.tag };
}

/** A tag's Markdown as plain text, for speaking it or for screen readers: no marks, no tags. */
export function plainText(markdown: string): string {
  return markdown
    .replace(/<[^>]*>/g, '')
    .replace(/[*_`~]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** An `<AudioButton>`'s audio address, or null when its `src` is not a web address. */
export function audioUrl(tag: LessonTag): string | null {
  const src = tag.attributes.src?.trim() ?? '';
  return /^https?:\/\/\S+$/i.test(src) ? src : null;
}

/** What a `<YouTube>` tag shows. */
export type YouTubeVideo = {
  /** The player's address, for a WebView or an `<iframe>`. */
  embedUrl: string;
  /** The video's page on YouTube, to open outside the app. */
  watchUrl: string;
  /** The video's thumbnail; null for a playlist, which has none at a known address. */
  thumbnailUrl: string | null;
};

const YOUTUBE_ID = /^[\w-]+$/;

/** A `<YouTube>` tag's video or playlist, or null when it names neither. */
export function youTubeVideo(tag: LessonTag): YouTubeVideo | null {
  const id = tag.attributes.id?.trim() ?? '';
  const list = tag.attributes.list?.trim() ?? '';
  if (YOUTUBE_ID.test(id)) {
    const query = YOUTUBE_ID.test(list) ? `?list=${list}` : '';
    return {
      embedUrl: `https://www.youtube-nocookie.com/embed/${id}${query}`,
      watchUrl: `https://www.youtube.com/watch?v=${id}${query && `&list=${list}`}`,
      thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    };
  }
  if (YOUTUBE_ID.test(list)) {
    return {
      embedUrl: `https://www.youtube-nocookie.com/embed/videoseries?list=${list}`,
      watchUrl: `https://www.youtube.com/playlist?list=${list}`,
      thumbnailUrl: null,
    };
  }
  return null;
}

/** The link address a lesson tag is carried in through react-native-marked: see `LessonTagTokenizer`. */
const TAG_HREF = 'lessontag:';

/**
 * A Markdown tokenizer that knows the lesson tags. react-native-marked renders only the tokens it
 * knows, and shows other HTML as text, so a tag is passed through as one of those:
 *
 * - in a sentence, as a link whose address is `lessontag:<n>`, with what is inside the tag lexed as
 *   Markdown, so `<Spoiler>a **student**</Spoiler>` keeps its bold;
 * - on lines of its own (see `matchBlockLessonTag`), as an HTML block.
 *
 * `tagOf` then gives the renderer the tag behind each of these.
 */
export class LessonTagTokenizer extends MarkedTokenizer {
  private links: LessonTag[] = [];
  private blocks = new Map<string, LessonTag>();

  /** The tag behind a link address or an HTML block's text, or null when it is not a tag's. */
  tagOf(hrefOrHtml: string): LessonTag | null {
    if (hrefOrHtml.startsWith(TAG_HREF)) {
      return this.links[Number(hrefOrHtml.slice(TAG_HREF.length))] ?? null;
    }
    // marked adds the blank lines after a block to its text, so these are compared without them.
    return this.blocks.get(hrefOrHtml.trimEnd()) ?? null;
  }

  override html(src: string): Tokens.HTML | undefined {
    const match = matchBlockLessonTag(src);
    if (!match) return super.html(src);
    this.blocks.set(match.raw.trimEnd(), match.tag);
    return { type: 'html', raw: match.raw, text: match.raw, block: true, pre: false };
  }

  override tag(src: string): Tokens.Tag | undefined {
    const match = matchLessonTag(src);
    if (!match) return super.tag(src);
    this.links.push(match.tag);
    const { inner } = match.tag;
    const link: Tokens.Link = {
      type: 'link',
      raw: match.raw,
      href: `${TAG_HREF}${this.links.length - 1}`,
      title: null,
      // react-native-marked skips a link without text, and renders a link whose only child is text
      // with this text instead.
      text: inner.trim() ? inner : match.tag.name,
      tokens: inner.trim() ? this.lexer.inlineTokens(inner) : [],
    };
    // marked's types say `tag` gives a tag, but its lexer takes whatever token it gives.
    return link as unknown as Tokens.Tag;
  }
}
