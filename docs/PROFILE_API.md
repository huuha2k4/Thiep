# API hồ sơ cá nhân

Các đường dẫn dưới đây có prefix `/api/v1` và nhận `Authorization: Bearer <accessToken>`. Thành công trả `{ "data": ... }`. Lỗi trả `{ "error": { "code": "...", "message": "..." } }`.

| Method | Đường dẫn | Request | Thành công |
| --- | --- | --- | --- |
| GET | `/users/me` | — | 200, hồ sơ hiện tại |
| PATCH | `/users/me` | JSON `{fullName?, email?, currentPassword?}` | 200, hồ sơ vừa lưu |
| POST | `/users/me/avatar` | Multipart `file` | 201, hồ sơ với ảnh mới |
| PATCH | `/users/me/password` | JSON `{currentPassword, newPassword}` | 200, `{"data":{"reauthenticate":true}}` |

## Cập nhật hồ sơ

Gửi họ tên, email hoặc cả hai. Họ tên có từ 2 đến 100 ký tự. Email được cắt khoảng trắng và chuyển thành chữ thường. Khi đổi email đăng nhập, gửi thêm `currentPassword`. Thiệp và quyền sở hữu tiếp tục gắn với cùng UUID tài khoản.

```json
{"fullName":"Nguyễn Minh Anh","email":"minh.anh@example.com","currentPassword":"mật khẩu hiện tại"}
```

`INVALID_CURRENT_PASSWORD` trả 400, `EMAIL_IN_USE` trả 409 nếu email đã được dùng, `PROFILE_CHANGED` trả 409 khi thông tin vừa bị thay đổi bởi request khác. Hồ sơ trả `id,email,fullName,avatarUrl,role,status,createdAt,updatedAt`.

## Ảnh đại diện

Gửi một file JPEG, PNG hoặc WebP, tối đa 2 MiB, trong trường `file`. Backend chuẩn hóa ảnh thành WebP và lưu vào prefix `avatars/` của bucket Tigris hiện có. Key chạy Backend cần quyền đọc, ghi và xóa object trong prefix này. Ảnh mới trả qua `avatarUrl` có chữ ký thời hạn 15 phút. Gọi `GET /users/me` để lấy URL mới khi cần. Ảnh không hợp lệ trả 422 `INVALID_IMAGE`, quá lớn trả 413 và sự cố storage trả 503.

```ts
const form = new FormData();
form.append('file', selectedFile);
const { data } = await privateApi.post('/users/me/avatar', form);
```

## Đổi mật khẩu

Backend kiểm tra mật khẩu hiện tại và yêu cầu mật khẩu mới khác mật khẩu cũ, có từ 8 đến 1024 ký tự. Sau khi đổi thành công, tất cả phiên được thu hồi và cookie refresh của lần gọi hiện tại được xóa. Xóa access token ở client và đưa người dùng về đăng nhập lại.

```json
{"currentPassword":"mật khẩu hiện tại","newPassword":"mật khẩu mới"}
```

Gửi sai mật khẩu hiện tại trả 400 `INVALID_CURRENT_PASSWORD`. Gửi lại cùng mật khẩu trả 400 `PASSWORD_UNCHANGED`. API sẽ trả 429 khi vượt giới hạn thao tác theo tài khoản.
