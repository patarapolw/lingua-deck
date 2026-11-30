import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { YouTubePlayer } from '@/components/youtube-player';
import { Strings } from '@/constants/strings';
import { LinkColor, Spacing } from '@/constants/theme';
import { playAudio, speak } from '@/audio/play';
import { useTheme } from '@/hooks/use-theme';
import { speechLanguage } from '@/languages/registry';
import { UNDETERMINED } from '@/languages/tags';
import { audioUrl, plainText, youTubeVideo, type LessonTag } from '@/lesson/tags';

/*
 * The lesson tags (src/lesson/tags.ts) as the reader draws them. Each has two forms: inline, a
 * nested <Text> that flows in its sentence, and block, for a tag on lines of its own.
 */

/** The language of the text being read: what `<TTS>` speaks in. `und` by default, never spoken. */
export const LessonLanguageContext = createContext<string>(UNDETERMINED);

const ICON_SIZE = 18;

/** A lesson tag in a sentence. `children` is what is inside it, rendered as inline Markdown. */
export function InlineLessonTag({ tag, children }: { tag: LessonTag; children: ReactNode }) {
  switch (tag.name) {
    case 'Spoiler':
      return <InlineSpoiler>{children}</InlineSpoiler>;
    case 'TTS':
      return <InlineTTS text={plainText(tag.inner)}>{children}</InlineTTS>;
    case 'AudioButton':
      return <InlineAudioButton url={audioUrl(tag)} />;
    case 'YouTube':
      return <InlineYouTube tag={tag} />;
  }
}

/** A lesson tag on lines of its own. `children` is what is inside it, rendered as Markdown. */
export function BlockLessonTag({ tag, children }: { tag: LessonTag; children: ReactNode }) {
  switch (tag.name) {
    case 'Spoiler':
      return <BlockSpoiler>{children}</BlockSpoiler>;
    case 'TTS':
      return <BlockTTS text={plainText(tag.inner)}>{children}</BlockTTS>;
    case 'AudioButton':
      return <BlockAudioButton url={audioUrl(tag)} />;
    case 'YouTube': {
      const video = youTubeVideo(tag);
      return video ? (
        <YouTubePlayer video={video} />
      ) : (
        <ThemedText themeColor="textSecondary">{Strings.lessonTags.youTubeUnavailable}</ThemedText>
      );
    }
  }
}

// Spoiler ----------------------------------------------------------------------------------------

/** What a hidden spoiler shows: the same placeholder whatever is hidden. */
function SpoilerPlaceholder({ onPress }: { onPress: () => void }) {
  const theme = useTheme();
  return (
    <Text
      accessibilityRole="button"
      accessibilityLabel={Strings.lessonTags.spoilerHiddenLabel}
      accessibilityHint={Strings.lessonTags.spoilerHiddenHint}
      onPress={onPress}
      suppressHighlighting
      style={{ color: theme.textSecondary }}>
      {Strings.lessonTags.spoilerHidden}
    </Text>
  );
}

function InlineSpoiler({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState(false);
  if (!shown) return <SpoilerPlaceholder onPress={() => setShown(true)} />;
  return (
    <Text accessibilityHint={Strings.lessonTags.spoilerShownHint} onPress={() => setShown(false)}>
      {children}
    </Text>
  );
}

function BlockSpoiler({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState(false);
  if (!shown) {
    return (
      <Text>
        <SpoilerPlaceholder onPress={() => setShown(true)} />
      </Text>
    );
  }
  return (
    <Pressable
      accessibilityHint={Strings.lessonTags.spoilerShownHint}
      onPress={() => setShown(false)}>
      {children}
    </Pressable>
  );
}

// Text-to-speech ---------------------------------------------------------------------------------

/** Whether the text being read can be spoken: not for `und`. */
const useCanSpeak = () => speechLanguage(useContext(LessonLanguageContext)) !== null;

function SpeakIcon({ text }: { text: string }) {
  const language = useContext(LessonLanguageContext);
  const theme = useTheme();
  return (
    <Text
      accessibilityRole="button"
      accessibilityLabel={Strings.lessonTags.speak(text)}
      onPress={() => speak(text, language)}>
      <MaterialIcons name="volume-up" size={ICON_SIZE} color={theme.textSecondary} />
    </Text>
  );
}

function InlineTTS({ text, children }: { text: string; children: ReactNode }) {
  const canSpeak = useCanSpeak();
  return (
    <Text>
      {children}
      {canSpeak && text ? ' ' : null}
      {canSpeak && text ? <SpeakIcon text={text} /> : null}
    </Text>
  );
}

function BlockTTS({ text, children }: { text: string; children: ReactNode }) {
  const canSpeak = useCanSpeak();
  return (
    <View style={styles.row}>
      <View style={styles.grow}>{children}</View>
      {canSpeak && text ? (
        <Text>
          <SpeakIcon text={text} />
        </Text>
      ) : null}
    </View>
  );
}

// Audio ------------------------------------------------------------------------------------------

function AudioIcon({ url }: { url: string | null }) {
  const theme = useTheme();
  if (!url) {
    return (
      <Text accessibilityLabel={Strings.lessonTags.audioUnavailable}>
        <MaterialIcons name="volume-off" size={ICON_SIZE} color={theme.textSecondary} />
      </Text>
    );
  }
  return (
    <Text
      accessibilityRole="button"
      accessibilityLabel={Strings.lessonTags.playAudio}
      onPress={() => void playAudio(url)}>
      <MaterialIcons name="play-circle-outline" size={ICON_SIZE} color={theme.text} />
    </Text>
  );
}

const InlineAudioButton = AudioIcon;

function BlockAudioButton({ url }: { url: string | null }) {
  return (
    <Text>
      <AudioIcon url={url} />
    </Text>
  );
}

// YouTube ----------------------------------------------------------------------------------------

/** A `<YouTube>` in a sentence: too small for a player, so a link to the video on YouTube. */
function InlineYouTube({ tag }: { tag: LessonTag }) {
  const theme = useTheme();
  const video = youTubeVideo(tag);
  if (!video) {
    return (
      <Text style={{ color: theme.textSecondary }}>{Strings.lessonTags.youTubeUnavailable}</Text>
    );
  }
  return (
    <Text
      accessibilityRole="link"
      onPress={() => void Linking.openURL(video.watchUrl)}
      style={styles.link}>
      {Strings.lessonTags.openYouTube}
    </Text>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two },
  grow: { flex: 1 },
  link: { color: LinkColor },
});
