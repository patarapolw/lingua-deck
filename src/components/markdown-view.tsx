import { Fragment, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useMarkdown, type useMarkdownHookOptions } from 'react-native-marked';

import { ThemedText } from '@/components/themed-text';
import { Strings } from '@/constants/strings';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { useSchemeName } from '@/hooks/use-theme';
import { splitDetails, type MarkdownPart } from '@/markdown/details';

/**
 * Markdown in the app's colors, on a transparent background so whatever is behind it shows. Its
 * `<details>` blocks show as summaries that show and hide what is inside (see `splitDetails`);
 * other HTML shows as text.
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

function useMarkdownOptions(selectable: boolean): useMarkdownHookOptions {
  const scheme = useSchemeName();
  return useMemo(() => {
    const colors = Colors[scheme];
    return {
      colorScheme: scheme,
      selectable,
      theme: {
        colors: {
          text: colors.text,
          code: colors.backgroundSelected,
          link: '#3c87f7',
          border: colors.backgroundSelected,
        },
      },
      styles: {
        paragraph: { backgroundColor: 'transparent' },
        codespan: { fontFamily: Fonts.mono, backgroundColor: colors.backgroundSelected },
        codeText: { fontFamily: Fonts.mono },
      },
    };
  }, [scheme, selectable]);
}

/** Markdown with no `<details>` blocks left to cut out. */
function MarkdownBlock({ text, selectable = true }: { text: string; selectable?: boolean }) {
  const elements = useMarkdown(text, useMarkdownOptions(selectable));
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
