import { Fragment, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMarkdown, type useMarkdownHookOptions } from 'react-native-marked';

import type { DiscussionMessage } from '@/ai/discussions';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Strings } from '@/constants/strings';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { useSchemeName } from '@/hooks/use-theme';

/**
 * One message of a discussion: its text rendered as Markdown, and on the learner's own messages,
 * their date and time. Who wrote a message shows only by its side; a screen reader hears it with
 * the time.
 */
export function DiscussionMessageView({ message }: { message: DiscussionMessage }) {
  const scheme = useSchemeName();
  const colors = Colors[scheme];
  const options = useMemo<useMarkdownHookOptions>(
    () => ({
      colorScheme: scheme,
      theme: {
        colors: {
          text: colors.text,
          code: colors.backgroundSelected,
          link: '#3c87f7',
          border: colors.backgroundSelected,
        },
      },
      styles: {
        // Transparent so the message's own background shows through.
        paragraph: { backgroundColor: 'transparent' },
        codespan: { fontFamily: Fonts.mono, backgroundColor: colors.backgroundSelected },
        codeText: { fontFamily: Fonts.mono },
      },
    }),
    [scheme, colors],
  );
  const elements = useMarkdown(message.content, options);
  const fromUser = message.role === 'user';
  const author = Strings.discussions.roles[message.role] ?? message.role;

  return (
    <ThemedView
      type={fromUser ? 'backgroundSelected' : 'backgroundElement'}
      style={[styles.message, fromUser && styles.fromUser]}>
      {fromUser && message.createdAt !== null ? (
        <ThemedText
          type="smallBold"
          themeColor="textSecondary"
          accessibilityLabel={Strings.discussions.messageLabel(author, message.createdAt)}>
          {Strings.discussions.messageTime(message.createdAt)}
        </ThemedText>
      ) : null}
      <View>
        {elements.map((element, index) => (
          <Fragment key={index}>{element}</Fragment>
        ))}
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  message: { gap: Spacing.one, padding: Spacing.three, borderRadius: Spacing.three },
  // The learner's own questions sit to the right, as in a chat.
  fromUser: { marginLeft: Spacing.five },
});
