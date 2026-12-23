# Triển khai Thiep

Dùng Node.js 24 và npm 11 cho local, VPS và Vercel. Hai package có lockfile riêng và build độc lập.

## Cấu hình Backend

| Biến | Giá trị |
| --- | --- |
| `DATABASE_URL` | Neon pooled URL có TLS. Backend dùng `pg` qua Prisma adapter |
| `DIRECT_URL` | Neon direct URL cùng endpoint, database, schema và role. Dùng trên máy chạy migration |
| `DB_POOL_MAX` | Mặc định 2 kết nối trên mỗi Nest instance. Tính ngân sách theo số instance có thể chạy cùng lúc |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Hai secret ngẫu nhiên, độc lập, tối thiểu 32 byte |
| `JWT_ACCESS_TTL_SECONDS`, `JWT_REFRESH_TTL_SECONDS` | Mặc định 900 và 604800 giây. Rotation giữ thời điểm hết hạn ban đầu |
| `CORS_ORIGINS` | Danh sách origin Frontend đầy đủ, phân tách bằng dấu phẩy. Dùng HTTPS trong production. Thêm origin Swagger nếu bật Swagger và thử POST tại đó |
| `NODE_ENV` | `production` trong Vercel Functions và trên VPS để bật Secure cookie |
| `COOKIE_SAME_SITE` | `lax` với proxy cùng origin hoặc subdomain cùng site. `none` với hai site độc lập cần gửi cookie trực tiếp qua HTTPS |
| `TRUST_PROXY` | `loopback` nếu Nginx cùng máy và ghi đè `X-Forwarded-For`. Mặc định `false`. Vercel dùng header IP do nền tảng đặt |
| `SWAGGER_ENABLED` | `true` để bật Swagger tại `/api/v1/docs`. Mặc định tắt trong production |
| `HOST`, `PORT` | Mặc định `127.0.0.1:3000` standalone. Vercel dùng host `0.0.0.0` khi `HOST` chưa đặt |

Lấy hai URL từ Neon Connect. Dùng TLS xác thực máy chủ, ví dụ `sslmode=verify-full`. Dấu đặc biệt trong mật khẩu phải được URL-encode. Lưu các giá trị trong biến môi trường hoặc file `backend/.env` đã được gitignore.

### Áp dụng migration

Từ `backend/`, chạy `npm ci` rồi `npm run db:migrate`. Script kiểm tra cả URL và kết nối, xác nhận cùng database/schema và in trạng thái lịch sử migration trước khi gọi `prisma migrate deploy` qua direct URL. Chỉ chạy một lần cho mỗi bản phát hành có migration, trước khi khởi chạy ứng dụng. Kiểm tra lại bằng `npm run db:migrate:status`. Ứng dụng không chạy migration khi khởi động.

Nếu schema đã được tạo thủ công, đối chiếu trước bằng `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` và so sánh các CHECK constraint cùng partial index trong SQL migration. Khi tất cả khớp và chưa có lịch sử Prisma, ghi baseline bằng `npx prisma migrate resolve --applied 20261223000100_phase_1_auth`, rồi chạy `npm run db:migrate` để xác nhận.

### Kiểm tra tích hợp

Trên nhánh Neon dành riêng cho kiểm thử đã áp dụng migration, đặt `TEST_DATABASE_URL` trỏ tới pooled URL, rồi chạy `npm run build` và `npm test` từ `backend/`. Bộ test khởi động hai tiến trình standalone, tạo tài khoản ngẫu nhiên, thay đổi trạng thái và quyền của tài khoản đó, kiểm tra phiên rồi dọn tài khoản. Chạy trên database test riêng vì kịch bản chia sẻ bộ đếm rate limit và sửa dữ liệu phiên. Nếu thiếu biến, kịch bản tích hợp được đánh dấu bỏ qua.

Để chạy E2E trình duyệt, khởi động Backend với database test, `JWT_ACCESS_TTL_SECONDS=3` và origin Frontend trong `CORS_ORIGINS`. Trong `frontend/`, chạy `npm run build` và `npm run preview` để mở bundle tại `http://localhost:4173`. Đặt `TEST_BROWSER_PATH` là đường dẫn Edge hoặc Chromium đã cài, rồi chạy `npm run test:e2e`. Có thể đặt `TEST_APP_URL` nếu dùng host hoặc cổng khác và `TEST_SCREENSHOTS` nếu muốn lưu ảnh vào một thư mục có sẵn.

## Vercel

1. Tạo hai project từ repository `thiep`.
2. Backend dùng Root Directory `backend`, Framework Preset NestJS, Node 24.x và Install Command `npm ci --include=dev`. Để Build Command và Output Directory theo preset. Vercel dò `src/main.ts` và tạo một Node.js Function. `postinstall` tạo Prisma Client. Điền biến Backend trong Project Settings, dùng cùng bộ secret giữa các instance của một môi trường. Không cần đặt `DIRECT_URL` trong Function. Áp dụng migration từ máy vận hành trước.
3. Frontend dùng Root Directory `frontend`, Framework Preset Vite, Node 24.x, Install Command `npm ci --include=dev`, Build Command `npm run build` và Output Directory `dist`. Đặt `VITE_API_BASE_URL=/api/v1`. Mọi biến có tiền tố `VITE_` đều công khai trong bundle.
4. Trong project Frontend, tạo project-level rewrite để chuyển `/api/:path*` đến `https://BACKEND_HOST/api/:path*`. Dùng đích HTTPS của project Backend và xuất bản routing rule. Nếu quản lý rule trong Git, thêm dòng dưới vào đầu mảng `rewrites` trong `frontend/vercel.json` với hostname thực. Cấu hình SPA mặc định loại trừ `/api` và `/assets` khỏi fallback.

   ```json
   { "source": "/api/:path*", "destination": "https://BACKEND_HOST/api/:path*" }
   ```

5. Thêm origin Frontend chính xác vào `CORS_ORIGINS` Backend. Với preview, dùng hostname preview cố định để vừa cấu hình origin vừa tránh rewrite vào môi trường production. Với mô hình cùng origin, cookie được đặt trên hostname Frontend và dùng `SameSite=Lax`. Giữ phản hồi API ở chế độ `no-store`.
6. Nếu gọi trực tiếp, đặt `VITE_API_BASE_URL=https://BACKEND_HOST/api/v1`. Hai domain cùng site có thể dùng `lax`. Hai site khác nhau cần `none` và trình duyệt có thể chặn cookie bên thứ ba. Rewrite cùng origin tránh phụ thuộc vào cookie bên thứ ba.
7. Sau lần triển khai đã được duyệt, kiểm tra `/api/v1/health` trên hai hostname, truy cập trực tiếp `/dashboard`, đăng nhập qua Frontend, reload và đăng xuất. Kiểm tra `Set-Cookie` có Secure, HttpOnly và đúng Path. Nếu có Deployment Protection, proxy phải đến URL Backend truy cập được từ rewrite.

Tài liệu chính thức [NestJS trên Vercel](https://vercel.com/docs/frameworks/backend/nestjs), [Vercel Node.js](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions), [rewrites](https://vercel.com/docs/routing/rewrites) và [project-level routing](https://vercel.com/docs/routing/project-routing-rules).

## VPS và Nginx

Cài Node 24, npm và Nginx. Ví dụ đặt source ở `/srv/thiep`.

1. Trong `backend/`, điền biến môi trường, đặt `HOST=127.0.0.1`, `PORT=3000`, `NODE_ENV=production`, `TRUST_PROXY=loopback` và `CORS_ORIGINS=https://thiep.example.com`. Chạy `npm ci`, `npm run db:migrate`, `npm run build`.
2. Chạy Backend bằng service manager dưới tài khoản dịch vụ. Mẫu systemd sau giả định Node ở `/usr/bin/node` và tài khoản `thiep` đã tồn tại. Nest đọc `.env` từ WorkingDirectory. Giới hạn quyền đọc file môi trường cho tài khoản dịch vụ và vận hành.

   ```ini
   [Unit]
   Description=Thiep API
   After=network-online.target

   [Service]
   User=thiep
   WorkingDirectory=/srv/thiep/backend
   ExecStart=/usr/bin/node /srv/thiep/backend/dist/main.js
   Restart=on-failure

   [Install]
   WantedBy=multi-user.target
   ```

3. Trong `frontend/`, đặt `VITE_API_BASE_URL=/api/v1`, chạy `npm ci` và `npm run build`. Trỏ Nginx đến `/srv/thiep/frontend/dist`. Thay hostname và đường dẫn chứng chỉ theo VPS.

   ```nginx
   server {
       listen 443 ssl;
       server_name thiep.example.com;
       ssl_certificate /etc/letsencrypt/live/thiep.example.com/fullchain.pem;
       ssl_certificate_key /etc/letsencrypt/live/thiep.example.com/privkey.pem;

       root /srv/thiep/frontend/dist;
       index index.html;

       location /api/ {
           client_max_body_size 13m;
           proxy_pass http://127.0.0.1:3000;
           proxy_set_header Host $host;
           proxy_set_header X-Forwarded-Proto $scheme;
           proxy_set_header X-Forwarded-For $remote_addr;
       }

       location /assets/ {
           try_files $uri =404;
           add_header Cache-Control "public, max-age=31536000, immutable";
       }

       location / {
           try_files $uri $uri/ /index.html;
       }
   }
   ```

4. Chạy `nginx -t`, reload Nginx rồi kiểm tra health và truy cập trực tiếp `/dashboard`. Frontend và API cùng origin. Backend chỉ nhận kết nối trực tiếp qua loopback trên VPS.

## Phiên và giới hạn tần suất

Auth POST dùng header `X-Thiep-Request: 1` và kiểm tra Origin khi trình duyệt gửi. Cookie refresh chỉ đi tới `/api/v1/auth`. Các API riêng nhận JWT bearer và kiểm tra phiên, hạn dùng, trạng thái tài khoản trong PostgreSQL. Auth giới hạn lần lượt 10 đăng ký, 20 đăng nhập, 120 refresh và 30 đăng xuất mỗi IP trong cửa sổ 60 giây. API trả `429` và `Retry-After` khi vượt ngưỡng. Các bản ghi rate limit hết hạn được dọn dần trong request. Các phiên lịch sử có thể được lưu để kiểm tra và cần chính sách lưu giữ phù hợp khi vận hành.

Tài liệu tham chiếu [Prisma v7 và PostgreSQL](https://www.prisma.io/docs/orm/overview/databases/postgresql), [OWASP CSRF](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) và [Vercel request headers](https://vercel.com/docs/headers/request-headers).
