# Thiep — Báo cáo Phase 1

**Trạng thái nghiệm thu: CONDITIONAL PASS.** Mã nguồn, migration và kiểm thử local đã được thực hiện. Nghiệm thu trên VPS và Vercel thực tế cần một môi trường triển khai được phê duyệt.

## Cấu trúc và phiên bản

| Thành phần | Cấu trúc và phiên bản trong lockfile |
| --- | --- |
| Nền tảng | Node.js 24.x, kiểm thử với 24.19.0 và npm 11.17.0 |
| Backend | `backend/src/` gồm Auth, Users, Database, Health và Common. NestJS 11.2.15, TypeScript 5.9.3, Swagger 11.4.8, Argon2 2.2.2, class-validator 0.14.4 và class-transformer 0.5.1 |
| Database | Neon PostgreSQL, Prisma 7.10.1, Prisma adapter PostgreSQL 7.10.1 và pg 8.23.1 |
| Frontend | `frontend/src/` gồm assets, components, layouts, views, router, stores, services, composables, types và utils. Vue 3.5.48, Vite 7.3.8, Tailwind 4.3.5, Pinia 3.0.4, Vue Router 4.6.5, Axios 1.23.0 và Lucide Vue 1.96.0 |
| Tài liệu và kiểm thử | `README.md`, `docs/`, `backend/test/` và `frontend/test/` |

## API và giao diện

| Method | Endpoint | Kết quả thành công |
| --- | --- | --- |
| POST | `/api/v1/auth/register` | 201, profile đã tạo |
| POST | `/api/v1/auth/login` | 200, profile và access token, đặt cookie refresh |
| POST | `/api/v1/auth/refresh` | 200, access token và cookie refresh mới |
| POST | `/api/v1/auth/logout` | 200, thu hồi phiên và xóa cookie |
| GET | `/api/v1/users/me` | 200, profile hiện tại từ phiên hợp lệ |
| GET | `/api/v1/health` | 200 khi PostgreSQL sẵn sàng, 503 khi kiểm tra database thất bại |

API trả `{ data }` hoặc `{ error: { code, message } }`. Swagger có tại `/api/v1/docs` khi bật cấu hình. Auth sử dụng Argon2id, access JWT mặc định 15 phút, refresh JWT mặc định 7 ngày, cookie HttpOnly và Secure trong production. PostgreSQL lưu hash của refresh token. Rotation đổi hash bằng cập nhật có điều kiện và giữ hạn của phiên ban đầu. API riêng kiểm tra phiên đang hoạt động và trạng thái tài khoản. Giới hạn tần suất được chia sẻ qua PostgreSQL. Frontend giữ access token trong bộ nhớ, chỉ refresh một lần cho các request cùng chờ và chỉ retry request gốc một lần.

| Route | Màn hình |
| --- | --- |
| `/` | Trang chủ Thiep |
| `/login` | Đăng nhập, hiện hoặc ẩn mật khẩu, báo lỗi theo trường và trả về đường dẫn nội bộ hợp lệ |
| `/register` | Đăng ký, xác nhận mật khẩu và thông báo thành công tại trang đăng nhập |
| `/dashboard` | Trang riêng với thông tin tài khoản, lời chào và đăng xuất |
| Đường dẫn khác | Trang 404 của Vue Router |

Phase 1 giới hạn ở xác thực và nền tảng chạy ứng dụng. Dashboard hiện là trang tài khoản.

## Schema và migration

- `users` gồm UUID, email unique, password hash, họ tên, avatar tùy chọn, role, status và timestamps.
- `sessions` gồm UUID, khóa ngoại tới `users` với cascade khi xóa, refresh hash unique, hạn dùng, thời điểm thu hồi, user-agent và timestamps. Có index theo user, hạn dùng và index riêng cho phiên chưa thu hồi.
- `rate_limits` gồm khóa theo nhóm API/IP, bộ đếm và hạn cửa sổ. Có index theo hạn.
- Migration `20261223000100_phase_1_auth` được áp dụng mới thành công trên PostgreSQL 17 tạm với UTF-8. Trên Neon đã có sẵn ba bảng tương ứng và chưa có lịch sử Prisma. Metadata cột, enum, index và constraint khớp với migration. `prisma migrate diff` báo `No difference detected`. Migration được ghi nhận bằng `migrate resolve --applied`, rồi `migrate deploy` báo không còn migration chờ và `migrate status` báo schema cập nhật.
- Backend tái sử dụng Prisma Client và pool trong từng instance, với giới hạn mặc định hai kết nối. CLI migration dùng URL direct riêng.

## Kết quả kiểm thử

| Phạm vi | Kết quả và bằng chứng |
| --- | --- |
| Backend build, lint, typecheck | PASS. `npm run build`, `npm run lint`, `npm run typecheck` đều thoát với mã 0 |
| Backend tích hợp local | PASS. `node --test test/auth.test.cjs` báo `tests 7, pass 7, fail 0, skipped 0` trên PostgreSQL 17 UTF-8 |
| Trường hợp Backend | Đăng ký hợp lệ, email trùng và sai định dạng, mật khẩu sai, không nhận role/status từ client, đăng nhập bằng mật khẩu dài, tài khoản disabled, JWT access hết hạn, refresh hợp lệ và hết hạn, rotation, hai refresh đồng thời chỉ có một thành công, refresh sau restart, logout và thu hồi, bảo vệ `/users/me`, role từ database, Swagger, CORS, CSRF, cookie và giới hạn tần suất chia sẻ |
| Frontend build, lint, typecheck | PASS. `npm run build`, `npm run lint`, `npm run typecheck` đều thoát với mã 0. Build chính tạo `dist/index.html` và 177,65 kB JS chính, 67,61 kB gzip |
| Frontend E2E local | PASS. `npm run test:e2e` qua Edge headless với Vite preview và API thật. Đã kiểm tra form, hiện/ẩn mật khẩu, lỗi API, nút chờ, guard, điều hướng sau đăng nhập, reload, refresh rồi retry `/users/me`, logout, cookie, SPA 404 và bố cục desktop/tablet/mobile |
| Neon PostgreSQL thật | PASS. `db:check` kết nối được pooled/direct và đối chiếu lịch sử. Backend standalone qua pooled trả HTTP 200 với `{"data":{"status":"ok","database":"up"}}` |
| Audit dependency ứng dụng | PASS. npm báo 0 advisory cho cả hai lockfile tại thời điểm kiểm tra |
| Frontend Vercel build mô phỏng | PASS. Builder `@vercel/static-build` 41.0.0 sinh 28 file static. Kiểm tra 8 đường dẫn của rule SPA fallback. Deep link, reload và trang 404 cũng đã được kiểm tra với Vite preview |
| Backend Vercel build mô phỏng | PASS. Builder `@vercel/nestjs` 39.0.0 sinh artifact `nodejs24.x` với Prisma PostgreSQL WASM và Argon2 cho Windows. Chạy artifact trên Windows với database tạm cho health 200, register 201, login 200 và cookie Secure, HttpOnly, SameSite=Lax |
| VPS thực tế | Chưa triển khai. Đã kiểm tra tiến trình standalone trên máy local. Có mẫu systemd và Nginx cho API reverse proxy và SPA fallback |
| Vercel thực tế | Chưa triển khai và chưa kiểm tra URL hoặc lớp định tuyến của Vercel trên cloud |

Kiểm thử tích hợp không chạy các ca thay đổi tài khoản trên Neon đã cấu hình. Lần thử PostgreSQL local với encoding mặc định WIN1252 không lưu được họ tên tiếng Việt. Kết quả nghiệm thu dùng cluster UTF-8 mới, cùng migration và mã ứng dụng.

Vercel CLI gặp lỗi quyền tạo symlink của Windows khi tải builder. Hai builder chính thức được chạy trực tiếp trên bản sao local để xác minh artifact. Kết quả này chưa xác nhận bản Linux runtime hoặc rewrite HTTPS giữa hai project thật.

## Chạy và cấu hình

Dùng Node 24, điền biến trong hai file `.env` theo ví dụ, cài bằng `npm ci` trong từng thư mục. Chạy `npm run db:migrate` trong Backend trước, rồi bật `npm run dev` trong cả hai package. Swagger mở tại [localhost:3000](http://localhost:3000/api/v1/docs) và ứng dụng tại [localhost:5173](http://localhost:5173). Các bước chi tiết và cách chạy lại kiểm thử có trong [README](../README.md) và [hướng dẫn triển khai](DEPLOYMENT.md).

## Điều kiện nghiệm thu còn lại

Cấu hình hostname thật cho rewrite Frontend trên Vercel và kiểm tra lại đăng nhập, reload trên `/dashboard`, API routing, cookie Secure và CORS trên môi trường đó. Trên VPS, xác nhận cấu hình Nginx và chạy smoke test qua HTTPS. Không tạo project cloud hoặc triển khai production trong đợt này.
