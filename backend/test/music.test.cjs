const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { test } = require('node:test');
require('reflect-metadata');

const servicePath = require.resolve('../dist/music/music-library.service.js');

test('the compiled CommonJS music service loads the ESM parser with native import()', () => {
  const compiled = readFileSync(servicePath, 'utf8');
  assert.match(compiled, /\bimport\(['"]music-metadata['"]\)/);
  assert.doesNotMatch(compiled, /\brequire\(['"]music-metadata['"]\)/);
});

test('the admin music service accepts MPEG Layer 3 audio and rejects invalid audio', async () => {
  const { MusicLibraryService } = require(servicePath);
  const frame = Buffer.alloc(417);
  // MPEG-1 Layer III, 128 kbps, 44.1 kHz, stereo, with silent frame data.
  frame.set([0xff, 0xfb, 0x90, 0x00]);
  const mp3 = Buffer.concat(Array(24).fill(frame));
  const writes = [];
  const database = {
    musicLibraryTrack: {
      create: async ({ data }) => ({ ...data, enabled: true, createdAt: new Date() }),
    },
  };
  const storage = {
    put: async (object, bytes) => { writes.push({ object, bytes }); },
    signRead: async () => 'https://example.test/audio',
  };
  const service = new MusicLibraryService(database, storage, { get: () => false });

  const track = await service.upload('MP3 fixture', { buffer: mp3 });
  assert.equal(track.mimeType, 'audio/mpeg');
  assert.equal(track.sizeBytes, mp3.length);
  assert.deepEqual(writes, [{
    object: { objectKey: `music/${track.key}.mp3`, mimeType: 'audio/mpeg' },
    bytes: mp3,
  }]);

  await assert.rejects(service.upload('Invalid fixture', { buffer: Buffer.from('not audio') }), {
    status: 422,
    response: { code: 'INVALID_AUDIO', message: 'Tệp nhạc không hợp lệ. Vui lòng dùng MP3 hoặc WAV.' },
  });
  assert.equal(writes.length, 1);
});
