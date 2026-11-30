import { memo } from 'react';
import { StyleSheet } from 'react-native';

import type { DiscussionMessage } from '@/ai/discussions';
import { MarkdownView } from '@/components/markdown-view';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';

/**
 * One message of a discussion: its text rendered as Markdown, and on the learner's own messages,
 * their date and time. Who wrote a message shows only by its side; a screen reader hears it with
 * the time.
 *
 * Memoized: a message parses its Markdown when it renders, so it renders again only when it
 * changes, not every time its screen does.
 */
export const DiscussionMessageView = memo(function DiscussionMessageView({
  message,
}: {
  message: DiscussionMessage;
}) {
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
      <MarkdownView text={message.content} />
    </ThemedView>
  );
});

const styles = StyleSheet.create({
  message: { gap: Spacing.one, padding: Spacing.three, borderRadius: Spacing.three },
  // The learner's own questions sit to the right, as in a chat.
  fromUser: { marginLeft: Spacing.five },
});
