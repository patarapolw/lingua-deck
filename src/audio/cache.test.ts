import { File } from 'expo-file-system';

import { cachedAudio } from './cache';
import { audioCacheName } from './cache-name';

const mockExisting = new Set<string>();
const mockDownload = jest.fn();

jest.mock('expo-file-system', () => {
  class Directory {
    uri: string;
    constructor(parent: { uri: string } | string, name: string) {
      this.uri = `${typeof parent === 'string' ? parent : parent.uri}/${name}`;
    }
    create() {}
  }
  class File {
    uri: string;
    constructor(parent: { uri: string }, name: string) {
      this.uri = `${parent.uri}/${name}`;
    }
    get exists() {
      return mockExisting.has(this.uri);
    }
    static downloadFileAsync = (...args: unknown[]) => mockDownload(...args);
  }
  return { Directory, File, Paths: { cache: { uri: 'file:///cache' } } };
});

const URL = 'https://a.test/a.mp3';
const CACHED = `file:///cache/audio/${audioCacheName(URL)}`;

beforeEach(() => {
  mockExisting.clear();
  mockDownload.mockReset();
});

describe('cachedAudio', () => {
  it('downloads a file the first time, and plays the copy after', async () => {
    mockDownload.mockImplementation(async (_url: string, file: File) => {
      mockExisting.add(file.uri);
      return file;
    });

    expect(await cachedAudio(URL)).toBe(CACHED);
    expect(mockDownload).toHaveBeenCalledWith(URL, expect.anything(), { idempotent: true });
    expect(await cachedAudio(URL)).toBe(CACHED);
    expect(mockDownload).toHaveBeenCalledTimes(1);
  });

  it('streams the address when the mockDownload fails', async () => {
    mockDownload.mockRejectedValue(new Error('offline'));
    expect(await cachedAudio(URL)).toBe(URL);
  });
});
