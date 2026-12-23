# Audit hiệu năng mobile của Thiep

Đường cơ sở được đo từ bản build sản xuất trước khi sửa. Bản tối ưu được build riêng và chạy cùng dữ liệu thiệp, cấu hình trình duyệt và máy đo. Chưa commit hoặc deploy.

## Phương pháp

- Lighthouse Mobile trên Chrome cho landing, đăng nhập, dashboard, trình tạo thiệp giấy và link thiệp công khai. Mỗi ô là một lần chạy có ghi báo cáo JSON.
- Chrome trên Windows, cấu hình Pixel 7. Lượt cold dùng context mới. Lượt warm quay lại cùng URL trong cùng context. Đo điều hướng ở CPU 4×, 200 KiB/s tải xuống và 100 ms độ trễ mô phỏng. Đo hiệu ứng ở CPU 2× để tách công việc vẽ khỏi thời gian truyền tài nguyên. FPS là nhịp `requestAnimationFrame` quan sát được và frame p95 là khoảng cách giữa hai callback ở phân vị 95.
- Fixture HTTP phục vụ API với độ trễ chủ động khoảng 180 ms. HTML, ảnh và nhạc được lấy từ bản build thực. Mốc giao diện là lúc thành phần chính của màn hình trở nên khả dụng. Bộ đếm byte là `ResourceTiming.transferSize` trong cửa sổ đo, bao gồm header và chỉ tính request đã hoàn thành. Máy chủ lab gửi JS/CSS không nén.
- Long task dùng ngưỡng 50 ms. TBT trong bảng Lighthouse lấy trực tiếp từ Lighthouse. Độ trễ tương tác trong các bước hiệu ứng lấy từ Event Timing của các lần chạm đã thực hiện. INP thực địa p75 cần dữ liệu người dùng trên bản triển khai và chưa có trong audit này. [Tài liệu INP](https://developer.chrome.com/blog/inp-tools-2022)
- CPU là `TaskDuration` của main thread từ lúc bắt đầu thao tác đến hết cửa sổ lấy mẫu. Heap là JS heap cuối cửa sổ, chưa gồm GPU texture. Tổng pixel là tổng kích thước backing store của canvas còn gắn trong DOM tại thời điểm đo.

## Nguyên nhân và thay đổi

- Trình tạo thiệp giấy đã tải bộ dựng thiệp và Three.js trước khi người dùng xem thử. Link công khai cũng đưa Three.js vào đường tải đầu tiên. Hai trình tạo nay tải bộ dựng khi bấm xem thử. Album có chunk riêng. Three.js chỉ tải sau khi chuyển vào không gian chữ bay.
- Canvas đèn cây và hai lớp xoắn dùng kích thước đã bị phóng bởi camera. Khi camera zoom, số pixel của backing store tăng dù kích thước CSS của canvas giữ nguyên. Canvas nay dùng kích thước layout, giới hạn DPR mobile, ghi nhớ các điểm đường xoắn và tái sử dụng sprite phát sáng. Hai lớp xoắn chỉ vẽ lại khi đường sáng tiến lên hoặc khi khung đổi kích thước.
- Cây, tuyết ở nền và tuyết trong album từng cùng cập nhật phía sau màn 3D. Khi chuyển cảnh, đồng hồ của cây và hai lớp tuyết ngoài album dừng. Màn đang hiện tự quản lý vòng vẽ. Các vòng vẽ dừng khi tab ẩn, tiếp tục khi hiện. Màn 3D hủy vòng vẽ, listener, texture, material và giải phóng context khi quay lại. Geometry sprite dùng chung của Three.js do renderer quản lý.
- Giữ nguyên trình tự thắp sáng, mở sổ, album và chữ bay. Giảm mật độ hạt theo thiết bị, dùng một texture chữ cho ba màu, hạ độ phân giải texture ảnh trên mobile và giảm blur của một số nút phủ. Các hiệu ứng động tiếp tục chạy trên màn hình đang hiển thị.
- Ảnh mẫu JPG có WebP nhiều kích thước. Cây và quà có WebP mobile giữ alpha. Album mẫu có ảnh mobile và ảnh xem toàn màn hình vẫn dùng bản gốc. Không tìm thấy PNG tĩnh trong `frontend/src` để chuyển đổi. Ảnh tải lên bởi người dùng vẫn theo luồng hiện tại. Bản nhạc mẫu cùng nội dung giảm từ 1.134.044 byte WAV xuống 146.449 byte MP3. Các mẫu chưa mở không yêu cầu nhạc.
- Dashboard dùng hồ sơ đã trả về từ login/refresh và yêu cầu danh sách thiệp trực tiếp. Link thiệp và demo không gọi refresh phiên khi mở. Trình tạo cho phép soạn nội dung trong lúc tải thư viện nhạc, rồi áp dụng giới hạn và bài mặc định trước khi lưu. Cache công khai `immutable` chỉ áp dụng cho tệp build trong `/assets/`. Dữ liệu tài khoản, danh sách nhạc có URL ký và nội dung thiệp giữ chính sách `private, no-store` của API.

## Độ trễ API ngoài fixture

Thử ba tiến trình NestJS cục bộ với Neon hiện có, chỉ gọi GET. Tính từ lúc spawn đến lúc cổng mở, trung vị là **1.085 ms** (989–6.119 ms). Health đầu tiên sau khi cổng mở có TTFB **511 ms** (469–2.244 ms). Với tiến trình đã chạy, trung vị TTFB của 12 request cho mỗi endpoint là **56,6 ms** cho health, **64,5 ms** cho metadata mẫu và **66,2 ms** cho thư viện nhạc. Phép đo cold start Function của Vercel tại Singapore còn thiếu. Backend và cấu hình Neon/Tigris không thay đổi.

## Tổng dung lượng bản build

| Tệp phát hành | Before | After |
| --- | ---: | ---: |
| JavaScript | 1.031.445 B | 1.039.254 B |
| CSS | 122.470 B | 122.926 B |
| Ảnh tối ưu và ảnh gốc | 4.078.565 B | 5.028.873 B |
| MP3 | 0 B | 146.449 B |
| WAV | 1.134.044 B | 0 B |
| Font chữ | 362.052 B | 362.052 B |

Bản phát hành chứa thêm biến thể ảnh cho từng kích thước màn hình. Trình duyệt chọn biến thể phù hợp khi mở màn hình tương ứng. Chunk 3D còn khoảng 543 KB minified, 136 KB gzip và Vite vẫn cảnh báo kích thước chunk này.

## Lighthouse Mobile

Các ô ghi trước → sau. LCP và TBT tính theo ms. Điểm Lighthouse là điểm Performance trên 100. Dung lượng là KB thập phân từ báo cáo Lighthouse, tính cả lượt tải đã ghi nhận trong lần điều hướng.

| Màn hình | Điểm | LCP | CLS | TBT | Tổng tải | JS | CSS | Ảnh | Audio |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Landing | 87 → 95 | 4.079 → 2.962 | 0,001 → 0,028 | 49 → 61 | 1.140 → 553 | 212 → 215 | 31 → 31 | 723 → 133 | 0 → 0 |
| Đăng nhập | 86 → 95 | 4.100 → 2.965 | 0,045 → 0,038 | 69 → 60 | 1.140 → 553 | 212 → 215 | 31 → 31 | 723 → 133 | 0 → 0 |
| Dashboard | 77 → 95 | 6.380 → 2.982 | 0,002 → 0,002 | 46 → 26 | 1.820 → 543 | 211 → 213 | 34 → 34 | 1.401 → 122 | 0 → 0 |
| Tạo thiệp giấy | 76 → 88 | 7.568 → 3.997 | 0,002 → 0,002 | 21 → 40 | 1.087 → 395 | 881 → 225 | 67 → 30 | 0 → 0 | 0 → 0 |
| Link thiệp công khai | 73 → 82 | 9.800 → 4.796 | 0,000 → 0,000 | 48 → 85 | 2.803 → 995 | 858 → 313 | 58 → 50 | 608 → 488 | 1.134 → 0 |

LCP cải thiện ở cả năm lượt đo. TBT tăng ở landing, trình tạo và link công khai trong mẫu Lighthouse này. Lighthouse quy phần tăng CLS của landing cho font tải sau lần vẽ đầu. Bảng đo route công khai khi chưa tương tác. File nhạc mẫu MP3 được tải ở bước bật nhạc hoặc tương tác khi trình duyệt chặn tự phát, nên không xuất hiện trong lượt điều hướng Lighthouse trên.

## Điều hướng cold và warm

Đơn vị là ms. Các mốc giao diện và LCP đo hai phần khác nhau của trải nghiệm. Thành phần Vue có thể xuất hiện trước khi ảnh lớn nhất hoàn tất.

| Màn hình | Giao diện cold trước → sau | Giao diện warm trước → sau | Long task cold trước → sau |
| --- | ---: | ---: | ---: |
| Landing | 2.365 → 2.739 | 336 → 680 | 2 → 2 |
| Đăng nhập | 2.390 → 2.881 | 352 → 522 | 2 → 2 |
| Dashboard | 2.880 → 2.887 | 866 → 844 | 2 → 2 |
| Tạo thiệp giấy | 6.512 → 3.219 | 1.241 → 802 | 3 → 3 |
| Link thiệp công khai | 6.105 → 3.784 | 1.634 → 1.820 | 3 → 3 |

Trong mô phỏng, request lấy thiệp công khai bắt đầu ở **5.722 → 3.070 ms**, còn TTFB của chính request là **187 → 189 ms**. Request metadata của trình tạo bắt đầu ở **5.988 → 3.186 ms**, trong khi TTFB là **190 → 180 ms**. Đây là cải thiện ở đường tải và xử lý phía trình duyệt. Landing và màn đăng nhập có mốc thành phần xuất hiện chậm hơn trong lượt Chrome này. Warm của link công khai cũng tăng trong mẫu đã đo.

## Hiệu ứng trên Chrome cấu hình Pixel 7

CPU là số ms main thread chạy tác vụ trong thao tác cộng cửa sổ 1,25 giây. Riêng cây và Neon chỉ lấy mẫu đang chạy. Heap cuối cửa sổ tính theo MB thập phân.

| Cảnh | Thời gian tới cảnh (ms) | FPS | Frame p95 (ms) | CPU (ms) | Long task | Heap (MB) | Canvas (triệu pixel) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Thắp sáng cây thông | — | 43,2 → 48,4 | 66,7 → 50,0 | 848 → 599 | 0 → 0 | 6,0 → 5,4 | 10,95 → 2,01 |
| Mở sổ | 2.844 → 2.958 | 58,4 → 60,0 | 16,9 → 16,8 | 3.131 → 1.871 | 0 → 0 | 6,9 → 6,5 | 14,37 → 2,01 |
| Album | 345 → 181 | 51,0 → 59,2 | 33,4 → 16,8 | 1.470 → 532 | 0 → 0 | 9,6 → 6,2 | 15,75 → 1,47 |
| Chữ rơi 3D | 891 → 546 | 56,0 → 60,0 | 33,3 → 16,8 | 1.881 → 657 | 2 → 2 | 8,0 → 9,1 | 15,75 → 1,47 |
| Neon hồng | — | 60 → 60 | 16,8 → 16,8 | — | 0 → 0 | 6,3 → 6,0 | 1,38 → 0,78 |
| Neon băng | — | 60 → 60 | 16,8 → 16,8 | — | 0 → 0 | 5,3 → 4,9 | 1,38 → 0,78 |

Theo Event Timing của các lần chạm trong lab, độ trễ lớn nhất quan sát được ở bước mở sổ là **120 → 136 ms**, mở album **136 → 104 ms** và mở không gian 3D **536 → 88 ms**. Thời gian mở sổ trong lượt này tăng 114 ms. Heap JS cuối cảnh 3D tăng khoảng 1,1 MB khi chunk được nạp ở chính cảnh này. Chỉ số pixel chỉ bao gồm canvas đang gắn vào DOM.

### GPU trên máy đo

Mỗi ô là trung bình hai mẫu Windows `GPU Engine Utilization` theo PID của tiến trình GPU Chrome, lấy engine 3D bận nhất của PID ở mỗi mẫu. Chrome dùng ANGLE D3D11 trên Intel UHD. Đây là tải GPU của máy Windows khi mô phỏng mobile.

| Cảnh | GPU 3D trước → sau |
| --- | ---: |
| Thắp sáng cây thông | 46,7% → 46,4% |
| Mở sổ | 49,6% → 25,9% |
| Album | 59,8% → 21,1% |
| Chữ rơi 3D | 61,8% → 17,8% |
| Neon hồng | 19,4% → 12,9% |
| Neon băng | 16,6% → 12,4% |

## Kiểm thử và phạm vi kết luận

| Mục | Kết quả quan sát |
| --- | --- |
| Chrome cấu hình Pixel 7 | Tải landing, gửi form đăng nhập bằng API fixture, vào dashboard và trình tạo. Link thiệp chạy từ thắp sáng, mở sổ, album, chữ rơi 3D đến quay lại album. |
| WebKit trên Windows, cấu hình iPhone 13 | Bản gốc không tới được nút mở sổ trong thời hạn 30 giây của bài kiểm tra. Bản tối ưu đi hết luồng cây → sổ → album → 3D → quay lại. Khi frame thưa, bộ dựng dùng thời gian đã trôi qua lúc tab hiện để cập nhật GSAP. FPS trong WebKit trên máy lab vẫn thấp. |
| Tải theo nhu cầu | Kiểm thử Chrome xác nhận trình tạo chưa tải bộ dựng và nhạc trước khi bấm xem thử. Three.js chỉ được yêu cầu ở màn chữ rơi. |
| Vòng đời hiệu ứng | Kiểm thử Chrome xác nhận WebGL và Neon ngừng lệnh vẽ khi tab ẩn, tiếp tục khi hiện. Canvas 3D được gỡ khỏi DOM khi quay lại. Ảnh album mở và đóng được trong chế độ xem đầy đủ. |
| Kiểm tra mã | Build, lint và typecheck frontend hoàn tất. Cấu hình Vercel được kiểm tra cục bộ, quy tắc cache chỉ khớp đường dẫn `/assets/`. |
| Thành phần cần nghiệm thu riêng | Safari iOS và Chrome Android trên thiết bị thật, INP thực địa và cold start Function Vercel tại Singapore. |

## Dữ liệu đo trong workspace

- [Lighthouse Before](../.artifacts/mobile-before-lighthouse.json) và [Lighthouse After](../.artifacts/mobile-release-lighthouse.json). Báo cáo chi tiết mỗi màn hình có tên `mobile-before-lh-*.json` và `mobile-release-lh-*.json`.
- [Số đo Chromium Before](../.artifacts/mobile-before-chromium.json), [số đo Chromium After](../.artifacts/mobile-release-chromium.json), [WebKit After](../.artifacts/mobile-release-webkit.json) và [kiểm thử vòng đời](../.artifacts/mobile-lifecycle-smoke.json).
- [GPU Before](../.artifacts/mobile-before-gpu.json) và [GPU After](../.artifacts/mobile-release-gpu.json).
- [Phép đo API chỉ đọc](../.artifacts/mobile-api-real.json) và [script đo giao diện](../.artifacts/mobile-audit.mjs). Các bản build tương ứng nằm trong `.artifacts/mobile-before` và `.artifacts/mobile-release`.
