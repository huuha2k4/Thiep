# Thiep — Báo cáo Phase 2 Backend

**Cập nhật luồng thêm ảnh:** Trình chỉnh sửa hiện gửi file tới `POST /api/v1/cards/:id/media`. Backend xác thực ảnh, ghi vào Tigris và trả media READY. CORS của bucket chỉ còn áp dụng cho client dùng endpoint upload trực tiếp cũ. Kiểm thử upload qua Backend đã lưu và đọc lại ảnh trên Tigris bằng môi trường PostgreSQL tạm.

**Nghiệm thu: CONDITIONAL PASS.** API, migration, phân quyền và upload ảnh qua Tigris đã chạy qua bộ kiểm thử tích hợp. Upload trực tiếp trong trình duyệt còn phụ thuộc rule CORS của bucket.

## Phạm vi và dữ liệu

Backend thêm module Cards với các API Templates, Cards, Public và Media trong prefix `/api/v1`. Dùng lại JwtGuard, Prisma Client và format phản hồi của Phase 1. Frontend do Antigravity tiếp tục phát triển.

Migration `20261223000200_christmas_cards` bổ sung `cards`, `media_assets` và `media_cleanup_jobs`. Hai bảng nghiệp vụ lưu nội dung JSONB, slug public ngẫu nhiên 128 bit, trạng thái xuất bản, metadata ảnh và trạng thái upload. Bảng vận hành giữ tác vụ xóa object, kể cả sau khi thiệp hoặc media đã bị gỡ. Mỗi thao tác ghi trên cùng một thiệp khóa hàng của thiệp trong PostgreSQL. Complete kiểm tra object bên ngoài transaction, rồi kiểm tra lại hàng media trước khi chuyển READY.

Baseline Phase 1 trên Neon đã được kiểm tra trước khi áp dụng migration. Migration có tính bổ sung, giữ ba bảng cũ và lịch sử Prisma. Đã chạy được trên PostgreSQL tạm và Neon cấu hình hiện tại. Health qua kết nối pooled của Backend trả HTTP 200.

## API và tích hợp Antigravity

- `GET /templates` và `GET /templates/:key` trả metadata của `christmas-01` phiên bản 1.
- `POST/GET /cards`, `GET/PATCH/DELETE /cards/:id` và `POST /cards/:id/{publish,unpublish}` phục vụ quản lý thiệp.
- `GET /public/cards/:slug` trả payload render public, với `coverPhotos` và `memories` có URL đã ký. Thiệp nháp, đã hủy xuất bản hoặc đã xóa trả 404.
- `POST /cards/:id/media/presign`, `POST /cards/:id/media/:mediaId/complete` và `DELETE /cards/:id/media/:mediaId` phục vụ upload và xóa ảnh. PATCH một thiệp đã xuất bản cập nhật ngay bản public.

[Contract API và payload mock](CHRISTMAS_API.md) mô tả request, response, mã lỗi, quy trình retry, cách map vào ChristmasTemplate và các bước vận hành.

## Kiểm thử

| Phạm vi | Kết quả |
| --- | --- |
| Migration local | PASS. Hai migration áp dụng vào PostgreSQL 17 UTF-8 mới. Prisma báo `No difference detected` |
| Neon | PASS. Pooled và direct kết nối được. Migration Phase 2 đã áp dụng, kiểm tra migration status và schema diff thành công. Health Backend qua pooled trả 200. Transaction trong module Cards đã xác minh `SET LOCAL TIME ZONE 'UTC'` trên Neon pooled |
| Tigris | PASS cho truy cập server và luồng upload dùng HTTP client. Bucket `thiep-storage` hiện có, policy không public. Đã PUT PNG tổng hợp, thử ghi đè bằng cùng URL, xác nhận upload, đọc qua URL đã ký và xóa object. URL không ký bị từ chối |
| Kiểm tra ảnh | PASS. Từ chối MIME SVG, kích thước lớn hơn 8 MiB và payload không phải ảnh. Complete trả 503 khi storage không truy cập được |
| Quyền sở hữu và vòng đời | PASS. Tạo/sửa/list, truy cập chéo hai tài khoản, từ chối media của thiệp khác hoặc PENDING, ngăn xóa ảnh đang được dùng, publish, sửa thiệp PUBLISHED, unpublish, xóa ảnh và xóa thiệp. Khi storage lỗi lúc xóa, API ghi job và trả 503, rồi retry dọn object thành công |
| Public qua trình duyệt | PASS. Edge headless mở API public và ảnh đã ký trong ngữ cảnh không có cookie đăng nhập |
| CORS upload từ trình duyệt | BLOCKED. Preflight thật từ `http://localhost:5173` trả HTTP 200 nhưng không có `Access-Control-Allow-Origin` cho origin đó. `GetBucketCors` trả AccessDenied 403 với key hiện tại. Script dừng trước khi ghi để giữ rule hiện có |
| Regression Phase 1 | PASS. Toàn bộ bộ test Auth cũ chạy cùng test Christmas với PostgreSQL tạm và Tigris thật. Node test báo 8 pass, 0 fail, 0 skip. Preflight CORS được ghi nhận riêng |
| Build, lint và typecheck | PASS. `npm run build`, `npm run lint`, `npm run typecheck` chạy thành công với Node 24.19.0. AWS SDK S3 và presigner 3.1196.0, sharp 0.35.6. npm báo 0 advisory tại thời điểm cài |
| Cleanup và thời gian | PASS. `storage:cleanup` xử lý 6 job fixture đến hạn trên PostgreSQL tạm có múi giờ Asia/Bangkok. E2E xác nhận URL PUT có hạn 5 phút theo đồng hồ thực và `publishedAt` đúng UTC |
| Vercel mô phỏng local | PASS. Builder chính thức `@vercel/nestjs` 39.0.0 tạo artifact `nodejs24.x` gồm 1.820 file. Christmas E2E chạy trực tiếp artifact trên Windows. Lockfile có native dependency sharp/libvips và Argon2 cho Linux x64. Chưa kiểm tra Vercel cloud hoặc runtime Linux thực tế |

## Vận hành và giới hạn

- Trên Tigris Console, thêm rule cho origin Frontend, các method `PUT/GET/HEAD`, các header `Content-Type/If-None-Match/Content-Length`. Có thể dùng `npm run storage:cors -- --apply` với key được cấp quyền đọc và sửa CORS bucket. Sau đó chạy lại test với `TEST_REQUIRE_STORAGE_CORS=1`.
- Các URL ảnh cấp trước khi hủy xuất bản vẫn có thể hoạt động đến hết hạn. URL public có hạn 5 phút. Chạy `npm run storage:cleanup` từ máy vận hành để xử lý object đến hạn hoặc đã từng xóa lỗi.
- Danh sách nhạc để trống cho tới khi cấu hình URL HTTPS của bản nhạc được phép sử dụng.
- Chưa triển khai production hoặc tạo bucket mới. Các ca ghi Auth và thiệp dùng PostgreSQL kiểm thử riêng, ảnh là fixture tổng hợp trên bucket hiện có.
