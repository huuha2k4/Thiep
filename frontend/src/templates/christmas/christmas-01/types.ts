export type ChristmasSceneState =
  | 'tree-base'
  | 'tree-lighting'
  | 'star-glow'
  | 'full-tree-reveal'
  | 'title-reveal'
  | 'book-ready'
  | 'book-zoom'
  | 'book-opening'
  | 'letter-reading'
  | 'gallery'
  | 'memory-space';

export interface ChristmasPhotoItem {
  url: string;
  mobileUrl?: string;
  caption?: string;
}

export interface ChristmasCardContent {
  senderName: string;
  recipientName: string;
  greetingTitle: string;
  message: string;
  coverPhotos: ChristmasPhotoItem[];
  memories: ChristmasPhotoItem[];
  floatingMessages: string[];
  musicUrl?: string;
}

export interface CameraState {
  xPercent: number;
  yPercent: number;
  scale: number;
}

export interface TimelineMetrics {
  /** Normalized progress 0..1 of the spiral light traveling from base to star */
  spiralProgress: number;
  /** Normalized progress 0..1 of the tree illumination reveal (bottom to top) */
  treeRevealProgress: number;
  /** Normalized intensity 0..1 of the base glow before spiral ascends */
  baseGlowIntensity: number;
  /** Normalized intensity 0..1 of the topper star climax burst */
  starBurstProgress: number;
  /** Normalized 0..1 appearance of gift boxes under the tree */
  giftsReveal: number;
  /** Normalized 0..1 dimming/blurring of tree & gifts when zooming into the book */
  worldDimProgress: number;
  /** Unified camera transform state */
  camera: CameraState;
  /** Steady-state twinkle clock (seconds) */
  elapsedSeconds: number;
}
