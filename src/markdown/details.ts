/*
 * `<details>` blocks in Markdown. The AI's system prompt asks for one at the end of an answer, with
 * the answer's new example sentences in YAML, collapsed. Markdown renderers show HTML as text, so
 * the blocks are cut out first and rendered as summaries that show and hide what is inside.
 * Ported from lingua_srs's MarkdownDetailsPart.
 */

/** A piece of Markdown: plain Markdown, or one `<details>` block. */
export type MarkdownPart =
  | { kind: 'markdown'; text: string }
  | {
      kind: 'details';
      /** What is inside the block, without its `<summary>`. */
      text: string;
      /** The `<summary>`'s Markdown, or null when the block has none. */
      summary: string | null;
      /** Whether the block has the `open` attribute, and so starts shown. */
      open: boolean;
    };

// Code first, so that tags in it are skipped: a fenced block, then an inline code span, then the
// tags.
const TOKEN =
  /(^```[\s\S]*?^```[ \t]*$|^~~~[\s\S]*?^~~~[ \t]*$)|(`+)[^\n]*?\2|<details\b([^>]*)>|<\/details\s*>/gim;
const SUMMARY = /^\s*<summary\b[^>]*>([\s\S]*?)<\/summary\s*>/i;
const OPEN_ATTRIBUTE = /(^|\s)open(\s|=|$)/i;

/**
 * Cuts `input` at its outermost `<details>` blocks, or returns null when it has none. A block inside
 * another stays in the outer block's text, to be split again when that is rendered. A block that is
 * never closed runs to the end. Tags in code are text.
 */
export function splitDetails(input: string): MarkdownPart[] | null {
  if (!input.toLowerCase().includes('<details')) return null;

  const parts: MarkdownPart[] = [];
  let depth = 0;
  let plainStart = 0;
  let innerStart = 0;
  let attributes = '';

  const addPlain = (text: string) => {
    const plain = text.trim();
    if (plain) parts.push({ kind: 'markdown', text: plain });
  };
  const addDetails = (innerEnd: number) => {
    let inner = input.slice(innerStart, innerEnd);
    let summary: string | null = null;
    const match = SUMMARY.exec(inner);
    if (match) {
      summary = match[1].trim() || null;
      inner = inner.slice(match[0].length);
    }
    parts.push({
      kind: 'details',
      text: inner.trim(),
      summary,
      open: OPEN_ATTRIBUTE.test(attributes),
    });
  };

  for (const match of input.matchAll(TOKEN)) {
    const tag = match[0].toLowerCase();
    if (tag.startsWith('<details')) {
      if (depth === 0) {
        addPlain(input.slice(plainStart, match.index));
        innerStart = match.index + match[0].length;
        attributes = match[3] ?? '';
      }
      depth++;
    } else if (tag.startsWith('</details') && depth > 0) {
      depth--;
      if (depth === 0) {
        addDetails(match.index);
        plainStart = match.index + match[0].length;
      }
    }
  }
  if (depth > 0) addDetails(input.length);
  else addPlain(input.slice(plainStart));
  return parts.some((part) => part.kind === 'details') ? parts : null;
}
