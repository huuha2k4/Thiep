export const musicKeyPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const legacyKey = 'christmas-instrumental';
const musicObjectPattern = /^music\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.(mp3|ogg|wav|m4a)$/i;
const audioTypes: Record<string, string> = {
  mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav', m4a: 'audio/mp4',
};

export type MusicTrack = { key: string; label: string } & (
  { url: string } | { objectKey: string; mimeType: string }
);

function httpsUrl(value: string) {
  const url = URL.parse(value);
  if (!url || url.protocol !== 'https:' || url.username || url.password) return undefined;
  return url.href;
}

export function parseMusicCatalog(value: string, legacyUrl: string): MusicTrack[] {
  let entries: unknown;
  try {
    entries = value ? JSON.parse(value) : [];
  } catch {
    throw new Error('MUSIC_CATALOG_JSON must be valid JSON');
  }
  if (!Array.isArray(entries)) throw new Error('MUSIC_CATALOG_JSON must be a JSON array');
  const tracks: MusicTrack[] = [];
  const keys = new Set<string>();
  for (const [index, entry] of entries.entries()) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new Error('MUSIC_CATALOG_JSON entry ' + (index + 1) + ' must be an object');
    }
    const { key, label, url, objectKey } = entry as Record<string, unknown>;
    if (typeof key !== 'string' || key.length > 64 || !musicKeyPattern.test(key) || keys.has(key)) {
      throw new Error('MUSIC_CATALOG_JSON entry ' + (index + 1) + ' must have a unique lowercase key');
    }
    if (typeof label !== 'string' || !label.trim() || [...label.trim()].length > 100) {
      throw new Error('MUSIC_CATALOG_JSON entry ' + (index + 1) + ' must have a display label');
    }
    const track = { key, label: label.trim() };
    const link = typeof url === 'string' ? httpsUrl(url.trim()) : undefined;
    const match = typeof objectKey === 'string' ? musicObjectPattern.exec(objectKey) : null;
    if (link && objectKey === undefined) tracks.push({ ...track, url: link });
    else if (match && typeof objectKey === 'string' && url === undefined) {
      tracks.push({ ...track, objectKey, mimeType: audioTypes[match[1].toLowerCase()] });
    } else {
      throw new Error('MUSIC_CATALOG_JSON entry ' + (index + 1) + ' must have one HTTPS url or a supported music/ objectKey');
    }
    keys.add(key);
  }

  if (legacyUrl && !keys.has(legacyKey)) {
    const url = httpsUrl(legacyUrl);
    if (!url) throw new Error('CHRISTMAS_MUSIC_URL must be an HTTPS URL');
    tracks.push({ key: legacyKey, label: 'Nhạc Giáng sinh không lời', url });
  }
  return tracks;
}
