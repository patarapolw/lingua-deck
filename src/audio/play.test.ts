import { createAudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';

import { cachedAudio } from './cache';
import { playAudio, speak } from './play';

jest.mock('expo-speech', () => ({ speak: jest.fn(), stop: jest.fn(async () => {}) }));
jest.mock('./cache', () => ({ cachedAudio: jest.fn(async (url: string) => `cached:${url}`) }));

afterEach(() => jest.clearAllMocks());

describe('speak', () => {
  it("speaks in the language's locale, stopping what was being spoken", () => {
    expect(speak('밥', 'ko')).toBe(true);
    expect(Speech.stop).toHaveBeenCalled();
    expect(Speech.speak).toHaveBeenCalledWith('밥', { language: 'ko' });
  });

  it('never speaks und, or nothing', () => {
    expect(speak('밥', 'und')).toBe(false);
    expect(speak('', 'ko')).toBe(false);
    expect(Speech.speak).not.toHaveBeenCalled();
  });
});

describe('playAudio', () => {
  it('plays the cached copy on one player for the whole app', async () => {
    await playAudio('https://a.test/a.mp3');
    await playAudio('https://a.test/bb.mp3');

    expect(cachedAudio).toHaveBeenCalledWith('https://a.test/a.mp3');
    expect(createAudioPlayer).toHaveBeenCalledTimes(1);
    const player = jest.mocked(createAudioPlayer).mock.results[0].value;
    expect(player.replace).toHaveBeenLastCalledWith('cached:https://a.test/bb.mp3');
    expect(player.play).toHaveBeenCalledTimes(2);
    expect(Speech.stop).toHaveBeenCalled();
  });
});
