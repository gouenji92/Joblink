# Bàn giao dự án & phiên trò chuyện JobLink sang Codex

*Ngày bàn giao: 08/12/2026 · Nguồn: phiên Antigravity `b1897d0f-f2bb-48dd-b858-93db1713742b` (07/12/2026)*

## 1. Trạng thái hiện tại của dự án
- **Thư mục gốc:** `d:\Project\Joblink` (không phải git repo; bỏ qua không đọc/index `.agents/`, `dist/`, `.local/`, `*.db`, `*.sqlite`).
- **Production live:** `https://joblink.bpe.com.vn` — chạy **PHP 8.3 (`ea-php83`) + PDO SQLite** (`/home/fobeifiwhosting/joblink_data/joblink.sqlite` ngoài `public_html`), docroot `public_html/joblink.bpe.com.vn`.
- **Local Dev:** `http://127.0.0.1:8787` (`node server/dev.mjs` → `php -S` trên `php/`, DB `.local/php-data/joblink.sqlite`). Từ 08/12/2026 local chạy cùng mã PHP với production.
- **Dữ liệu động 100%:** Đã loại bỏ toàn bộ dữ liệu mẫu cứng (`samples.json`). Khách chưa đăng nhập xem công khai việc làm, hồ sơ, ngành đào tạo, cộng đồng; các thao tác ghi (`POST`) yêu cầu đăng nhập (`401`).
- **Bộ rules & skills sẵn có cho Codex:** `AGENTS.md` ở gốc repo và 24 skill chuẩn trong `.agents/skills/`.

## 2. Tóm tắt đầy đủ phiên trò chuyện trước (07/12/2026)

| Bước | Yêu cầu người dùng | Kết quả đã thực hiện |
|---|---|---|
| 1 | Clone đầy đủ skill & rule từ project khác | Đã copy 24 skill vào `.agents/skills/` và tạo `AGENTS.md`, `CLAUDE.md`, `GEMINI.md` (cô lập phạm vi `d:\Project\Joblink`). |
| 2 | Giải nén mã nguồn sơ bộ `JobLink_Source_20261207.zip` | Giải nén 20 file gốc (`server/`, `web/`, `drizzle/`, `dist/`, `README_VI.md`, `.openai/hosting.json`) vào `d:\Project\Joblink`. |
| 3 | Mở bản local để xem | Tạo `server/dev.mjs` (Node 24 + `node:sqlite` + 6 migration `drizzle/`), chạy thử trên `http://127.0.0.1:8787` (HTTP `200`). |
| 4 | Đưa lên hosting BPE `joblink.bpe.com.vn` | Chuyển đổi backend sang PHP 8.2+ & PDO SQLite (`php/`), tạo `server/build_php.mjs` và `scripts/deploy_joblink.py` (cPanel UAPI, mặc định `--dry-run`, đọc thông tin cPanel từ env ngoài repo khi deploy), chuyển domain sang `ea-php83` và deploy lên `https://joblink.bpe.com.vn`. |
| 5 | Chuyển hoàn toàn thành web động | Bỏ dữ liệu mẫu cứng khỏi `php/bootstrap.php` và `server/worker.mjs`; mở `GET` công khai cho khách, bắt buộc đăng nhập ở `POST`, hiển thị empty state rõ ràng trong `web/app.js`. |
| 6 | Nâng cấp Auth đạt chuẩn + đăng nhập Gmail (OAuth có sẵn trên máy) | Tạo `php/auth_lib.php`, `php/api/auth.php`, `php/api/oauth/google.php`, `php/api/oauth/google_callback.php`, `web/auth.js`: rate limit 5 lần/15 phút, xác thực email, quên/đặt lại mật khẩu token 1 lần, đổi mật khẩu hủy phiên khác, Google OAuth 2.0 (CSRF `state` cookie `HttpOnly`, đồng bộ OAuth từ `VocabApp` vào `joblink_data/config.json` ngoài `public_html`). |
| 7 | Hỏi cào realtime TopCV / VietnamWorks | Đã giải thích lý do kỹ thuật/bảo mật/pháp lý không hỗ trợ vượt Cloudflare/WAF/CAPTCHA từ hosting dùng chung BPE. |
| 8 | Cập nhật rule: vừa phát triển vừa cập nhật tài liệu kỹ thuật | Thêm quy tắc mục 1.5 vào `AGENTS.md`, `CLAUDE.md`, `GEMINI.md` và tạo `docs/TECHNICAL.md`. |
| 9 | Thêm Trang cá nhân + Phân quyền (RBAC) | Bổ sung cột hồ sơ/vai trò bảng `users`, `jl_can()`/`jl_require_cap()` cho 4 vai trò (`candidate`, `employer`, `both`, `admin`), API `updateProfile` và `adminUser`, giao diện Trang cá nhân + tab **Tài khoản & Phân quyền** trong `/admin/`. |
| 10 | Thiết kế Banner & giao diện Đăng ký/Đăng nhập | Tạo `web/banner.css`, `web/auth.css`, `assets/banners/joblink-hero/joblink-hero-1920x600.html`; nâng cấp Hero Banner & split-panel Auth UI (`1440px` & `375px`, WCAG AA ≥ 4.5:1, `tabular-nums`, 44px touch targets). |
| 11 | Sửa navbar Auth + thêm dải banner quảng cáo + click logo về trang chủ + nâng cấp Hero | Khóa header 1 hàng, đồng bộ nút `Đăng nhập`/`Đăng ký`, đổi `<button class="brand" data-view="jobs">` để click logo về trang chủ; nâng cấp Hero Banner tích hợp thanh tìm việc nhanh + thẻ showcase nổi. |
| 12 | Ẩn `#nav-links` khi chưa đăng nhập + sửa lỗi cache còn hiện menu | Thêm `hidden` trên `#nav-links`, `.nav-post`, `.nav-burger`; `syncRoleNav()` bật `body.is-authed` khi đăng nhập. Sau khi user báo vẫn thấy menu do cache, thêm `Cache-Control: no-store`, cache-busting `?v=<?= @filemtime(...) ?>` cho `styles.css`/`app.js`, và `<style>` ẩn cứng khi chưa có `body.is-authed` trong `php/index.php` rồi deploy lại. |

## 3. Việc còn mở / lưu ý vận hành
1. **Google Cloud Console (chưa xác nhận thực tế):** Cần bảo đảm Authorized Redirect URI `https://joblink.bpe.com.vn/api/oauth/google_callback.php` đã được thêm vào OAuth Client dùng chung với `VocabApp`, và thử bấm đăng nhập Google trực tiếp trên trình duyệt thường.
2. **OneShield Bot Protection trên iNET:** Hosting `202.92.5.49` chặn request tự động từ script/headless browser bằng HTTP `403` (`x-injected-by: oneshield-bot-protection`), nên kiểm chứng giao diện/API live trên `https://joblink.bpe.com.vn` cần kiểm tra trên trình duyệt thật của người dùng hoặc kiểm tra local tại `http://127.0.0.1:8787`.
3. **Config production (`/home/fobeifiwhosting/joblink_data/config.json`):** Nếu cần bật quyền quản trị `/admin/` (`BPE_ADMIN_EMAIL`), phỏng vấn AI (`OPENAI_API_KEY`) hoặc gửi mail SMTP (`SMTP_*`, `MAIL_FROM`), cấu hình trực tiếp trong file JSON ngoài `public_html` (không lưu secret trong repo).
4. **Local dev:** Đã thống nhất (08/12/2026): `server/dev.mjs` chạy mã `php/` qua `php -S`; `server/worker.mjs` không còn dùng.

## 4. Lệnh thường dùng
- Build bản PHP sau khi sửa `web/`: `node server/build_php.mjs`
- Kiểm tra cú pháp JS: `node --check php/app.js; node --check php/admin.js`
- Chạy local: `node server/dev.mjs`
- Deploy dry-run / apply: `python scripts/deploy_joblink.py --deploy --dry-run` → (chỉ `--apply` sau khi người dùng xác nhận)
