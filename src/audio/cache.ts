import { Directory, File, Paths } from 'expo-file-system';

import { audioCacheName } from './cache-name';

/** Where downloaded audio is kept. The system may clear it when space runs low. */
const audioDirectory = () => new Directory(Paths.cache, 'audio');

/**
 * A local copy of the audio at `url`, downloaded the first time, so it plays again without the
 * network. When the download fails, `url` itself, to be streamed.
 */
export async function cachedAudio(url: string): Promise<string> {
  const directory = audioDirectory();
  const file = new File(directory, audioCacheName(url));
  if (file.exists) return file.uri;
  try {
    directory.create({ idempotent: true, intermediates: true });
    // Idempotent, so a second tap while the first download runs overwrites instead of failing.
    const downloaded = await File.downloadFileAsync(url, file, { idempotent: true });
    return downloaded.uri;
  } catch {
    return url;
  }
}
