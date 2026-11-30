import { NodeHtmlMarkdown, type TranslatorConfigObject } from 'node-html-markdown';

/*
 * Pasting into a lesson: HTML copied from a web page becomes basic Markdown, once, and the
 * Markdown is what the lesson keeps (issue #9). Only plain Markdown comes out: headings,
 * paragraphs, emphasis, links, lists, tables, images. Turning parts of the page into lesson tags
 * (an audio link into <AudioButton>, a video into <YouTube />) is the user's choice, made later in
 * the Markdown (issue #23), never here.
 */

/** Parts of a page around its text, which a "Select all" copy brings along. */
const PAGE_PARTS = [
  'header',
  // An HTML tag name, not Navajo.
  // eslint-disable-next-line local/no-language-literals
  'nav',
  'aside',
  'footer',
  'form',
  'button',
  'script',
  'style',
  'noscript',
];

const BOLD = /font-weight\s*:\s*(bold|bolder|[6-9]00)\b/i;
const ITALIC = /font-style\s*:\s*italic\b/i;

const translators: TranslatorConfigObject = {
  // A browser copies bold and italic text as styled spans rather than <b> and <i>.
  span: ({ node }) => {
    const style = node.getAttribute('style') ?? '';
    const mark = (BOLD.test(style) ? '**' : '') + (ITALIC.test(style) ? '*' : '');
    return mark ? { prefix: mark, postfix: mark, spaceIfRepeatingChar: true } : {};
  },
  // An embedded frame (a video, a map) keeps its address as a link, so nothing is lost silently.
  iframe: ({ node }) => {
    // An HTML attribute name, not Sardinian.
    // eslint-disable-next-line local/no-language-literals
    const src = node.getAttribute('src');
    const title = node.getAttribute('title');
    return src
      ? {
          content: `[${title || src}](${src})`,
          recurse: false,
          surroundingNewlines: true,
        }
      : { ignore: true };
  },
};

const converter = new NodeHtmlMarkdown(
  {
    bulletMarker: '-',
    // `_` does not emphasize inside a word, and Korean particles follow words directly (`*배*를`).
    emDelimiter: '*',
    strongDelimiter: '**',
    maxConsecutiveNewlines: 2,
    ignore: PAGE_PARTS,
    // The library escapes the start of every piece of text as if it started a line, so a word list
    // read `[학교](…) \= school`. Escape `=` and `-` only in a run of them with nothing else, which
    // would turn the line above into a heading (a lone ` = ` is the text between a word and its
    // meaning); the other marks as the library does.
    lineStartEscape: [/^(\s*?)((?:\+\s)|>|(?:#{1,6}\s))|(?:(\d+)(\.\s))/gm, '$1$3\\$2$4'],
    textReplace: [[/^(\s*)((?:={2,}|-{2,})\s*)$/gm, '$1\\$2']],
  },
  translators,
);

/** `html` as basic Markdown; see the top of this file for what is kept. */
export function htmlToMarkdown(html: string): string {
  // Windows and some browsers mark the copied part of the page.
  const fragment = /<!--\s*StartFragment\s*-->([\s\S]*?)<!--\s*EndFragment\s*-->/i.exec(html);
  return converter.translate(fragment ? fragment[1] : html).trim();
}

/**
 * What to insert for a paste, from the clipboard's HTML and plain text: the HTML as Markdown when
 * there is HTML, otherwise the plain text as it is. A clipboard without HTML gives its plain text
 * for both, and that text (Markdown with lesson tags, say) must not be read as HTML.
 */
export function pastedText(html: string, plain: string): string {
  if (html === plain || !/<[a-z][^>]*>/i.test(html)) return plain;
  return htmlToMarkdown(html);
}

/** Text put in by one change to a field: where it starts, and what it is. */
export type Insertion = { start: number; text: string };

/**
 * What one change from `before` to `after` put in, or null when it only removed text. The two
 * texts are compared from both ends, so a paste over a selection is the pasted text.
 */
export function insertion(before: string, after: string): Insertion | null {
  let start = 0;
  const shorter = Math.min(before.length, after.length);
  while (start < shorter && before[start] === after[start]) start++;
  let end = 0;
  while (
    end < shorter - start &&
    before[before.length - 1 - end] === after[after.length - 1 - end]
  ) {
    end++;
  }
  const text = after.slice(start, after.length - end);
  return text ? { start, text } : null;
}

/**
 * Whether a change may be a paste from the system's own menu (a long press, then Paste), worth
 * reading the clipboard for: a block of text, or text over several lines. Typing and the
 * keyboard's suggestions put in less, and Android shows a notice each time the clipboard is read.
 */
export const mayBePaste = (inserted: Insertion) =>
  inserted.text.length >= 20 || inserted.text.includes('\n');

const sameText = (a: string, b: string) =>
  a.replace(/\s+/g, ' ').trim() === b.replace(/\s+/g, ' ').trim();

/**
 * The Markdown to put in place of `inserted`, when it is the clipboard's plain text and the
 * clipboard has HTML too: the system pasted the page as plain text. Null when it is something else.
 */
export function markdownForPaste(inserted: Insertion, html: string, plain: string): string | null {
  if (!sameText(inserted.text, plain)) return null;
  const markdown = pastedText(html, plain);
  return markdown === plain ? null : markdown;
}
