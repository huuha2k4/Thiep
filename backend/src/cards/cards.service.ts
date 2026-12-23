import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes, randomUUID } from 'node:crypto';
import type { Environment } from '../common/environment';
import { apiError } from '../common/http';
import { DatabaseService } from '../database/database.module';
import { CardStatus, MediaStatus, Prisma, type Card, type MediaAsset } from '../generated/prisma/client';
import { MusicLibraryService } from '../music/music-library.service';
import type { CardListDto, ContentDto, CreateCardDto, PresignMediaDto, UpdateCardDto } from './cards.dto';
import { cardsTransaction } from './cards-transaction';
import { christmasVersion, emptyContent, imageMimeTypes, mediaIds, serverImageBytes, type ChristmasContent } from './christmas';
import { MediaCleanupService } from './media-cleanup.service';
import { extension, StorageService } from './storage.service';

const notFound = () => apiError(404, 'NOT_FOUND', 'Không tìm thấy tài nguyên.');
const mediaUnavailable = () => apiError(409, 'MEDIA_UNAVAILABLE', 'Hãy chọn ảnh đã xác nhận và thuộc thiệp này.');
const summarySelect = {
  id: true, templateKey: true, templateVersion: true, title: true, slug: true,
  status: true, publishedAt: true, createdAt: true, updatedAt: true,
} satisfies Prisma.CardSelect;

const mediaInclude = { mediaAssets: { orderBy: { createdAt: 'asc' as const } } };
type CardWithMedia = Card & { mediaAssets: MediaAsset[] };
export type MediaUpload = { buffer: Buffer; originalname: string; mimetype: string };

function summary(card: Card) {
  const { id, templateKey, templateVersion, title, slug, status, publishedAt, createdAt, updatedAt } = card;
  return { id, templateKey, templateVersion, title, slug, status, publishedAt, createdAt, updatedAt };
}

function readContent(card: { content: Prisma.JsonValue }) {
  return card.content as unknown as ChristmasContent;
}

@Injectable()
export class CardsService {
  private readonly logger = new Logger(CardsService.name);
  constructor(
    private readonly db: DatabaseService,
    private readonly storage: StorageService,
    private readonly cleanup: MediaCleanupService,
    private readonly config: ConfigService<Environment, true>,
    private readonly music: MusicLibraryService,
  ) {}

  async create(userId: string, input: CreateCardDto) {
    const content = this.merge(emptyContent, input.content);
    if (mediaIds(content).length) throw mediaUnavailable();
    await this.requireMusic(undefined, content.musicKey, this.db);
    const card = await cardsTransaction(this.db, (tx) => tx.card.create({
      data: {
        userId, templateKey: input.templateKey, templateVersion: input.templateVersion ?? christmasVersion,
        title: input.title ?? 'Thiệp Giáng sinh', slug: randomBytes(16).toString('base64url'),
        content: content as unknown as Prisma.InputJsonObject,
      },
      include: mediaInclude,
    }));
    return this.detail(card);
  }

  async list(userId: string, { limit, offset }: CardListDto) {
    const where = { userId };
    const [items, total] = await cardsTransaction(this.db, (tx) => Promise.all([
      tx.card.findMany({
        where, select: summarySelect, orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }], skip: offset, take: limit,
      }),
      tx.card.count({ where }),
    ]), Prisma.TransactionIsolationLevel.RepeatableRead);
    return { items, total, limit, offset };
  }

  async find(userId: string, id: string) {
    const card = await cardsTransaction(this.db, (tx) => tx.card.findFirst({
      where: { id, userId }, include: mediaInclude,
    }), Prisma.TransactionIsolationLevel.RepeatableRead);
    if (!card) throw notFound();
    return this.detail(card);
  }

  async update(userId: string, id: string, input: UpdateCardDto) {
    const card = await cardsTransaction(this.db, async (tx) => {
      const current = await this.owned(tx, userId, id);
      const previous = readContent(current);
      const content = this.merge(previous, input.content);
      await this.requireMusic(previous.musicKey, content.musicKey, tx);
      await this.validateMedia(tx, id, content);
      if (current.status === CardStatus.PUBLISHED) this.requirePublishable(content);
      if (input.title === undefined && input.content === undefined) {
        return tx.card.findUniqueOrThrow({ where: { id }, include: mediaInclude });
      }
      return tx.card.update({
        where: { id },
        data: { title: input.title, content: content as unknown as Prisma.InputJsonObject },
        include: mediaInclude,
      });
    });
    return this.detail(card);
  }

  async setPublication(userId: string, id: string, published: boolean) {
    const card = await cardsTransaction(this.db, async (tx) => {
      const current = await this.owned(tx, userId, id);
      if (published) {
        const content = readContent(current);
        this.requirePublishable(content);
        await this.validateMedia(tx, id, content);
      }
      const status = published ? CardStatus.PUBLISHED : CardStatus.DRAFT;
      if (current.status === status) return tx.card.findUniqueOrThrow({ where: { id }, include: mediaInclude });
      return tx.card.update({
        where: { id }, data: { status, publishedAt: published ? new Date() : null }, include: mediaInclude,
      });
    });
    return this.detail(card);
  }

  async publicCard(slug: string) {
    if (!/^[A-Za-z0-9_-]{22}$/.test(slug)) throw notFound();
    const { card, content, assets } = await cardsTransaction(this.db, async (tx) => {
      const card = await tx.card.findFirst({
        where: { slug, status: CardStatus.PUBLISHED },
        select: { id: true, content: true, templateKey: true, templateVersion: true, slug: true },
      });
      if (!card) throw notFound();
      const content = readContent(card);
      const assets = await tx.mediaAsset.findMany({
        where: { cardId: card.id, id: { in: mediaIds(content) }, status: MediaStatus.READY },
      });
      return { card, content, assets };
    }, Prisma.TransactionIsolationLevel.RepeatableRead);
    const urls = new Map(await Promise.all(assets.map(async (asset) => [asset.id, await this.storage.signRead(asset, true)] as const)));
    return {
      templateKey: card.templateKey, templateVersion: card.templateVersion, slug: card.slug,
      content: await this.render(content, urls, true),
    };
  }

  async upload(userId: string, id: string, file?: MediaUpload, filename?: unknown) {
    if (!file?.buffer.length) throw apiError(400, 'VALIDATION_ERROR', 'Vui lòng chọn một ảnh.');
    const sizeBytes = file.buffer.length;
    const maxBytes = serverImageBytes(this.config.get('vercel', { infer: true }));
    if (sizeBytes > maxBytes) {
      throw apiError(413, 'IMAGE_TOO_LARGE', 'Ảnh vượt quá giới hạn ' + maxBytes / (1024 * 1024) + ' MB.');
    }
    const mimeType = imageMimeTypes.find((type) => type === file.mimetype);
    if (!mimeType) throw apiError(422, 'INVALID_IMAGE', 'Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP.');
    const originalFilename = (typeof filename === 'string' ? filename : file.originalname).trim();
    if (!originalFilename || [...originalFilename].length > 255 || /[<>/\\\p{Cc}]/u.test(originalFilename)) {
      throw apiError(400, 'VALIDATION_ERROR', 'Tên tệp ảnh không hợp lệ.');
    }
    if (!await this.db.card.count({ where: { id, userId } })) throw notFound();
    await this.storage.validateImage(file.buffer, mimeType);
    const media = await this.reserveMedia(userId, id, {
      uploadId: randomUUID(), originalFilename, mimeType, sizeBytes,
    });
    let ready;
    try {
      await this.storage.put(media, file.buffer);
      ready = await this.markReady(userId, id, media.id);
    } catch (error) {
      try {
        await this.deleteMedia(userId, id, media.id);
      } catch {
        this.logger.warn('Failed upload cleanup could not finish immediately.');
      }
      throw error;
    }
    return this.mediaView(ready);
  }

  async presign(userId: string, id: string, input: PresignMediaDto) {
    const media = await this.reserveMedia(userId, id, input);
    if (media.status === MediaStatus.READY) return { media: await this.mediaView(media), upload: null };
    return { media: await this.mediaView(media), upload: await this.storage.signUpload(media) };
  }

  private reserveMedia(userId: string, id: string, input: PresignMediaDto) {
    return cardsTransaction(this.db, async (tx) => {
      if (!await this.lock(tx, userId, id)) throw notFound();
      this.storage.requireClient();
      const existing = await tx.mediaAsset.findUnique({ where: { cardId_uploadId: { cardId: id, uploadId: input.uploadId } } });
      if (existing) {
        if (existing.originalFilename !== input.originalFilename || existing.mimeType !== input.mimeType ||
            existing.sizeBytes !== input.sizeBytes) {
          throw apiError(409, 'UPLOAD_CONFLICT', 'Yêu cầu upload đã dùng cho tệp khác.');
        }
        return existing;
      }
      const mediaId = randomUUID();
      return tx.mediaAsset.create({
        data: {
          ...input, cardId: id, id: mediaId,
          objectKey: 'cards/' + userId + '/' + id.toLowerCase() + '/' + mediaId + '.' + extension[input.mimeType],
        },
      });
    });
  }

  async complete(userId: string, id: string, mediaId: string) {
    const media = await cardsTransaction(this.db, (tx) => tx.mediaAsset.findFirst({
      where: { id: mediaId, cardId: id, card: { userId } },
    }));
    if (!media) throw notFound();
    if (media.status === MediaStatus.READY) return this.mediaView(media);
    await this.storage.inspect(media);
    return this.mediaView(await this.markReady(userId, id, mediaId));
  }

  private markReady(userId: string, id: string, mediaId: string) {
    return cardsTransaction(this.db, async (tx) => {
      if (!await this.lock(tx, userId, id)) throw notFound();
      const current = await tx.mediaAsset.findFirst({ where: { id: mediaId, cardId: id } });
      if (!current) throw notFound();
      return current.status === MediaStatus.READY ? current : tx.mediaAsset.update({
        where: { id: mediaId }, data: { status: MediaStatus.READY },
      });
    });
  }

  async deleteMedia(userId: string, id: string, mediaId: string) {
    await cardsTransaction(this.db, async (tx) => {
      const card = await this.lock(tx, userId, id);
      if (!card) {
        if (await tx.card.count({ where: { id } })) throw notFound();
        return;
      }
      const asset = await tx.mediaAsset.findFirst({ where: { id: mediaId, cardId: id } });
      if (!asset) {
        if (await tx.mediaAsset.count({ where: { id: mediaId } })) throw notFound();
        return;
      }
      if (mediaIds(readContent(card)).includes(asset.id)) {
        throw apiError(409, 'MEDIA_IN_USE', 'Hãy bỏ ảnh khỏi nội dung thiệp trước khi xóa.');
      }
      await this.cleanup.enqueue(tx, userId, [asset]);
      await tx.mediaAsset.delete({ where: { id: mediaId } });
    });
    await this.cleanup.run({ userId, cardId: id, mediaId });
    return { deleted: true };
  }

  async deleteCard(userId: string, id: string) {
    await cardsTransaction(this.db, async (tx) => {
      if (!await this.lock(tx, userId, id)) {
        if (await tx.card.count({ where: { id } })) throw notFound();
        return;
      }
      const assets = await tx.mediaAsset.findMany({ where: { cardId: id } });
      await this.cleanup.enqueue(tx, userId, assets);
      await tx.card.delete({ where: { id } });
    });
    const processed = await this.cleanup.run({ userId, cardId: id });
    if (processed === 1000 && await cardsTransaction(this.db, (tx) => tx.mediaCleanupJob.count({ where: {
      userId, cardId: id, nextAttemptAt: { lte: new Date() },
    } }))) throw apiError(503, 'STORAGE_CLEANUP_PENDING', 'Đã gỡ thiệp. Còn ảnh cần được dọn.');
    return { deleted: true };
  }

  private async lock(tx: Prisma.TransactionClient, userId: string, id: string) {
    const [row] = await tx.$queryRaw<{ content: Prisma.JsonValue }[]>`
      SELECT content FROM cards WHERE id = ${id}::uuid AND user_id = ${userId}::uuid FOR UPDATE
    `;
    return row;
  }

  private async owned(tx: Prisma.TransactionClient, userId: string, id: string) {
    if (!await this.lock(tx, userId, id)) throw notFound();
    return tx.card.findUniqueOrThrow({ where: { id } });
  }

  private merge(current: ChristmasContent, change?: ContentDto): ChristmasContent {
    if (!change) return current;
    const { musicKey, ...fields } = change;
    const supplied = Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined));
    const result = { ...current, ...supplied };
    if (musicKey === null) delete result.musicKey;
    if (musicKey !== undefined && musicKey !== null) {
      result.musicKey = musicKey;
    }
    return result;
  }

  private async validateMedia(tx: Prisma.TransactionClient, cardId: string, content: ChristmasContent) {
    const ids = mediaIds(content);
    if (ids.length && await tx.mediaAsset.count({
      where: { cardId, id: { in: ids }, status: MediaStatus.READY },
    }) !== ids.length) throw mediaUnavailable();
  }

  private requirePublishable(content: ChristmasContent) {
    if (!content.greetingTitle.trim() || !content.message.trim()) {
      throw apiError(409, 'CARD_INCOMPLETE', 'Điền tiêu đề và lời chúc trước khi xuất bản.');
    }
  }

  private async mediaView(media: MediaAsset) {
    const { id, originalFilename, mimeType, sizeBytes, status } = media;
    return {
      id, originalFilename, mimeType, sizeBytes, status,
      url: status === MediaStatus.READY ? await this.storage.signRead(media, false) : null,
    };
  }

  private async detail(card: CardWithMedia) {
    const content = readContent(card);
    const mediaAssets = await Promise.all(card.mediaAssets.map((asset) => this.mediaView(asset)));
    const urls = new Map(mediaAssets.flatMap(({ id, url }) => url ? [[id, url] as const] : []));
    return { ...summary(card), content, renderContent: await this.render(content, urls, false), mediaAssets };
  }

  musicOptions() {
    return this.music.options();
  }

  private async requireMusic(previous: string | undefined, next: string | undefined, reader: Pick<DatabaseService, 'musicLibraryTrack'>) {
    if (next && next !== previous && !await this.music.find(next, reader)) {
      throw apiError(400, 'VALIDATION_ERROR', 'Bản nhạc này chưa khả dụng.');
    }
  }

  private async render(content: ChristmasContent, urls: Map<string, string>, publicAccess: boolean) {
    const { coverPhotos, memories, musicKey, ...text } = content;
    const resolve = (photos: typeof coverPhotos) => photos.map((photo) => {
      const url = urls.get(photo.mediaId);
      if (!url) throw apiError(503, 'SERVICE_UNAVAILABLE', 'Ảnh của thiệp tạm thời không khả dụng.');
      return { ...photo, url };
    });
    const music = await this.music.find(musicKey);
    return {
      ...text, coverPhotos: resolve(coverPhotos), memories: resolve(memories),
      ...(music ? { musicUrl: await this.music.url(music, publicAccess) } : {}),
    };
  }
}
