import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import {
  cloneElement,
  createContext,
  useContext,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import {
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
} from 'react-native';

import { playAudio, speak } from '@/audio/play';
import { ThemedText } from '@/components/themed-text';
import { YouTubePlayer } from '@/components/youtube-player';
import { Strings } from '@/constants/strings';
import { LinkColor, Spacing } from '@/constants/theme';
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

/*
 * A hidden spoiler draws its own text, blurred: the same letters take the same room, so nothing
 * moves when it is shown. The blur is a soft shadow of transparent text. Each piece of Markdown text
 * sets its own color, so a hidden spoiler can't blur what is in it by a style of its own: it says
 * so through SpoilerHiddenContext, and the Markdown renderer wraps its text in SpoilerText.
 */

/** Whether the text being drawn is in a hidden spoiler. */
const SpoilerHiddenContext = createContext(false);

/**
 * How hidden text is drawn: the letters all but invisible, under a soft shadow of them.
 *
 * - Not `transparent`: on Android a nested <Text> takes that color (0) as no color at all, and
 *   inherits its paragraph's, so the letters stayed sharp. 1/255 opacity hides them as well.
 * - Android takes a shadow's opacity from the text unless the shadow color has an opacity of its
 *   own, so the shadow is not quite opaque, or the faint text would cast none.
 */
function useHiddenTextStyle(): TextStyle {
  const color = useTheme().text;
  return {
    color: `${color}01`,
    textShadowColor: `${color}B3`,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 20,
  };
}

/** A piece of Markdown text (a <Text>), blurred when it is in a hidden spoiler. */
export function SpoilerText({ children }: { children: ReactElement<TextProps> }) {
  const hidden = useContext(SpoilerHiddenContext);
  const style = useHiddenTextStyle();
  if (!hidden) return children;
  const own: StyleProp<TextStyle> = children.props.style;
  return cloneElement(children, { style: [own, style] });
}

/** A spoiler's accessibility: a button to show it while hidden, plain text once shown. */
const spoilerAccessibility = (shown: boolean) =>
  shown
    ? { accessibilityHint: Strings.lessonTags.spoilerShownHint }
    : {
        accessibilityRole: 'button' as const,
        accessibilityLabel: Strings.lessonTags.spoilerHiddenLabel,
        accessibilityHint: Strings.lessonTags.spoilerHiddenHint,
      };

function InlineSpoiler({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState(false);
  const hiddenStyle = useHiddenTextStyle();
  return (
    <SpoilerHiddenContext value={!shown}>
      <Text
        {...spoilerAccessibility(shown)}
        onPress={() => setShown((s) => !s)}
        suppressHighlighting
        // For text that comes as a plain string rather than through the renderer.
        style={shown ? undefined : hiddenStyle}>
        {children}
      </Text>
    </SpoilerHiddenContext>
  );
}

function BlockSpoiler({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState(false);
  return (
    <SpoilerHiddenContext value={!shown}>
      <Pressable {...spoilerAccessibility(shown)} onPress={() => setShown((s) => !s)}>
        {children}
      </Pressable>
    </SpoilerHiddenContext>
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
