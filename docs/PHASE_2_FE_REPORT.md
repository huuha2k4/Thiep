# THIEP – Phase 2.1 Frontend Acceptance Report (`christmas-01`)

## 1. Phạm vi đã hoàn thành

- Xây dựng hoàn chỉnh mẫu thiệp Giáng sinh tương tác **`christmas-01`** theo kiến trúc template độc lập tại `frontend/src/templates/christmas/christmas-01/`.
- Thiết lập route demo công khai **`/demo/christmas-01`** (lazy-loaded, `meta: { standalone: true }`) hiển thị toàn viewport, không chứa header, footer hay sidebar quản trị.
- Không chỉnh sửa Backend, database, Prisma migration hay luồng Authentication hiện có (`/`, `/login`, `/register`, `/dashboard`).

## 2. Danh sách Component & Composable

| Thành phần | Đường dẫn | Vai trò |
| :--- | :--- | :--- |
| `ChristmasTemplate.vue` | `frontend/src/templates/christmas/christmas-01/ChristmasTemplate.vue` | Điều phối tổng thể 6 trạng thái trải nghiệm, nền radial burgundy nhiều lớp, vignette, grain, `visibilitychange`, `prefers-reduced-motion`, nút Phát lại. |
| `ChristmasTree.vue` | `frontend/src/templates/christmas/christmas-01/components/ChristmasTree.vue` | Dựng cây thông 2 lớp (`tree-dark.webp` + `tree-lit.webp`), reveal mask mềm từ dưới lên đồng bộ với dải sáng, đèn twinkle bất đồng bộ. |
| `ChristmasCornerDecorations.vue` | `frontend/src/templates/christmas/christmas-01/components/ChristmasCornerDecorations.vue` | Bốn cụm trang trí góc viewport (nhánh thông, quả châu vàng, tuần lộc vàng, hộp quà), `pointer-events: none`, xuất hiện khi thắp sáng và ẩn/mờ khi chuyển cảnh thiệp & album. |
| `SpiralLight.vue` | `frontend/src/templates/christmas/christmas-01/components/SpiralLight.vue` | Tính toán đường xoắn ốc 3D chiếu 2D (4.25 vòng), tách 2 layer `back` và `front` tạo chiều sâu luồn trước/sau tán lá, phát tọa độ đầu sáng. |
| `StarGlow.vue` | `frontend/src/templates/christmas/christmas-01/components/StarGlow.vue` | Ngôi sao 5 cánh 10 mặt vát 3D vàng kim có chiều sâu, lõi sáng trắng vàng và tia sáng mảnh tinh tế. |
| `TreeLightsCanvas.vue` | `frontend/src/templates/christmas/christmas-01/components/TreeLightsCanvas.vue` | Canvas 2D dựng 108 bóng đèn LED nhỏ (vàng ấm, trắng kem, đỏ, xanh) bám trên tán cây với chu kỳ nhấp nháy độc lập. |
| `SnowCanvas.vue` | `frontend/src/templates/christmas/christmas-01/components/SnowCanvas.vue` | Canvas 2D (`pointer-events: none`, giới hạn DPR <= 2) tách lớp tuyết `back` (sau cây), `front` (midground + foreground blur) và bụi ánh sáng vàng. |
| `GreetingBook.vue` | `frontend/src/templates/christmas/christmas-01/components/GreetingBook.vue` | Cuốn thiệp giấy kem 2 trang với CSS `perspective` + `rotateY`, gáy sách, họa tiết góc, khung Polaroid có băng dính và lời chúc tiếng Việt. |
| `MemoryGallery.vue` | `frontend/src/templates/christmas/christmas-01/components/MemoryGallery.vue` | Album scrapbook Giáng sinh kết hợp 3 kiểu trình bày (Polaroid lớn, Photostrip dọc, cụm 2 ảnh lệch), hỗ trợ 1–10 ảnh, Lightbox giữ nguyên vị trí cuộn. |
| `FloatingMemories.vue` | `frontend/src/templates/christmas/christmas-01/components/FloatingMemories.vue` | Không gian kỷ niệm 3D `(x, y, z)` chiếu phối cảnh 2D với 3 tầng chiều sâu (`far`, `middle`, `near`), hỗ trợ xem ảnh và phát lại từ đầu. |
| `MusicControl.vue` | `frontend/src/templates/christmas/christmas-01/components/MusicControl.vue` | Điều khiển nhạc nền duy nhất 1 audio instance, chỉ phát sau tương tác hợp lệ của người nhận, xử lý lỗi tải an toàn. |
| `MerryChristmasTitle.vue` | `frontend/src/templates/christmas/christmas-01/components/MerryChristmasTitle.vue` | Tiêu đề *Merry Christmas* với hiệu ứng ánh sáng chạy qua chữ, chỉ xuất hiện sau khi camera lùi về toàn cảnh cây thông. |
| `useChristmasTimeline.ts` | `frontend/src/templates/christmas/christmas-01/composables/useChristmasTimeline.ts` | GSAP Timeline điều phối camera hợp nhất và các trạng thái (`tree-base`, `tree-lighting`, `star-glow`, `full-tree-reveal`, `title-reveal`, `book-ready`, `book-zoom`, `book-opening`, `letter-reading`, `gallery`, `memory-space`). |
| `useParticles.ts` | `frontend/src/templates/christmas/christmas-01/composables/useParticles.ts` | Khởi tạo tuyết 3 lớp và bụi vàng theo mật độ thiết bị. |
| `types.ts` & `demo-data.ts` | `frontend/src/templates/christmas/christmas-01/` | Model `ChristmasCardContent` tách biệt khỏi UI và bộ dữ liệu demo tiếng Việt hoàn chỉnh. |

## 3. Công nghệ hiệu ứng

- **Vue 3 Composition API + TypeScript** kết hợp state machine `requestAnimationFrame` (`useChristmasTimeline.ts`).
- **HTML5 Canvas 2D** cho tuyết rơi đa tầng, bụi vàng phát sinh theo đầu dải sáng (`SnowCanvas.vue`) và dải ánh sáng xoắn ốc 2 lớp chiều sâu (`SpiralLight.vue`).
- **CSS Masking & 3D Transforms**: `linear-gradient` mask mềm cho quá trình thắp sáng cây thông từ dưới lên; `perspective` + `rotateY` + `transform-origin` tại gáy sách cho hiệu ứng mở cuốn thiệp.
- **Phép chiếu phối cảnh 2D từ tọa độ 3D `(x, y, z)`** cho không gian kỷ niệm chuyển động (`FloatingMemories.vue`).

## 4. Danh sách tài nguyên và nguồn / giấy phép

Tất cả tài nguyên hình ảnh và âm thanh được lưu cục bộ trong `frontend/src/templates/christmas/christmas-01/assets/` (không hotlink ngoài):

| Tài nguyên | Định dạng | Nguồn / Giấy phép |
| :--- | :--- | :--- |
| `tree-lit-only.webp`, `tree-dark-only.webp`, `gifts-base.webp` | WebP (RGBA) | Cây thông 2 lớp sáng/tối và lớp hộp quà dưới gốc cây tách riêng (tạo gốc bằng `gemini-nano-banana-3` và xử lý alpha nội bộ). |
| `corner-top-left.webp`, `corner-top-right.webp`, `corner-bottom-left.webp`, `corner-bottom-right.webp` | WebP (RGBA) | Cụm nhánh thông, quả châu vàng, tuần lộc vàng và hộp quà cho 4 góc màn hình (tạo gốc bằng `gemini-nano-banana-3` và xử lý tách nền alpha nội bộ). |
| `cover-1.webp`, `cover-2.webp` | WebP | Ảnh demo tạo gốc bằng Image Generation (`gemini-nano-banana-3`) cho dự án Thiep. |
| `memory-1.webp` .. `memory-6.webp` | WebP | Bộ 6 ảnh kỷ niệm Giáng sinh tạo gốc bằng Image Generation (`gemini-nano-banana-3`) cho dự án Thiep. |
| `christmas-waltz.wav` | WAV (22050Hz, 16-bit) | Bản nhạc hộp âm nhạc Giáng sinh (celesta & warm strings waltz) tổng hợp gốc bằng Python cho dự án Thiep, không vướng bản quyền. |

## 5. Các phân cảnh thực tế & Thời lượng animation

1. **`idle`**: Nền burgundy tối, cây thông tối rõ cấu trúc, tuyết 3 lớp rơi nhẹ, nút *Thắp sáng cây thông*.
2. **`tree-lighting` (~5.3 giây)**:
   - `0 – 0.9s`: Ánh sáng tụ lại ở gốc cây.
   - `0.9 – 5.3s`: Dải sáng vàng trắng xoắn 4.25 vòng từ gốc lên đỉnh, thắp sáng dần các tầng tán lá và rơi bụi vàng.
3. **`star-reveal` (~2.9 giây)**:
   - `0 – 1.4s`: Ngôi sao bùng sáng với sóng ánh sáng lan tỏa và cụm bụi vàng.
   - `1.4 – 2.9s`: Cây duy trì trạng thái sáng và đèn twinkle bất đồng bộ, tự động chuyển mượt sang cuốn thiệp (hoặc mở ngay bằng nút).
4. **`letter` (`GreetingBook`)**: Cây phóng nhẹ và lùi làm nền, cuốn thiệp mở bìa 3D (~1.15s), hiển thị 2 ảnh Polaroid và lời chúc tiếng Việt, giữ ổn định để người nhận đọc.
5. **`gallery` (`MemoryGallery`)**: Album scrapbook với 3 kiểu trình bày, parallax nhẹ khi cuộn và Lightbox xem ảnh lớn.
6. **`memory-space` (`FloatingMemories`)**: Không gian ảnh Polaroid và lời chúc ngắn bay theo 3 lớp chiều sâu, kèm nút quay lại album và *Phát lại từ đầu*.

## 6. Kết quả kiểm tra Responsive & Trình duyệt

Kiểm tra trực tiếp trên bản build production (`vite preview`) bằng Playwright (Edge headless):

- **Desktop (`1440×900`)**: Đầy đủ 6 phân cảnh, cuốn thiệp 2 trang cân đối, không có thanh cuộn ngang (`scrollWidth <= innerWidth`).
- **Tablet (`768×1024`)**: Cuốn thiệp 2 trang hiển thị gọn gàng với cây thông và hộp quà phía sau.
- **Mobile (`390×844`, `360×780`)**: Cuốn thiệp chuyển sang bố cục dọc dễ đọc, không cắt chữ, không tràn ngang (`scrollWidth <= innerWidth`), nút điều khiển nhạc và phát lại gọn ở 2 góc với `safe-area-inset`, ngôi sao căn đúng đỉnh cây trên tỉ lệ 3:4.
- **Auth & Routes hiện tại**: Truy cập `/dashboard` khi chưa đăng nhập vẫn chuyển hướng về `/login?redirect=/dashboard` bình thường.

## 7. Kết quả Build, Lint và Typecheck

Chạy tại `frontend/` sau chỉnh sửa cuối cùng:
- `npm run typecheck` (`vue-tsc --noEmit`): **PASS (0 lỗi)**.
- `npm run lint` (`eslint .`): **PASS (0 lỗi)**.
- `npm run build` (`vite build`): **PASS** (`ChristmasDemoView` được tách chunk lazy-load `40.21 kB`, gzip `13.44 kB`).

## 8. Ảnh minh chứng từng phân cảnh

Lưu tại `docs/screenshots/christmas-01/`:
- `01-tree-base-closeup.png` .. `11-mobile-letter.png` – Ảnh chụp từng pha camera trên Desktop (`1440×900`) và Mobile (`390×844`)
- `christmas-01-choreography.webm` – Video ghi hình toàn bộ trình tự camera GSAP từ `tree-base` đến `memory-space`

## 9. Đường dẫn mở demo & Cách chạy local

```bash
cd frontend
npm install
npm run dev
```

Mở trình duyệt tại: `http://localhost:5173/demo/christmas-01` (hoặc `http://localhost:4173/demo/christmas-01` khi chạy `npm run preview`).

## 10. Các hạn chế hiện tại & Phần cần phối hợp với Codex khi nối API

- **Hạn chế**:
  - Số lượng particle trên Canvas đã giới hạn theo độ rộng màn hình và `hardwareConcurrency` để giữ mượt trên mobile; FPS thực tế trên thiết bị di động vật lý tầm trung chưa được đo trực tiếp (mới kiểm nghiệm trên desktop headless).
  - Trong `vite preview` độc lập (khi Backend chưa chạy trên port `3000`), `App.vue` gọi `auth.restore()` nền tạo request `/api/v1/auth/refresh` bị lỗi 403/proxy, không ảnh hưởng tới hiển thị của `/demo/christmas-01`.
- **Phối hợp với Codex khi nối API**:
  - Mapping API contract của thiệp Giáng sinh (ví dụ `GET /api/v1/cards/:slug`) sang interface `ChristmasCardContent` trong `types.ts` thông qua một adapter nhỏ ở tầng view (`CardView.vue`), không cần sửa các component hiệu ứng.
  - Chuẩn hóa URL ảnh từ Tigris Object Storage (hỗ trợ tối đa 2 ảnh bìa và 1–10 ảnh album) và trường `musicUrl` tùy chọn.
