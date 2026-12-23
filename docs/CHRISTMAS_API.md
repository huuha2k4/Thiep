# Christmas Special API

Contract Phase 2 cho Antigravity. Mọi đường dẫn bên dưới có prefix `/api/v1`. Thành công trả `{"data": …}`. Lỗi trả `{"error":{"code":"…","message":"…"}}`. Request có body dùng `Content-Type: application/json`.

## Endpoint

| Method | Đường dẫn | Quyền | Body | Thành công |
| --- | --- | --- | --- | --- |
| GET | `/templates` | Public | — | 200, mảng metadata |
| GET | `/templates/christmas-01` | Public | — | 200, metadata |
| POST | `/cards` | Chủ sở hữu | `{templateKey, templateVersion?, title?, content?}` | 201, chi tiết |
| GET | `/cards?limit=20&offset=0` | Chủ sở hữu | — | 200, `{items,total,limit,offset}` |
| GET | `/cards/:id` | Chủ sở hữu | — | 200, chi tiết |
| PATCH | `/cards/:id` | Chủ sở hữu | `{title?,content?}` | 200, chi tiết |
| DELETE | `/cards/:id` | Chủ sở hữu | — | 200, `{deleted:true}` |
| POST | `/cards/:id/publish` | Chủ sở hữu | — | 200, chi tiết |
| POST | `/cards/:id/unpublish` | Chủ sở hữu | — | 200, chi tiết |
| GET | `/public/cards/:slug` | Public | — | 200, payload render |
| POST | `/cards/:id/media` | Chủ sở hữu | Multipart `file`, `originalFilename?` | 201, media READY |
| POST | `/cards/:id/media/presign` | Chủ sở hữu | `{uploadId, originalFilename, mimeType, sizeBytes}` | 200, thông tin upload |
| POST | `/cards/:id/media/:mediaId/complete` | Chủ sở hữu | — | 200, media READY |
| DELETE | `/cards/:id/media/:mediaId` | Chủ sở hữu | — | 200, `{deleted:true}` |

Các endpoint chủ sở hữu yêu cầu `Authorization: Bearer <accessToken>` theo Phase 1. Refresh dùng luồng Auth hiện tại. Template và thiệp public xem được khi chưa đăng nhập. `limit` từ 1 đến 100, `offset` từ 0. UUID `id` và `mediaId` do Backend sinh. Sau khi tạo thiệp, dùng UUID này với endpoint private và lưu `slug` để dựng link chia sẻ.

## Nội dung và phản hồi

```ts
interface ChristmasCardContent {
  senderName: string
  recipientName: string
  greetingTitle: string
  message: string
  coverPhotos: Array<{ mediaId: string; caption?: string }>
  memories: Array<{ mediaId: string; caption?: string }>
  floatingMessages: string[]
  musicKey?: string
}

type RenderPhoto = { mediaId: string; url: string; caption?: string }

interface ChristmasRenderContent {
  senderName: string
  recipientName: string
  greetingTitle: string
  message: string
  coverPhotos: RenderPhoto[]
  memories: RenderPhoto[]
  floatingMessages: string[]
  musicUrl?: string
}
```

POST yêu cầu `templateKey: "christmas-01"`. Chỉ hỗ trợ `templateVersion: 1`, mặc định là 1. `title` mặc định là `Thiệp Giáng sinh` và tối đa 150 ký tự. Nội dung nháp có thể bỏ trống. PATCH merge theo trường trong `content`, còn mảng gửi lên sẽ thay thế cả mảng. Dùng mảng rỗng hoặc chuỗi rỗng để xóa giá trị tương ứng và `musicKey: null` để bỏ nhạc. `senderName` và `recipientName` tối đa 100 ký tự, `greetingTitle` 150, `message` 3.000. `coverPhotos` tối đa 2, `memories` tối đa 10, `caption` tối đa 150. `floatingMessages` tối đa 20 câu và mỗi câu tối đa 150 ký tự. Các chuỗi là văn bản thuần để render bằng text binding. Khi publish, tiêu đề và nội dung lời chúc phải có giá trị. Tên người gửi, tên người nhận, ảnh và nhạc là tùy chọn. Trình chỉnh sửa điền lời chúc và 15 câu chúc bay cho thiệp mới. Media được tham chiếu phải thuộc thiệp và READY ở mọi lần lưu hoặc xuất bản.

`items` trong danh sách trả đối tượng `{id,templateKey,templateVersion,title,slug,status,publishedAt,createdAt,updatedAt}`. `status` là `DRAFT` hoặc `PUBLISHED`. Ngày giờ UTC theo ISO 8601, `publishedAt` là `null` khi nháp. Chi tiết bổ sung `content` dạng lưu trữ, `renderContent` dạng render và `mediaAssets`. Mỗi media có `{id,originalFilename,mimeType,sizeBytes,status,url}`, với `url: null` khi PENDING. Dùng `mediaAssets` cho trình chọn ảnh và `renderContent` cho preview.

Metadata `{key,version,name,description,limits,musicOptions}`. Các giới hạn trong `limits` gồm `nameLength,greetingTitleLength,messageLength,coverPhotos,memories,floatingMessages,floatingMessageLength,captionLength,imageBytes`. `musicOptions` chứa `{key,label,previewUrl}` từ thư viện nhạc dùng chung. Client gửi `musicKey` khi lưu thiệp.

## Upload qua Backend

Trình chỉnh sửa gửi từng ảnh qua `POST /cards/:id/media` với bearer token. Gửi `FormData` có trường `file` kiểu File và tùy chọn `originalFilename` kiểu chuỗi. Client để trình duyệt hoặc Axios tạo multipart boundary.

Backend kiểm tra quyền sở hữu, đọc và xác thực ảnh, ghi object vào Tigris bằng key trong môi trường Backend, rồi đánh dấu media `READY` trong Neon. Response `201` chứa trực tiếp media `{id, originalFilename, mimeType, sizeBytes, status, url}` trong `data`. Dùng `id` để PATCH nội dung thiệp. Luồng này dùng kết nối Backend tới Tigris, còn URL hiển thị vẫn là URL GET đã ký. Trình duyệt không cần CORS trên bucket để gửi file qua endpoint này.

Với API qua Backend, metadata `limits.serverImageBytes` là 8 MiB ở local/VPS và 4 MiB trên Vercel. Vercel áp dụng giới hạn 4,5 MB cho toàn bộ request mặc định, gồm cả phần multipart. Giữ cấu hình reverse proxy VPS đủ cho cả ảnh và phần multipart. [Giới hạn Vercel Functions](https://vercel.com/docs/functions/limitations#request-body-size)

## Upload trực tiếp, chỉnh sửa và xuất bản

Presign và complete là các endpoint tương thích cho client đang dùng upload trực tiếp. Luồng này cần CORS trên Tigris nếu chạy từ trình duyệt.

1. Tạo thiệp nháp. Khi chọn ảnh, tạo một `uploadId` UUIDv4 bằng `crypto.randomUUID()` và gọi presign. Dùng lại `uploadId` cho lần retry của cùng một file.
2. Gửi file thô bằng PUT tới `upload.url` và giữ các header trong `upload.headers`. Trình duyệt tự tính Content-Length từ đối tượng File. Dùng đúng kích thước tệp đã khai báo. Không gửi bearer token hoặc cookie ứng dụng tới Tigris. Các loại được hỗ trợ là `image/jpeg`, `image/png`, `image/webp`, tối đa 8.388.608 byte. Backend giới hạn giải mã ở 20 triệu pixel để tránh ảnh nén nhỏ mở ra quá lớn.
3. Gọi complete sau PUT. Nếu kết quả PUT trước đó không rõ và lần retry trả 409/412 từ Tigris, gọi complete để xác định đã có ảnh hợp lệ chưa. URL PUT có hạn 5 phút và chỉ cho phép ghi khi object chưa tồn tại. Sau khi hết hạn, dùng một `uploadId` mới nếu còn cần upload. Có thể xóa media PENDING cũ. Gọi presign lại cho upload đã READY trả `{media, upload: null}`.
4. Sau khi complete trả READY, đưa `mediaId` vào nội dung và gọi PATCH. Khi xóa ảnh đang được tham chiếu, PATCH bỏ tham chiếu trước rồi gọi DELETE media.
5. Publish và dùng `slug` để dựng link public. **PATCH thiệp PUBLISHED cập nhật nội dung công khai ngay khi lưu.** Nội dung sau PATCH vẫn phải đủ điều kiện xuất bản. Nếu cần lưu nội dung chưa đủ, hủy xuất bản trước.
6. Unpublish đưa thiệp về DRAFT và trả 404 tại API public. Các URL ảnh đã ký từ trước có thể tiếp tục dùng đến khi hết hạn. URL GET public có hạn tối đa 5 phút, URL của chủ sở hữu tối đa 15 phút. Khi cần URL mới, gọi lại API chi tiết hoặc public.

Ví dụ phản hồi presign, các URL bên dưới là dữ liệu mock.

```json
{
  "data": {
    "media": {"id":"93c262ce-7cbe-481b-9db7-8a02099f036f","originalFilename":"nhat-ky.png","mimeType":"image/png","sizeBytes":1024,"status":"PENDING","url":null},
    "upload": {
      "method":"PUT",
      "url":"https://storage.example.test/upload",
      "headers":{"Content-Type":"image/png","If-None-Match":"*"},
      "expiresAt":"2026-12-24T12:05:00.000Z"
    }
  }
}
```

Payload mock công khai hoàn chỉnh. Dùng `data.content` làm props render. Caption có thể vắng mặt. `musicUrl` chỉ được trả về khi đã cấu hình và chọn nhạc, tương thích kiểu `musicUrl?: string` của ChristmasTemplate.

```json
{
  "data": {
    "templateKey":"christmas-01",
    "templateVersion":1,
    "slug":"tV-1lUBsCwDgmdzFZXPO9w",
    "content": {
      "senderName":"Anh",
      "recipientName":"Linh",
      "greetingTitle":"Giáng sinh ấm áp!",
      "message":"Cảm ơn vì đã cùng mình làm nên một năm thật đáng nhớ.",
      "coverPhotos":[{"mediaId":"93c262ce-7cbe-481b-9db7-8a02099f036f","url":"https://storage.example.test/cover.png","caption":"Mùa đông bên nhau"}],
      "memories":[{"mediaId":"2aef8606-cc07-4407-a08f-481c13203fe8","url":"https://storage.example.test/memory.webp"}],
      "floatingMessages":["Chúc bạn bình an","Merry Christmas!"]
    }
  }
}
```

## Lỗi và retry

| HTTP | Mã | Xử lý |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Kiểm tra DTO, tham số, template, định dạng hoặc kích thước khai báo |
| 401 | `UNAUTHORIZED` | Refresh access token hoặc đăng nhập lại |
| 404 | `NOT_FOUND` | Template/thiệp/media không tồn tại hoặc không thuộc quyền, hoặc thiệp chưa public |
| 409 | `CARD_INCOMPLETE` | Bổ sung nội dung cần thiết để public |
| 409 | `MEDIA_UNAVAILABLE` | Dùng media READY thuộc đúng thiệp |
| 409 | `MEDIA_IN_USE` | Bỏ tham chiếu trước khi xóa media |
| 409 | `UPLOAD_CONFLICT` / `UPLOAD_EXPIRED` | Dùng đúng metadata hoặc tạo uploadId mới |
| 409 | `UPLOAD_MISSING` | Kiểm tra PUT đã hoàn tất rồi gọi lại complete |
| 422 | `INVALID_IMAGE` | Upload ảnh JPEG, PNG hoặc WebP hợp lệ và đúng số byte |
| 503 | `STORAGE_UNAVAILABLE` | Thử lại khi storage khả dụng |
| 503 | `STORAGE_CLEANUP_PENDING` | Thiệp hoặc media đã rời khỏi API, Backend đã ghi tác vụ dọn object. Gọi lại DELETE để thử tiếp |
| 503 | `SERVICE_UNAVAILABLE` | Thử lại khi database khả dụng |

Lặp complete trên media READY trả trạng thái hiện tại. Lặp publish hoặc unpublish giữ trạng thái và thời điểm xuất bản khi phù hợp. DELETE trên tài nguyên đã xóa trả thành công nếu không còn dọn dẹp tức thời bị lỗi. Thiệp hoặc media của tài khoản khác trả 404. Tác vụ dọn object lưu trong PostgreSQL và có lệnh vận hành để thử lại ngoài tiến trình API.

## Cấu hình Backend và Tigris

Đặt `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL`, `AWS_REGION` và `TIGRIS_BUCKET_NAME` trên Backend. Dùng bucket private `thiep-storage` hiện có. Key chạy ứng dụng cần quyền đọc, ghi và xóa object trong prefix `cards/`. Nếu thiếu cấu hình storage, các thao tác cần ảnh trả 503. Tin nhắn và xác thực vẫn có thể sử dụng.

Bucket cần cho phép origin Frontend, phương thức `PUT`, `GET`, `HEAD` và các header `Content-Type`, `If-None-Match`, `Content-Length`. Trong `backend/`, dùng `npm run storage:cors` để kiểm tra, rồi `npm run storage:cors -- --apply` bằng key có quyền quản trị CORS của bucket. Script bổ sung rule cho các origin trong `CORS_ORIGINS` và giữ các rule khác. Nếu key Backend không có quyền quản trị, đặt rule trong Tigris Console bằng tài khoản quản trị. Giữ bucket private và truyền URL PUT cho trình duyệt với `credentials: "omit"`.

Tham khảo [Tigris CORS](https://www.npmjs.com/package/@tigrisdata/storage#setting-bucket-cors) và [quyền cấu hình CORS S3](https://docs.aws.amazon.com/AmazonS3/latest/API/API_GetBucketCors.html).

### Thư viện nhạc dùng chung

Admin thêm hoặc chỉnh nhạc trong mục **Thư viện nhạc** ở trang `/admin`. Backend tải file lên prefix `music/`, lưu danh mục trong PostgreSQL và hiển thị các bài đang bật trong trình chỉnh sửa. [Hướng dẫn trang quản trị](ADMIN.md)

Backend vẫn đọc cấu hình `MUSIC_CATALOG_JSON` từ các bản trước cho thiệp đã chọn nhạc theo cách đó. Ví dụ cấu hình cũ dùng một file trong bucket và một URL ngoài.

```dotenv
MUSIC_CATALOG_JSON='[{"key":"noel-piano","label":"Noel Piano","objectKey":"music/noel-piano.mp3"},{"key":"dem-dong","label":"Đêm Đông","url":"https://audio.example.com/dem-dong.mp3"}]'
```

Mỗi bài dùng một `key` chữ thường duy nhất, một tên `label` và một trong hai nguồn `objectKey` hoặc `url`. File Tigris hỗ trợ MP3, OGG, WAV và M4A. Bucket có thể giữ private vì Backend tự ký URL phát nhạc. URL Tigris hết hạn, nên tải lại thiệp hoặc trình chỉnh sửa để lấy URL mới nếu trang đã mở lâu. Giữ nguyên `key` của bài đã được chọn trong thiệp khi đổi tên hiển thị hoặc thay URL. `CHRISTMAS_MUSIC_URL` vẫn hỗ trợ bài cũ mang key `christmas-instrumental`. Trên Vercel hoặc VPS, đặt cùng biến trong môi trường chạy Backend.

Chạy `npm run db:migrate` trước khi đưa Backend Phase 2 vào phục vụ. Sau build, chạy `npm run storage:cleanup` khi cần xử lý tác vụ đến hạn. Lệnh xử lý tối đa 1.000 object mỗi lượt và có thể chạy lại. Tác vụ sau xóa được giữ cho một lượt quét nữa sau hạn PUT cộng 10 phút, để dọn ảnh có thể xuất hiện từ một upload đã được cấp quyền trước lúc xóa. Khi dùng Vercel, chạy lệnh từ máy vận hành có cùng biến môi trường.

Kiểm thử sử dụng PostgreSQL riêng và bucket hiện có. Đặt `TEST_DATABASE_URL` trỏ tới database kiểm thử đã migrate và `TEST_TIGRIS=1`, rồi chạy `npm run build` và `npm test`. Test chỉ tạo ảnh giả dưới UUID riêng. Đặt `TEST_REQUIRE_STORAGE_CORS=1` để preflight trở thành điều kiện bắt buộc, cùng `TEST_BROWSER_PATH` và `TEST_PLAYWRIGHT_MODULE` để thử public API trong Edge hoặc Chromium.
