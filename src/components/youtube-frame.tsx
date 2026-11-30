import { StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';

/**
 * YouTube's embedded player in a WebView, started at once (the user already tapped the thumbnail).
 *
 * The player is an `<iframe>` in a small page rather than the embed address itself: YouTube refuses
 * to play an embed loaded with no referrer ("Error 153"), and the page's base address gives the
 * `<iframe>` one. Not checked on a device.
 */
export function YouTubeFrame({ embedUrl, title }: { embedUrl: string; title: string }) {
  return (
    <WebView
      style={styles.fill}
      source={{ html: playerPage(embedUrl, title), baseUrl: PAGE_BASE_URL }}
      originWhitelist={['https://*']}
      allowsFullscreenVideo
      allowsInlineMediaPlayback
      mediaPlaybackRequiresUserAction={false}
    />
  );
}

const PAGE_BASE_URL = 'https://www.youtube-nocookie.com';

const escapeAttribute = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function playerPage(embedUrl: string, title: string): string {
  const src = `${embedUrl}${embedUrl.includes('?') ? '&' : '?'}autoplay=1&playsinline=1`;
  return `<!doctype html>
<html><head><meta name="viewport" content="width=device-width, initial-scale=1">
<style>html, body { margin: 0; height: 100%; background: #000; } iframe { border: 0; width: 100%; height: 100%; }</style>
</head><body><iframe src="${escapeAttribute(src)}" title="${escapeAttribute(title)}"
allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen
referrerpolicy="strict-origin-when-cross-origin"></iframe></body></html>`;
}

const styles = StyleSheet.create({ fill: { flex: 1, backgroundColor: '#000000' } });
