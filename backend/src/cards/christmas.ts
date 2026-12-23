export const christmasKey = 'christmas-01';
export const christmasVersion = 1;
export const imageMimeTypes = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type ImageMimeType = typeof imageMimeTypes[number];

export const limits = {
  nameLength: 100, greetingTitleLength: 150, messageLength: 3000, coverPhotos: 2,
  memories: 10, floatingMessages: 20, floatingMessageLength: 150, captionLength: 150,
  imageBytes: 8 * 1024 * 1024,
};

export interface Photo {
  mediaId: string;
  caption?: string;
}

export interface ChristmasContent {
  senderName: string;
  recipientName: string;
  greetingTitle: string;
  message: string;
  coverPhotos: Photo[];
  memories: Photo[];
  floatingMessages: string[];
  musicKey?: string;
}

export const emptyContent: ChristmasContent = {
  senderName: '', recipientName: '', greetingTitle: '', message: '',
  coverPhotos: [], memories: [], floatingMessages: [],
};

export function serverImageBytes(vercel: boolean) {
  return vercel ? 4 * 1024 * 1024 : limits.imageBytes;
}

export function mediaIds(content: ChristmasContent) {
  return [...new Set([...content.coverPhotos, ...content.memories].map(({ mediaId }) => mediaId))];
}
