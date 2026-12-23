import { authApi, privateApi } from './api';
import type { MusicOption } from './music';
import type { ApiResponse } from '../types/auth';
import type { ChristmasCardContent, ChristmasPhotoItem } from '../templates/christmas/christmas-01/types';

export type CardStatus = 'DRAFT' | 'PUBLISHED';

export interface TemplateLimits {
  nameLength: number;
  greetingTitleLength: number;
  messageLength: number;
  coverPhotos: number;
  memories: number;
  floatingMessages: number;
  floatingMessageLength: number;
  captionLength: number;
  imageBytes: number;
  serverImageBytes?: number;
}

export interface TemplateMetadata {
  key: string;
  version: number;
  name: string;
  description: string;
  limits: TemplateLimits;
  musicOptions: MusicOption[];
}

export interface CardPhotoRef {
  mediaId: string;
  caption?: string;
}

export interface CardRawContent {
  senderName: string;
  recipientName: string;
  greetingTitle: string;
  message: string;
  coverPhotos: CardPhotoRef[];
  memories: CardPhotoRef[];
  floatingMessages: string[];
  musicKey?: string;
}

export interface CardMediaAsset {
  id: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  status: 'PENDING' | 'READY';
  url: string | null;
}

export interface CardSummary {
  id: string;
  templateKey: string;
  templateVersion: number;
  title: string;
  slug: string;
  status: CardStatus;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CardDetail extends CardSummary {
  content: CardRawContent;
  renderContent: {
    senderName: string;
    recipientName: string;
    greetingTitle: string;
    message: string;
    coverPhotos: Array<CardPhotoRef & { url: string }>;
    memories: Array<CardPhotoRef & { url: string }>;
    floatingMessages: string[];
    musicUrl?: string;
  };
  mediaAssets: CardMediaAsset[];
}

export interface PublicCardResponse {
  templateKey: string;
  templateVersion: number;
  slug: string;
  content: ChristmasCardContent & {
    coverPhotos: Array<ChristmasPhotoItem & { mediaId?: string }>;
    memories: Array<ChristmasPhotoItem & { mediaId?: string }>;
  };
}

export interface CardContentInput {
  senderName?: string;
  recipientName?: string;
  greetingTitle?: string;
  message?: string;
  coverPhotos?: CardPhotoRef[];
  memories?: CardPhotoRef[];
  floatingMessages?: string[];
  musicKey?: string | null;
}

export async function getTemplateMetadata(key = 'christmas-01'): Promise<TemplateMetadata> {
  const { data } = await authApi.get<ApiResponse<TemplateMetadata>>(`/templates/${encodeURIComponent(key)}`);
  return data.data;
}

export async function listCards(limit = 20, offset = 0): Promise<{
  items: CardSummary[];
  total: number;
  limit: number;
  offset: number;
}> {
  const { data } = await privateApi.get<ApiResponse<{
    items: CardSummary[];
    total: number;
    limit: number;
    offset: number;
  }>>('/cards', { params: { limit, offset } });
  return data.data;
}

export async function getCard(id: string): Promise<CardDetail> {
  const { data } = await privateApi.get<ApiResponse<CardDetail>>(`/cards/${encodeURIComponent(id)}`);
  return data.data;
}

export async function createCard(input: {
  templateKey: 'christmas-01';
  title?: string;
  content?: CardContentInput;
}): Promise<CardDetail> {
  const { data } = await privateApi.post<ApiResponse<CardDetail>>('/cards', input);
  return data.data;
}

export async function updateCard(
  id: string,
  input: { title?: string; content?: CardContentInput },
): Promise<CardDetail> {
  const { data } = await privateApi.patch<ApiResponse<CardDetail>>(`/cards/${encodeURIComponent(id)}`, input);
  return data.data;
}

export async function deleteCard(id: string): Promise<{ deleted: boolean }> {
  const { data } = await privateApi.delete<ApiResponse<{ deleted: boolean }>>(`/cards/${encodeURIComponent(id)}`);
  return data.data;
}

export async function publishCard(id: string): Promise<CardDetail> {
  const { data } = await privateApi.post<ApiResponse<CardDetail>>(`/cards/${encodeURIComponent(id)}/publish`);
  return data.data;
}

export async function unpublishCard(id: string): Promise<CardDetail> {
  const { data } = await privateApi.post<ApiResponse<CardDetail>>(`/cards/${encodeURIComponent(id)}/unpublish`);
  return data.data;
}

export async function uploadCardImage(cardId: string, file: File): Promise<CardMediaAsset> {
  const ext = file.name.split('.').pop()?.toLowerCase();
  const mimeType = file.type || (ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg');
  const filename = file.name || 'photo.jpg';
  const form = new FormData();
  form.append('file', file.type ? file : file.slice(0, file.size, mimeType), filename);
  form.append('originalFilename', filename);
  const { data } = await privateApi.post<ApiResponse<CardMediaAsset>>(
    `/cards/${encodeURIComponent(cardId)}/media`, form, { timeout: 30_000 },
  );
  return data.data;
}

export async function deleteCardMedia(cardId: string, mediaId: string): Promise<void> {
  await privateApi.delete(`/cards/${encodeURIComponent(cardId)}/media/${encodeURIComponent(mediaId)}`);
}

export async function getPublicCard(slug: string): Promise<PublicCardResponse> {
  const { data } = await authApi.get<ApiResponse<PublicCardResponse>>(`/public/cards/${encodeURIComponent(slug)}`);
  return data.data;
}
