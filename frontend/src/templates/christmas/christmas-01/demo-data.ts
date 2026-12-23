import type { ChristmasCardContent } from './types';
import cover1Url from './assets/cover-1.webp';
import cover2Url from './assets/cover-2.webp';
import memory1Url from './assets/memory-1.webp';
import memory2Url from './assets/memory-2.webp';
import memory3Url from './assets/memory-3.webp';
import memory4Url from './assets/memory-4.webp';
import memory5Url from './assets/memory-5.webp';
import memory6Url from './assets/memory-6.webp';
import memory1MobileUrl from './assets/memory-1-mobile.webp';
import memory2MobileUrl from './assets/memory-2-mobile.webp';
import memory3MobileUrl from './assets/memory-3-mobile.webp';
import memory4MobileUrl from './assets/memory-4-mobile.webp';
import memory5MobileUrl from './assets/memory-5-mobile.webp';
import memory6MobileUrl from './assets/memory-6-mobile.webp';
import christmasWaltzUrl from './assets/christmas-waltz.mp3';
import { sampleGreetingTitle, sampleGreetingMessage } from './sample-greeting';

export const christmasDemoData: ChristmasCardContent = {
  senderName: 'Minh Quân',
  recipientName: 'Thảo Vy',
  greetingTitle: sampleGreetingTitle,
  message: sampleGreetingMessage,
  coverPhotos: [
    {
      url: cover1Url,
      caption: 'Đêm Noel đầu tiên bên ánh đèn thông ấm',
    },
    {
      url: cover2Url,
      caption: 'Hai tách cacao nóng giữa trời se lạnh',
    },
  ],
  memories: [
    {
      url: memory1Url,
      mobileUrl: memory1MobileUrl,
      caption: 'Cùng nhau treo quả châu vàng lên cành thông',
    },
    {
      url: memory2Url,
      mobileUrl: memory2MobileUrl,
      caption: 'Dạo phố dưới dải đèn mùa lễ hội',
    },
    {
      url: memory3Url,
      mobileUrl: memory3MobileUrl,
      caption: 'Bữa tối đêm Giáng sinh bên ánh nến',
    },
    {
      url: memory4Url,
      mobileUrl: memory4MobileUrl,
      caption: 'Tự tay gói từng món quà nhỏ xinh',
    },
    {
      url: memory5Url,
      mobileUrl: memory5MobileUrl,
      caption: 'Góc phòng ấm áp bên lò sưởi đêm đông',
    },
    {
      url: memory6Url,
      mobileUrl: memory6MobileUrl,
      caption: 'Quán quen sáng đèn qua ô cửa tuyết rơi',
    },
  ],
  floatingMessages: [
    'Giáng sinh an lành và thật nhiều niềm vui nhé',
    'Cảm ơn vì một năm thật đẹp bên nhau',
    'Chúc mọi điều ước đêm nay đều thành sự thật',
    'Ấm áp trong từng khoảnh khắc mùa đông',
    'Merry Christmas · Yêu thương trọn vẹn',
    'Mỗi kỷ niệm bên nhau đều lấp lánh như ánh sao',
  ],
  musicUrl: christmasWaltzUrl,
};
