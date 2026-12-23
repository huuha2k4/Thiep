import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { StorageService } from '../cards/storage.service';
import type { Environment } from '../common/environment';
import { apiError } from '../common/http';
import { musicKeyPattern, type MusicTrack } from '../common/music-catalog';
import { DatabaseService } from '../database/database.module';
import { Prisma } from '../generated/prisma/client';

export const musicMaxBytes = 12 * 1024 * 1024;
const vercelMaxBytes = 4 * 1024 * 1024;
const trackSelect = { key: true, label: true, objectKey: true, mimeType: true } satisfies Prisma.MusicLibraryTrackSelect;
type Upload = { buffer: Buffer };
type CatalogReader = Pick<DatabaseService, 'musicLibraryTrack'>;
const missing = () => apiError(404, 'NOT_FOUND', 'Không tìm thấy bản nhạc.');
const invalidAudio = () => apiError(422, 'INVALID_AUDIO', 'Tệp nhạc không hợp lệ. Vui lòng dùng MP3 hoặc WAV.');

async function audioType(bytes: Buffer) {
  // NodeNext preserves native import() in this CommonJS module for the ESM parser.
  const { parseBuffer } = await import('music-metadata');
  try {
    const { format } = await parseBuffer(bytes, undefined, { duration: true, skipCovers: true });
    if (format.duration && Number.isFinite(format.duration) && format.sampleRate) {
      if (format.container === 'MPEG' && format.codec?.includes('Layer 3')) {
        return { extension: 'mp3', mimeType: 'audio/mpeg' };
      }
      if (format.container === 'WAVE' && /^PCM/i.test(format.codec ?? '')) {
        return { extension: 'wav', mimeType: 'audio/wav' };
      }
    }
  } catch {
    throw invalidAudio();
  }
  throw invalidAudio();
}

@Injectable()
export class MusicLibraryService {
  private readonly logger = new Logger(MusicLibraryService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly storage: StorageService,
    private readonly config: ConfigService<Environment, true>,
  ) {}

  get maxBytes() {
    return this.config.get('vercel', { infer: true }) ? vercelMaxBytes : musicMaxBytes;
  }

  async options() {
    const library = await this.db.musicLibraryTrack.findMany({
      select: { ...trackSelect, enabled: true }, orderBy: [{ label: 'asc' }, { key: 'asc' }],
    });
    const known = new Set(library.map(({ key }) => key));
    const tracks: MusicTrack[] = [
      ...library.filter(({ enabled }) => enabled),
      ...this.config.get('musicCatalog', { infer: true }).filter(({ key }) => !known.has(key)),
    ];
    return Promise.all(tracks.map((track) => this.option(track)));
  }

  async uploadedOptions() {
    const tracks = await this.db.musicLibraryTrack.findMany({
      where: { enabled: true }, select: trackSelect, orderBy: [{ label: 'asc' }, { key: 'asc' }],
    });
    return Promise.all(tracks.map((track) => this.option(track)));
  }

  async uploadedOption(key: string) {
    if (key.length > 64 || !musicKeyPattern.test(key)) throw missing();
    const track = await this.db.musicLibraryTrack.findUnique({
      where: { key, enabled: true }, select: trackSelect,
    });
    if (!track) throw missing();
    return this.option(track);
  }

  private async option(track: MusicTrack) {
    return { key: track.key, label: track.label, previewUrl: await this.url(track, false) };
  }

  async find(key: string | undefined, reader: CatalogReader = this.db) {
    if (!key) return undefined;
    const track = await reader.musicLibraryTrack.findUnique({
      where: { key }, select: { ...trackSelect, enabled: true },
    });
    if (track) return track.enabled ? track : undefined;
    return this.config.get('musicCatalog', { infer: true }).find((item) => item.key === key);
  }

  url(track: MusicTrack, publicAccess: boolean) {
    return 'url' in track ? Promise.resolve(track.url) : this.storage.signRead(track, publicAccess).catch(() => undefined);
  }

  async adminList() {
    const items = await this.db.musicLibraryTrack.findMany({ orderBy: [{ createdAt: 'desc' }, { key: 'desc' }] });
    return {
      maxBytes: this.maxBytes,
      items: await Promise.all(items.map((item) => this.adminTrack(item))),
    };
  }

  async upload(label: string, file?: Upload) {
    if (!file?.buffer.length) throw apiError(400, 'VALIDATION_ERROR', 'Vui lòng chọn một tệp nhạc.');
    if (file.buffer.length > this.maxBytes) {
      throw apiError(413, 'AUDIO_TOO_LARGE', 'Tệp nhạc vượt giới hạn tải lên.');
    }
    const { extension, mimeType } = await audioType(file.buffer);
    const key = 'track-' + randomUUID();
    const objectKey = 'music/' + key + '.' + extension;
    let track;
    try {
      await this.storage.put({ objectKey, mimeType }, file.buffer);
      track = await this.db.musicLibraryTrack.create({
        data: { key, label, objectKey, mimeType, sizeBytes: file.buffer.length },
      });
    } catch (error) {
      // Keep the object if the database committed but the connection dropped.
      const saved = await this.db.musicLibraryTrack.findUnique({ where: { key }, select: { key: true } })
        .catch(() => undefined);
      if (saved === null) {
        try {
          if ((await this.storage.deleteObjects([objectKey])).size) this.logger.warn('Music upload cleanup could not finish.');
        } catch {
          this.logger.warn('Music upload cleanup could not finish.');
        }
      }
      throw error;
    }
    return this.adminTrack(track);
  }

  async update(key: string, data: { label?: string; enabled?: boolean }) {
    if (data.label === undefined && data.enabled === undefined) {
      throw apiError(400, 'VALIDATION_ERROR', 'Chọn thông tin bài nhạc cần cập nhật.');
    }
    try {
      return this.adminTrack(await this.db.musicLibraryTrack.update({ where: { key }, data }));
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') throw missing();
      throw error;
    }
  }

  private async adminTrack(track: Prisma.MusicLibraryTrackGetPayload<object>) {
    return {
      key: track.key, label: track.label, enabled: track.enabled, sizeBytes: track.sizeBytes,
      mimeType: track.mimeType, createdAt: track.createdAt, previewUrl: await this.url(track, false),
    };
  }
}
