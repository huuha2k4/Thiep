# Thiep

Thiep là nền tảng tạo và chia sẻ thiệp điện tử. Phase 1 cung cấp nền tảng ứng dụng, đăng ký, đăng nhập và quản lý phiên.

| Thư mục | Nội dung |
| --- | --- |
| `backend/` | API NestJS, Prisma schema, migration và kiểm thử tích hợp |
| `frontend/` | Ứng dụng Vue 3, các màn hình xác thực và dashboard |
| `docs/` | Hướng dẫn triển khai và báo cáo Phase 1 |

## Khởi chạy local

Cần Node.js 24, npm và tài khoản Neon PostgreSQL. Mở hai terminal từ thư mục repository. Với PowerShell, dùng `npm.cmd` nếu chính sách máy chặn `npm.ps1`.

1. Trong `backend/`, sao chép `.env.example` thành `.env`. Điền `DATABASE_URL` dạng pooled và `DIRECT_URL` dạng direct của cùng Neon database. Tạo hai JWT secret riêng bằng cách chạy lệnh sau hai lần.

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
   ```

2. Trong `backend/`, cài dependency, kiểm tra kết nối và áp dụng migration.

   ```sh
   npm ci
   npm run db:migrate
   npm run dev
   ```

3. Trong `frontend/`, sao chép `.env.example` thành `.env`, rồi chạy các lệnh sau.

   ```sh
   npm ci
   npm run dev
   ```

Mở [Thiep local](http://localhost:5173), [Swagger UI](http://localhost:3000/api/v1/docs) hoặc [Health API](http://localhost:3000/api/v1/health). Vite chuyển tiếp yêu cầu `/api` sang Backend.

## Kiểm tra và triển khai

Chạy `npm run lint`, `npm run typecheck` và `npm run build` trong từng package. Backend standalone chạy bằng `npm start` sau khi build. Frontend tạo static bundle ở `frontend/dist/` và xem trước được bằng `npm run preview`.

- [Hướng dẫn VPS, Nginx và Vercel](docs/DEPLOYMENT.md)
- [Báo cáo Phase 1](docs/PHASE_1_REPORT.md)
- [API contract Christmas Special](docs/CHRISTMAS_API.md)
- [API hồ sơ cá nhân](docs/PROFILE_API.md)
- [Quản trị người dùng và thư viện nhạc](docs/ADMIN.md)
- [Báo cáo Phase 2 Backend](docs/PHASE_2_BE_REPORT.md)
