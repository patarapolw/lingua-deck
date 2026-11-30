/**
 * The cache file name for an audio address: a hash of the address, keeping its extension so the
 * player can tell the format, such as `3f2a…9c.mp3`. Two addresses share a name only on a hash
 * collision, which a 53-bit hash makes unlikely for a lesson's few hundred files.
 */
export function audioCacheName(url: string): string {
  const path = url.replace(/[?#].*$/, '');
  const extension = /\.([A-Za-z0-9]{1,5})$/.exec(path)?.[1]?.toLowerCase() ?? 'audio';
  return `${hash53(url).toString(16).padStart(14, '0')}.${extension}`;
}

/** cyrb53, a fast 53-bit string hash (public domain). Not for security. */
function hash53(text: string): number {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}
