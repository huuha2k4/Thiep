import { DeleteObjectsCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import sharp from 'sharp';
import type { Environment } from '../common/environment';
import { apiError } from '../common/http';
import { limits, type ImageMimeType } from './christmas';

export const uploadSeconds = 300;
const maxPixels = 20_000_000;
const storageUnavailable = () => apiError(503, 'STORAGE_UNAVAILABLE', 'Kho lưu trữ ảnh tạm thời không khả dụng.');
const invalidImage = () => apiError(422, 'INVALID_IMAGE', 'Ảnh không hợp lệ hoặc không khớp với tệp đã khai báo.');
export const extension: Record<ImageMimeType, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

type UploadObject = { objectKey: string; mimeType: string; sizeBytes: number; createdAt: Date };

function imageFormat(bytes: Buffer) {
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'jpeg';
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'png';
  if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return undefined;
}

@Injectable()
export class StorageService implements OnModuleDestroy {
  private readonly client?: S3Client;
  private readonly bucket: string;

  constructor(config: ConfigService<Environment, true>) {
    const settings = config.get('storage', { infer: true });
    this.bucket = settings.bucket;
    if (settings.accessKeyId && settings.secretAccessKey && settings.endpoint) {
      this.client = new S3Client({
        endpoint: settings.endpoint, region: settings.region,
        credentials: { accessKeyId: settings.accessKeyId, secretAccessKey: settings.secretAccessKey },
        maxAttempts: 2, requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED',
      });
    }
  }

  onModuleDestroy() {
    this.client?.destroy();
  }

  requireClient() {
    if (!this.client) throw storageUnavailable();
    return this.client;
  }

  async signUpload(media: UploadObject) {
    const client = this.requireClient();
    const expiresAt = new Date(Math.floor(media.createdAt.getTime() / 1000) * 1000 + uploadSeconds * 1000);
    if (expiresAt.getTime() <= Date.now()) {
      throw apiError(409, 'UPLOAD_EXPIRED', 'Yêu cầu upload đã hết hạn. Vui lòng tạo yêu cầu mới.');
    }
    try {
      const url = await getSignedUrl(client, new PutObjectCommand({
        Bucket: this.bucket, Key: media.objectKey, ContentType: media.mimeType,
        ContentLength: media.sizeBytes, IfNoneMatch: '*',
      }), {
        expiresIn: uploadSeconds, signingDate: media.createdAt,
        signableHeaders: new Set(['content-type', 'content-length', 'if-none-match']),
      });
      return { method: 'PUT', url, headers: { 'Content-Type': media.mimeType, 'If-None-Match': '*' }, expiresAt };
    } catch {
      throw storageUnavailable();
    }
  }

  async signRead(media: { objectKey: string; mimeType: string }, publicAccess: boolean) {
    const client = this.requireClient();
    try {
      return await getSignedUrl(client, new GetObjectCommand({
        Bucket: this.bucket, Key: media.objectKey, ResponseContentType: media.mimeType,
        ResponseCacheControl: 'private, no-store', ResponseContentDisposition: 'inline',
      }), { expiresIn: publicAccess ? 300 : 900 });
    } catch {
      throw storageUnavailable();
    }
  }

  async put(media: Pick<UploadObject, 'objectKey' | 'mimeType'>, bytes: Buffer) {
    const client = this.requireClient();
    try {
      await client.send(new PutObjectCommand({
        Bucket: this.bucket, Key: media.objectKey, Body: bytes, ContentType: media.mimeType,
        ContentLength: bytes.length, IfNoneMatch: '*',
      }), { abortSignal: AbortSignal.timeout(20_000) });
    } catch {
      throw storageUnavailable();
    }
  }

  async inspect(media: UploadObject) {
    const client = this.requireClient();
    let result;
    try {
      result = await client.send(new GetObjectCommand({
        Bucket: this.bucket, Key: media.objectKey,
      }), { abortSignal: AbortSignal.timeout(12_000) });
    } catch (error) {
      if (error && typeof error === 'object' && '$metadata' in error &&
          (error.$metadata as { httpStatusCode?: number })?.httpStatusCode === 404) {
        throw apiError(409, 'UPLOAD_MISSING', 'Chưa tìm thấy ảnh đã upload.');
      }
      throw storageUnavailable();
    }
    if (!result.Body || result.ContentLength !== media.sizeBytes || result.ContentType !== media.mimeType) {
      (result.Body as { destroy?: () => void } | undefined)?.destroy?.();
      throw invalidImage();
    }

    const chunks: Buffer[] = [];
    let size = 0;
    const stream = result.Body as AsyncIterable<Uint8Array> & { destroy?: () => void };
    try {
      for await (const chunk of stream) {
        size += chunk.length;
        if (size > limits.imageBytes || size > media.sizeBytes) break;
        chunks.push(Buffer.from(chunk));
      }
    } catch {
      throw storageUnavailable();
    } finally {
      stream.destroy?.();
    }
    if (size !== media.sizeBytes) throw invalidImage();
    await this.validateImage(Buffer.concat(chunks, size), media.mimeType);
  }

  async validateImage(bytes: Buffer, mimeType: string) {
    const format = imageFormat(bytes);
    if (!format || 'image/' + format !== mimeType) throw invalidImage();

    try {
      const image = sharp(bytes, { limitInputPixels: maxPixels, failOn: 'warning', animated: true });
      const metadata = await image.metadata();
      if (metadata.format !== format || !metadata.width || !metadata.height || metadata.width * metadata.height > maxPixels) {
        throw invalidImage();
      }
      await image.stats();
    } catch {
      throw invalidImage();
    }
  }

  async normalizeAvatar(bytes: Buffer, mimeType: string) {
    const format = imageFormat(bytes);
    if (!format || 'image/' + format !== mimeType) throw invalidImage();
    try {
      return await sharp(bytes, { limitInputPixels: maxPixels, failOn: 'warning' })
        .autoOrient()
        .resize(512, 512, { fit: 'cover', withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer();
    } catch {
      throw invalidImage();
    }
  }

  async deleteObjects(keys: string[]) {
    const client = this.requireClient();
    const result = await client.send(new DeleteObjectsCommand({
      Bucket: this.bucket, Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true },
    }), { abortSignal: AbortSignal.timeout(12_000) });
    return new Set((result.Errors ?? []).filter(({ Code }) => Code !== 'NoSuchKey').map(({ Key }) => Key));
  }
}
