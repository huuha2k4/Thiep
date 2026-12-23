# Quản trị Thiep

## Khởi tạo tài khoản admin

Trong `backend/.env`, đặt email mới, mật khẩu riêng tối thiểu 8 ký tự và tên hiển thị nếu cần. Giữ các biến này ở Backend.

```dotenv
ADMIN_EMAIL=
ADMIN_PASSWORD=
ADMIN_FULL_NAME=Quản trị Thiep
```

Từ thư mục `backend/`, chạy:

```powershell
npm run db:migrate
npm run admin:bootstrap
```

Dùng email và mật khẩu vừa cấu hình ở màn hình đăng nhập, sau đó mở `/admin` hoặc chọn **Quản trị hệ thống** trong menu tài khoản. Script chỉ tạo tài khoản khi email chưa có trong DB. Chạy lại với tài khoản admin đang hoạt động sẽ giữ nguyên mật khẩu. Nếu địa chỉ đã dùng cho tài khoản thường, chọn email mới. Mật khẩu admin lấy từ `.env` lúc khởi tạo, được lưu dưới dạng hash trong DB, và có thể đổi từ trang cá nhân sau khi đăng nhập.

## Quản lý người dùng

Trang **Người dùng** hỗ trợ tìm kiếm theo email hoặc họ tên, xem vai trò và lọc theo trạng thái. Khóa tài khoản thành viên sẽ thu hồi các phiên đang hoạt động. Khi mở khóa, thành viên đăng nhập lại với thông tin hiện có. Các endpoint quản trị kiểm tra vai trò admin trên Backend. Thao tác khóa hoặc mở khóa chỉ áp dụng cho thành viên.

## Quản lý nhạc

Trong **Thư viện nhạc**, nhập tên bài, chọn MP3 hoặc WAV PCM rồi bấm **Tải lên**. File đi qua Backend và được ghi vào prefix `music/` trong bucket Tigris hiện có. PostgreSQL lưu tên, trạng thái và khóa bản nhạc. Bài mới xuất hiện trong trình chỉnh sửa sau khi tải lại trang. Dùng **Lưu tên**, **Ẩn bài** hoặc **Bật lại** để cập nhật thư viện. Ẩn một bài sẽ gỡ khỏi danh sách lựa chọn và tạm ngừng phát trên thiệp đang dùng bài đó. Bật lại sẽ khôi phục phát nhạc cho những thiệp đã lưu cùng key.

Giới hạn mỗi file là 12 MiB khi chạy Backend local hoặc VPS và 4 MiB trên Vercel để chừa khoảng trống cho phần multipart. Key Backend cần quyền đọc, ghi và xóa object dưới `music/` để phát, lưu và dọn upload thất bại. Upload mới qua trang quản trị không yêu cầu khai báo `MUSIC_CATALOG_JSON`. Các cấu hình nhạc từ bản cũ vẫn được đọc để thiệp đang dùng chúng có thể tiếp tục phát.

## API

Các endpoint có prefix `/api/v1/admin` và yêu cầu Bearer token của tài khoản admin.

| Method | Đường dẫn | Nội dung |
| --- | --- | --- |
| GET | `/users?search=&status=&limit=20&offset=0` | Danh sách người dùng và tổng số bản ghi |
| PATCH | `/users/:id/status` | JSON `{"status":"ACTIVE"}` hoặc `{"status":"DISABLED"}` |
| GET | `/music` | Danh sách bài nhạc trong DB và giới hạn upload `maxBytes` |
| POST | `/music` | Multipart có `label` và `file` |
| PATCH | `/music/:key` | JSON `label`, `enabled` hoặc cả hai |
