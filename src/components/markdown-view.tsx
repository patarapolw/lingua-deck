import { Fragment, isValidElement, useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type TextProps, type TextStyle } from 'react-native';
import { Renderer, useMarkdown, type useMarkdownHookOptions } from 'react-native-marked';

import { BlockLessonTag, InlineLessonTag, SpoilerText } from '@/components/lesson-tags';
import { ThemedText } from '@/components/themed-text';
import { Strings } from '@/constants/strings';
import { Colors, Fonts, LinkColor, Spacing } from '@/constants/theme';
import { useSchemeName } from '@/hooks/use-theme';
import { LessonTagTokenizer } from '@/lesson/tags';
import { splitDetails, type MarkdownPart } from '@/markdown/details';

/**
 * Markdown in the app's colors, on a transparent background so whatever is behind it shows. Its
 * `<details>` blocks show as summaries that show and hide what is inside (see `splitDetails`), and
 * its lesson tags, such as `<Spoiler>`, as what they stand for (see src/lesson/tags.ts); other HTML
 * shows as text.
 */
export function MarkdownView({ text }: { text: string }) {
  const parts = useMemo(() => splitDetails(text), [text]);
  if (!parts) return <MarkdownBlock text={text} />;
  return (
    <View style={styles.parts}>
      {parts.map((part, index) =>
        part.kind === 'details' ? (
          <MarkdownDetails key={index} part={part} />
        ) : (
          <MarkdownBlock key={index} text={part.text} />
        ),
      )}
    </View>
  );
}

/**
 * react-native-marked's renderer, drawing the lesson tags that `tokenizer` found. A tag in a sentence
 * comes as a link (see `LessonTagTokenizer`), so links take no color of their own in the options
 * below, and a real link gets it here: the text in a spoiler is not drawn as a link.
 *
 * What is in a link, so in a tag, then has no color of its own and takes its parent's. A paragraph's
 * text gets no color from react-native-marked, so `text` gives it the theme's: otherwise a spoiler or
 * `<TTS>` would be drawn in Android's default black, unreadable in the dark theme.
 */
class LessonTagRenderer extends Renderer {
  constructor(
    private tokenizer: LessonTagTokenizer,
    selectable: boolean,
    private textColor: string,
  ) {
    super({ selectable });
  }

  override text(text: string | ReactNode[], styles?: TextStyle): ReactNode {
    // Before `styles`, so a color they give (or unset, in a link) is kept.
    return spoilable(super.text(text, { color: this.textColor, ...styles }));
  }

  // These may hold their text themselves, rather than in a text node (react-native-marked leaves
  // one out when nothing in it is styled), so they are spoilable too.
  override codespan(text: string, styles?: TextStyle): ReactNode {
    return spoilable(super.codespan(text, styles));
  }

  override heading(text: string | ReactNode[], styles?: TextStyle): ReactNode {
    return spoilable(super.heading(text, styles));
  }

  override strong(text: string | ReactNode[], styles?: TextStyle): ReactNode {
    return spoilable(super.strong(text, styles));
  }

  override em(text: string | ReactNode[], styles?: TextStyle): ReactNode {
    return spoilable(super.em(text, styles));
  }

  override del(text: string | ReactNode[], styles?: TextStyle): ReactNode {
    return spoilable(super.del(text, styles));
  }

  override link(
    children: string | ReactNode[],
    href: string,
    styles?: TextStyle,
    title?: string,
  ): ReactNode {
    const tag = this.tokenizer.tagOf(href);
    if (!tag) return super.link(children, href, { ...styles, ...linkStyle }, title);
    // `styles` has the size of the text the tag is in, and no color: a tag whose content is plain
    // text, such as `<Spoiler>rice</Spoiler>`, gets it only from here.
    return (
      <Text key={this.getKey()} style={styles}>
        <InlineLessonTag tag={tag}>{children}</InlineLessonTag>
      </Text>
    );
  }

  override html(text: string | ReactNode[], styles?: TextStyle): ReactNode {
    const tag = typeof text === 'string' ? this.tokenizer.tagOf(text) : null;
    if (!tag) return super.html(text, styles);
    return (
      <BlockLessonTag key={this.getKey()} tag={tag}>
        {tag.inner.trim() ? <MarkdownView text={tag.inner.trim()} /> : null}
      </BlockLessonTag>
    );
  }
}

const linkStyle: TextStyle = { color: LinkColor, fontStyle: 'italic' };

/** A piece of text, blurred when it is in a hidden `<Spoiler>`: all text is drawn through here. */
function spoilable(node: ReactNode): ReactNode {
  return isValidElement<TextProps>(node) ? <SpoilerText key={node.key}>{node}</SpoilerText> : node;
}

function useMarkdownOptions(text: string, selectable: boolean): useMarkdownHookOptions {
  const scheme = useSchemeName();
  return useMemo(() => {
    const colors = Colors[scheme];
    // A tokenizer for each text: it keeps the tags it found for the renderer.
    const tokenizer = new LessonTagTokenizer();
    return {
      colorScheme: scheme,
      tokenizer,
      renderer: new LessonTagRenderer(tokenizer, selectable, colors.text),
      theme: {
        colors: {
          text: colors.text,
          code: colors.backgroundSelected,
          link: LinkColor,
          border: colors.backgroundSelected,
        },
      },
      styles: {
        paragraph: { backgroundColor: 'transparent' },
        codespan: { fontFamily: Fonts.mono, backgroundColor: colors.backgroundSelected },
        codeText: { fontFamily: Fonts.mono },
        // Unset, so that what is in a link takes its parent's: see LessonTagRenderer.
        link: { color: undefined, fontStyle: undefined },
      },
    };
    // `text` is a dependency so that each text is lexed by a fresh tokenizer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scheme, selectable, text]);
}

/** Markdown with no `<details>` blocks left to cut out. */
function MarkdownBlock({ text, selectable = true }: { text: string; selectable?: boolean }) {
  const elements = useMarkdown(text, useMarkdownOptions(text, selectable));
  return (
    <View>
      {elements.map((element, index) => (
        <Fragment key={index}>{element}</Fragment>
      ))}
    </View>
  );
}

/** A summary's text without its Markdown marks, for screen readers: "More **words**" → "More words". */
const plainText = (markdown: string) => markdown.replace(/[*_`~]+/g, '').trim();

/** A `<details>` block: its summary, which shows and hides what is inside when tapped. */
function MarkdownDetails({ part }: { part: Extract<MarkdownPart, { kind: 'details' }> }) {
  const [open, setOpen] = useState(part.open);
  const border = Colors[useSchemeName()].backgroundSelected;

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={part.summary ? plainText(part.summary) : Strings.markdown.details}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((shown) => !shown)}
        style={({ pressed }) => [styles.summary, pressed && styles.pressed]}>
        {/* Screen readers hear "expanded" or "collapsed" instead, after the label. */}
        <ThemedText
          themeColor="textSecondary"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          {open ? '▾' : '▸'}
        </ThemedText>
        <View style={styles.summaryText}>
          {/* Not selectable, so a tap on the text opens the block instead of selecting it. */}
          {part.summary ? (
            <MarkdownBlock text={part.summary} selectable={false} />
          ) : (
            <ThemedText>{Strings.markdown.details}</ThemedText>
          )}
        </View>
      </Pressable>
      {open && (
        <View style={[styles.inside, { borderLeftColor: border }]}>
          {/* A block inside this one is cut out in turn. */}
          <MarkdownView text={part.text} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  parts: { gap: Spacing.two },
  summary: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  summaryText: { flex: 1 },
  pressed: { opacity: 0.7 },
  inside: {
    marginLeft: Spacing.one,
    marginTop: Spacing.one,
    paddingLeft: Spacing.three,
    borderLeftWidth: 2,
  },
});
