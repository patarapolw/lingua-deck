/**
 * In the browser, the address itself: expo-file-system has no web support, and the browser's own
 * HTTP cache keeps what it played.
 */
export async function cachedAudio(url: string): Promise<string> {
  return url;
}
