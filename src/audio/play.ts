import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';

import { speechLanguage } from '@/languages/registry';

import { cachedAudio } from './cache';

// One player for the whole app: a lesson can have hundreds of audio buttons, and only one plays at a
// time. Created on the first tap, and kept.
let player: AudioPlayer | null = null;

/** Plays the audio at `url`, from the cache once it has been downloaded, stopping any speech. */
export async function playAudio(url: string): Promise<void> {
  const uri = await cachedAudio(url);
  void Speech.stop();
  player ??= createAudioPlayer();
  player.replace(uri);
  player.play();
}

/**
 * Speaks `text` in `language`, stopping what was playing or being spoken. Does nothing for `und`,
 * which is never spoken in a guessed voice, and returns whether it spoke.
 */
export function speak(text: string, language: string): boolean {
  const locale = speechLanguage(language);
  if (!locale || !text) return false;
  player?.pause();
  void Speech.stop();
  Speech.speak(text, { language: locale });
  return true;
}
