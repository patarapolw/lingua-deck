import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { YouTubeFrame } from '@/components/youtube-frame';
import { Strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import type { YouTubeVideo } from '@/lesson/tags';

/**
 * A `<YouTube>` video or playlist: its thumbnail, which starts the player when tapped. The player
 * (a WebView, or an `<iframe>` on the web) exists only once it is started, so a lesson with many
 * videos stays light.
 */
export function YouTubePlayer({ video }: { video: YouTubeVideo }) {
  const [started, setStarted] = useState(false);
  const label = video.thumbnailUrl
    ? Strings.lessonTags.youTube
    : Strings.lessonTags.youTubePlaylist;

  return (
    <View style={styles.frame}>
      {started ? (
        <YouTubeFrame embedUrl={video.embedUrl} title={label} />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityHint={Strings.lessonTags.playYouTube}
          onPress={() => setStarted(true)}
          style={({ pressed }) => [styles.fill, pressed && styles.pressed]}>
          {video.thumbnailUrl ? (
            <Image source={video.thumbnailUrl} style={styles.fill} contentFit="cover" />
          ) : (
            <View style={[styles.fill, styles.center]}>
              <ThemedText style={styles.caption}>{label}</ThemedText>
            </View>
          )}
          <View style={[StyleSheet.absoluteFill, styles.center]}>
            <MaterialIcons name="play-circle-filled" size={64} color="#ffffffdd" />
          </View>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: Spacing.two,
    overflow: 'hidden',
    backgroundColor: '#000000',
  },
  fill: { width: '100%', height: '100%' },
  center: { alignItems: 'center', justifyContent: 'center' },
  caption: { color: '#ffffff' },
  pressed: { opacity: 0.8 },
});
