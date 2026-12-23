export interface ChristmasNeonContent {
  recipientLine: string;
  greetingTitle: string;
  messageLines: string[];
  giftWishes: string[];
  musicUrl?: string;
}

export type ChristmasNeonShare = Omit<ChristmasNeonContent, 'musicUrl'> & { musicKey?: string };
