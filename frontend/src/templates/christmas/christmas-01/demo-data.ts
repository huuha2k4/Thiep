import type { ChristmasCardContent } from './types';
import cover1Url from './assets/cover-1.webp';
import cover2Url from './assets/cover-2.webp';
import memory1Url from './assets/memory-1.webp';
import memory2Url from './assets/memory-2.webp';
import memory3Url from './assets/memory-3.webp';
import memory4Url from './assets/memory-4.webp';
import memory5Url from './assets/memory-5.webp';
import memory6Url from './assets/memory-6.webp';
import christmasWaltzUrl from './assets/christmas-waltz.wav';

export const christmasDemoData: ChristmasCardContent = {
  senderName: 'Minh Quân',
  recipientName: 'Thảo Vy',
  greetingTitle: 'Giáng Sinh An Lành',
  message:
    'Một năm nữa lại khép lại giữa những ánh đèn vàng ấm áp và tiếng chuông ngân vang đêm đông.\n\nCảm ơn em vì đã luôn ở bên, cùng anh đi qua những ngày bình yên nhất cũng như những khoảnh khắc rực rỡ nhất. Mong rằng mùa Giáng sinh năm nay sẽ mang đến cho em thật nhiều niềm vui dịu dàng, sức khỏe và những điều ước sớm thành hiện thực.\n\nChúc em một đêm Giáng sinh thật ấm áp, trọn vẹn yêu thương.',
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
      caption: 'Cùng nhau treo quả châu vàng lên cành thông',
    },
    {
      url: memory2Url,
      caption: 'Dạo phố dưới dải đèn mùa lễ hội',
    },
    {
      url: memory3Url,
      caption: 'Bữa tối đêm Giáng sinh bên ánh nến',
    },
    {
      url: memory4Url,
      caption: 'Tự tay gói từng món quà nhỏ xinh',
    },
    {
      url: memory5Url,
      caption: 'Góc phòng ấm áp bên lò sưởi đêm đông',
    },
    {
      url: memory6Url,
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
