/**
 * YouTube's embedded player in an `<iframe>`: react-native-webview has no web support, and the
 * browser needs no WebView. Started at once (the user already tapped the thumbnail).
 *
 * The page is served with `Cross-Origin-Embedder-Policy: credentialless` (app.json, for
 * expo-sqlite), which blocks a cross-origin `<iframe>` unless it is `credentialless` too. Chrome
 * knows the attribute; Firefox doesn't yet, and may not show the player. Not checked in a browser.
 */
export function YouTubeFrame({ embedUrl, title }: { embedUrl: string; title: string }) {
  const src = `${embedUrl}${embedUrl.includes('?') ? '&' : '?'}autoplay=1`;
  return (
    <iframe
      src={src}
      title={title}
      allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
      // Not in React's types yet.
      {...{ credentialless: 'true' }}
      style={{ border: 0, width: '100%', height: '100%' }}
    />
  );
}
