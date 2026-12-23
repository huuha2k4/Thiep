# Audit hiệu năng mobile Phase 2

**CONDITIONAL PASS cho các kiểm thử cục bộ.** Tiêu chí 50–60 FPS trên thiết bị đủ khả năng và khoảng 30 FPS trên thiết bị yếu còn chờ đo trực tiếp trên điện thoại. Các số đo Chrome dưới đây dùng để so sánh công việc dựng hình trong cùng môi trường lab.

## Build production đang phục vụ

- `main` trên GitHub trỏ tới `44fc9ad6fbe9c296e8099e50f7df63e2120c6907` (`Optimize mobile performance`). Link thiệp production trả `200` từ Vercel. HTML tải `index-Chmvba57.js`. Chuỗi import thực tế đi qua `PublicCardView-CoVf_axe.js`, `ChristmasTemplate-DUiEfg27.js`, rồi tới `FloatingMemories-CkBow_yn.js` khi vào màn 3D. Cả bốn file và ảnh hero mobile khớp SHA-256 với artifact Phase 1 đã đo. Đủ bằng chứng để xác nhận các tối ưu frontend Phase 1 đã được phục vụ cho link này.
- Health API cùng domain trả `200`. Header đi qua Vercel và có hop `sin1`. Health hiện không trả revision. Exact SHA trong metadata deployment và trạng thái một VPS riêng còn thiếu thông tin xác thực hoặc địa chỉ. [Đối chiếu revision deployment trên Vercel](https://vercel.com/docs/cli/inspect)
- Thiệp người dùng gửi dùng mẫu `christmas-01`, có 15 lời chúc, không có ảnh trang trái hoặc album. Suite có thêm kịch bản thiệp trống ảnh, đi thẳng từ sổ sang 3D, để tái hiện đúng luồng này bằng dữ liệu kiểm thử.

## Tối ưu dựng hình

- Canvas lấy kích thước layout, giới hạn cả DPR và tổng số pixel của từng backing store. Camera vẫn zoom bằng transform. Mốc và thời lượng GSAP giữ nguyên. Nhịp camera cập nhật theo thời gian hiển thị, tách khỏi nhịp cập nhật đèn và hạt trang trí.
- Hai lớp dây sáng dùng tối đa 5, 7 hoặc 10 nhóm nét theo mức chất lượng. Mỗi nhóm vẽ lõi và quầng trong hai thao tác. Đầu dây và bóng đèn dùng sprite tái sử dụng. Camera zoom vào sổ dùng opacity để làm tối cây. HIGH áp dụng blur nhẹ sau khi camera đã dừng. Quầng gradient, dây sáng, sao và các đèn chính vẫn hiện ở cả ba mức.
- Tuyết giữ các hạt đã tạo khi đổi mức. Tia vàng đã hết tuổi thọ được đưa về pool. Khi dừng ở trang lời chúc, đồng hồ trang trí của cây dừng. Album và 3D có vòng vẽ riêng và giải phóng listener, texture, material và context khi rời màn.
- 3D dùng chung một texture cho mỗi nội dung lời chúc, với màu ở material. Giảm số sprite trang trí theo tải, luôn dành chỗ cho từng lời chúc và ảnh riêng. Lúc cần tải hoặc chuẩn bị WebGL, màn 3D có trạng thái hiển thị và nút quay lại. LOW dàn lịch vẽ 3D quanh khoảng 30 ms mỗi lần, dùng thời gian đã trôi thực tế để tính vị trí.

| Mức | DPR mobile tối đa | Pixel tối đa mỗi canvas | Mật độ hạt so với HIGH | Cập nhật trang trí tối đa theo khoảng thời gian |
| --- | ---: | ---: | ---: | ---: |
| LOW | 0,90 | 480.000 | 50% | 48 ms |
| MEDIUM | 1,05 | 770.000 | 76% | 33 ms |
| HIGH | 1,25 | 1.600.000 | 100% | 24 ms |

Mỗi thiệp bắt đầu ở MEDIUM. Bộ điều khiển đo rAF trong cửa sổ khoảng 950 ms, hạ mức khi thời gian khung hình trung bình từ 23,5 ms hoặc ít nhất 25% khung vượt 25 ms. Tăng mức sau bốn cửa sổ tốt liên tiếp và có khoảng chờ giữa các lần đổi. Khi tab ẩn hoặc hệ thống yêu cầu giảm chuyển động, bộ lấy mẫu dừng. Loại màn hình chỉ dùng để chọn giới hạn DPR. Quyết định đổi mức dùng thời gian khung hình quan sát được.

## Phương pháp đo

- Before là Phase 1 từ `44fc9ad`, bổ sung thuộc tính đánh dấu cảnh để lấy mẫu. After dùng chính fixture, viewport và script đo. Chrome trên Windows dùng cấu hình Pixel 7 và CPU 2× cho bộ ba vòng có album. Kịch bản tương ứng link production chạy một vòng mỗi build ở CPU 4×, với 15 lời chúc và không ảnh.
- FPS và P50/P95/P99 lấy từ khoảng cách giữa callback `requestAnimationFrame`. FPS thấp nhất là nghịch đảo khoảng callback dài nhất trong cảnh. Dropped frames là ước tính số nhịp bỏ lỡ so với 60 Hz từ các khoảng này. GPU 3D lấy từ Windows theo PID của tiến trình GPU Chrome. Raster và compositing lấy từ Chrome trace, có thể cộng thời gian làm việc của nhiều luồng.
- Long task dùng ngưỡng 50 ms. Blocking là tổng phần vượt 50 ms trong cùng cửa sổ. Số Canvas, WebGL và DOM đếm ở ranh giới cảnh. Draw call được ghi bằng các hàm WebGL draw. JS heap lấy sau khi gọi GC tại cùng điểm trở về cây; ba vòng tìm dấu hiệu giữ tài nguyên, chưa đủ để loại trừ mọi dạng rò rỉ.
- Cây sáng từ dưới lên và camera đi lên cùng chạy trong tween 5 giây hiện tại. Bảng dùng chung một hàng cho phần đồng thời này. Đo riêng đoạn camera chốt vị trí ở ngôi sao cùng với quầng sao, rồi đoạn kéo ra toàn cảnh.

## Before/After theo cảnh có album

FPS trung bình, số nhịp bỏ lỡ và frame time là trung vị của ba vòng. Cột FPS thấp nhất lấy khung hình chậm nhất trong cả ba vòng. Các ô ghi Before → After.

| Cảnh | FPS trung bình | FPS thấp nhất tức thời | Nhịp bỏ lỡ ước tính | P50/P95/P99 (ms) |
| --- | ---: | ---: | ---: | ---: |
| Thắp cây và camera đi lên | 35,7 → 56,8 | 8,6 → 19,9 | 134 → 18 | 16,8/50,1/66,7 → 16,7/33,3/33,4 |
| Chốt zoom ngôi sao | 60 → 60 | 58,8 → 58,8 | 0 → 0 | 16,7/16,8/17 → 16,7/16,8/17 |
| Camera về toàn cây | 60 → 60 | 58,8 → 15 | 0 → 0 | 16,7/16,8/16,9 → 16,7/16,9/16,9 |
| Đèn nhấp nháy | 60 → 60 | 15 → 29,9 | 0 → 0 | 16,7/16,8/16,9 → 16,7/16,8/16,9 |
| Hiện chữ Merry Christmas | 60 → 60 | 20 → 58,8 | 0 → 0 | 16,7/16,8/16,9 → 16,7/16,8/17 |
| Zoom vào sổ | 57,3 → 60 | 15 → 15 | 3 → 0 | 16,7/16,9/50 → 16,7/17/17,3 |
| Mở sổ | 60 → 60 | 29,9 → 29,9 | 0 → 0 | 16,7/16,8/16,9 → 16,7/16,8/17 |
| Album | 60 → 60 | 15 → 29,9 | 0 → 0 | 16,7/16,8/16,9 → 16,7/16,8/16,9 |
| Chữ rơi 3D | 53 → 55,5 | 5,4 → 5,4 | 18 → 11 | 16,7/16,9/100,1 → 16,7/16,9/50 |

Cảnh thắp cây cải thiện rõ nhất, còn tải GPU 3D của Chrome ở cảnh đó tăng từ 33,2% lên 45,5% trong lúc số khung hình thực hiện được tăng. Cảnh kéo camera về toàn cây vẫn có một khoảng callback dài ở bản After. Lúc vào 3D vẫn có khoảng callback xấu nhất khoảng 185 ms. Cả hai điểm cần xác minh thêm trên điện thoại.

### Main thread, raster và compositor

Các số thời gian tính bằng ms. Tải GPU là phần trăm engine 3D của Chrome trên GPU Intel UHD của máy đo. Raster và composite là thời lượng các tác vụ được Chrome ghi trong trace, có thể cộng dồn trên nhiều luồng.

| Cảnh | Long task | Blocking | Main thread | Raster | Composite | GPU 3D (%) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Thắp cây và camera đi lên | 0 → 0 | 0 → 0 | 2.009 → 1.834 | 93,4 → 121,3 | 636,3 → 668 | 33,2 → 45,5 |
| Chốt zoom ngôi sao | 0 → 0 | 0 → 0 | 642,3 → 485,8 | 0,2 → 0,8 | 227,6 → 153,8 | 25,9 → 21,9 |
| Camera về toàn cây | 0 → 0 | 0 → 0 | 645,5 → 624,9 | 7,8 → 15,1 | 271,9 → 229,9 | 24,7 → 20,9 |
| Đèn nhấp nháy | 0 → 0 | 0 → 0 | 570,8 → 324,6 | 3,7 → 3,2 | 221,6 → 128,5 | 20,6 → 15,7 |
| Hiện chữ Merry Christmas | 0 → 0 | 0 → 0 | 465,2 → 310,5 | 5,4 → 4 | 171,7 → 107,9 | 24,5 → 21,4 |
| Zoom vào sổ | 0 → 0 | 0 → 0 | 558,7 → 466,6 | 18,7 → 14 | 245,1 → 207,2 | 32,8 → 24 |
| Mở sổ | 0 → 0 | 0 → 0 | 412 → 307,3 | 2,7 → 3 | 213,3 → 168,1 | 27,9 → 23,8 |
| Album | 1 → 0 | 4 → 0 | 555,5 → 304,3 | 3,1 → 2,4 | 293,9 → 136,5 | 21 → 18,3 |
| Chữ rơi 3D | 1 → 0 | 0 → 0 | 962,5 → 745,9 | 2 → 1,4 | 451,2 → 333,5 | 26,2 → 19,2 |

### Canvas, DOM và WebGL

Số đo ở ranh giới cảnh, lấy trung vị của ba vòng. Draw call WebGL tính trung bình trên mỗi nhịp rAF trong cảnh 3D.

| Cảnh | Canvas | DOM nodes | Canvas backing store (triệu pixel) | Draw call WebGL/nhịp |
| --- | ---: | ---: | ---: | ---: |
| Thắp cây và camera đi lên | 5 → 5 | 104 → 104 | 2,01 → 2,01 | 0 → 0 |
| Chốt zoom ngôi sao | 5 → 5 | 93 → 93 | 2,01 → 2,01 | 0 → 0 |
| Camera về toàn cây | 5 → 5 | 93 → 93 | 2,01 → 2,01 | 0 → 0 |
| Đèn nhấp nháy | 5 → 5 | 104 → 104 | 2,01 → 2,01 | 0 → 0 |
| Hiện chữ Merry Christmas | 5 → 5 | 104 → 104 | 2,01 → 2,01 | 0 → 0 |
| Zoom vào sổ | 5 → 5 | 155 → 155 | 2,01 → 2,01 | 0 → 0 |
| Mở sổ | 5 → 5 | 155 → 155 | 2,01 → 2,01 | 0 → 0 |
| Album | 5 → 4 | 147 → 147 | 2,01 → 1,47 | 0 → 0 |
| Chữ rơi 3D | 5 → 4 | 147 → 147 | 2,01 → 1,47 | 129,3 → 97,2 |

Mỗi lần vào 3D tạo đúng một context. Cả ba vòng trước và sau đều ghi nhận context bị giải phóng khi rời 3D. Sau mỗi vòng, DOM trở về 146 node và 0 canvas WebGL đang gắn. JS heap sau GC lần lượt là **6,51 / 6,97 / 7,11 MB** trước và **6,65 / 7,06 / 7,19 MB** sau. Heap tăng nhẹ ở cả hai bản. Phép thử ba vòng chưa đủ để kết luận về rò rỉ JS dài hạn.

## Luồng không ảnh như thiệp production

Một lượt mỗi bản ở CPU 4×. Thiệp đi thẳng từ trang lời chúc đến 3D khi bấm nút. Cả hai bản đều hoàn thành luồng và trở về cây. Bảng ghi Before → After.

| Cảnh | FPS trung bình | Frame P95 (ms) | Frame P99 (ms) | Nhịp bỏ lỡ ước tính | Blocking (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Thắp cây và camera đi lên | 44,5 → 56,2 | 50 → 33,2 | 66,7 → 33,5 | 85 → 21 | 30 → 0 |
| Chốt zoom ngôi sao | 59,3 → 60 | 16,8 → 16,9 | 33,3 → 17 | 1 → 0 | 0 → 0 |
| Camera về toàn cây | 59,4 → 60 | 16,8 → 16,8 | 16,9 → 16,8 | 1 → 0 | 0 → 0 |
| Đèn nhấp nháy | 57,2 → 58,4 | 16,8 → 16,8 | 33,4 → 33,3 | 6 → 3 | 0 → 0 |
| Hiện chữ Merry Christmas | 59 → 58 | 16,8 → 16,9 | 33,4 → 33,5 | 1 → 2 | 32 → 0 |
| Zoom vào sổ | 48,3 → 55,6 | 49,7 → 33,1 | 50 → 50,1 | 13 → 5 | 32 → 28 |
| Mở sổ | 54,3 → 54,2 | 33,3 → 33,4 | 83,5 → 66,7 | 6 → 6 | 0 → 0 |
| Chữ rơi 3D | 49,3 → 56,3 | 33,3 → 16,8 | 50 → 83,4 | 28 → 9 | 211 → 68 |

3D vẫn có hai long task trong lượt CPU 4×. P95 cải thiện và blocking giảm, còn P99 tăng. Lượt này bộ điều khiển chuyển MEDIUM → HIGH trong cảnh thắp cây khi các cửa sổ frame ổn định. Regression test xác minh hạ xuống LOW dưới frame chậm kéo dài, hồi phục qua MEDIUM rồi HIGH, và loại dữ liệu thời gian lúc tab ẩn khỏi quá trình đánh giá.

Build, lint, typecheck và ba regression test Adaptive Quality hoàn tất. Chưa có trace trên điện thoại thật. Chưa commit, push hoặc deploy Phase 2.

## Dữ liệu đo

- [Before có album](../.artifacts/christmas-phase2-baseline.json) · [After có album](../.artifacts/christmas-phase2-verified-full.json)
- [Before không ảnh, CPU 4×](../.artifacts/christmas-phase2-no-album-before.json) · [After không ảnh, CPU 4×](../.artifacts/christmas-phase2-verified-no-album.json)
- [Script đo theo cảnh](../frontend/test/christmas-rendering.mjs) · [Regression test Adaptive Quality](../frontend/test/christmas-quality.test.mjs)

## Chạy lại trên điện thoại Android

Kết nối thiết bị đã bật USB debugging và mở Chrome. Chạy ở thư mục gốc của repo, dùng cùng một fixture trước và sau, cùng tần số quét thực tế và ghi riêng model máy, phiên bản Chrome, trạng thái sạc và nhiệt độ thiết bị lúc đo. [Chrome DevTools Remote Debugging](https://developer.chrome.com/docs/devtools/remote-debugging/)

```powershell
adb reverse tcp:4176 tcp:4176
adb forward tcp:9222 localabstract:chrome_devtools_remote
$env:CHRISTMAS_CDP='http://127.0.0.1:9222'
$env:CHRISTMAS_ORIGIN='http://127.0.0.1:4176'
$env:CHRISTMAS_PORT='4176'
$env:CHRISTMAS_REFRESH_HZ='60'
node frontend/test/christmas-rendering.mjs .artifacts/christmas-phase2-before .artifacts/christmas-phone-before.json
node frontend/test/christmas-rendering.mjs .artifacts/christmas-phase2-verified .artifacts/christmas-phone-after.json
```

Kịch bản giống thiệp production dùng thêm `CHRISTMAS_NO_ALBUM=1`. Với iPhone, đặt `CHRISTMAS_SERVE_ONLY=1`, `CHRISTMAS_BIND=0.0.0.0` và chạy lần lượt hai lệnh Node ở trên trong mạng thử nghiệm nội bộ. Mở `/c/rendering-lab` qua địa chỉ LAN của máy chạy fixture. Dùng Safari Web Inspector trên máy Mac, mở tab Timelines và ghi từ lúc cây bắt đầu sáng đến khi quay về cây sau màn 3D. Ghi ít nhất ba lượt trên mỗi thiết bị mục tiêu. [Bật Web Inspector trên iOS](https://webkit.org/web-inspector/enabling-web-inspector/) · [Đo khung hình trong Timelines](https://webkit.org/web-inspector/timelines-tab/)
