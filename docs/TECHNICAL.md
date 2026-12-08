# Tài liệu kỹ thuật — JobLink (`joblink.bpe.com.vn`)

*Cập nhật lần cuối: 08/12/2026*

## 1. Tổng quan kiến trúc
- **Production (`https://joblink.bpe.com.vn`):** Hosting cPanel iNET (`turboweb-102303.inet.vn:2083`), docroot `public_html/joblink.bpe.com.vn`, chạy **PHP 8.3 (`ea-php83`) + PDO SQLite** (không cần `.htaccess` rewrite, không cần `npm install`).
- **Local Dev (`http://127.0.0.1:8787`):** `node server/dev.mjs` chạy `node server/build_php.mjs` rồi khởi động `php -S` với docroot `php/` — **cùng mã PHP với production** (Auth, OAuth, RBAC, rate limit). Dữ liệu ở `.local/php-data/` (`joblink.sqlite`, `config.json` tùy chọn, `mail.log`). Biến môi trường: `PORT`, `HOST`, `PHP_BIN` (đường dẫn `php.exe` trên Windows), `BPE_ADMIN_EMAIL` (mặc định `admin@joblink.local`), `OPENAI_API_KEY`, `SKIP_BUILD=1`. Khi đặt `JOBLINK_MAIL_LOG` (dev.mjs tự đặt), `jl_send_mail()` ghi email ra file thay vì gửi — dùng để lấy link xác thực/đặt lại mật khẩu local; production không đặt biến này.
- **Dữ liệu động 100%:** Đã bỏ toàn bộ dữ liệu mẫu cứng (`samples.json`). Khách chưa đăng nhập được xem công khai toàn bộ việc làm, hồ sơ nhận việc, danh mục ngành đào tạo và cộng đồng; chỉ yêu cầu đăng nhập khi thực hiện thao tác ghi (`POST`).

## 2. Cấu trúc thư mục & Build
| Đường dẫn | Vai trò |
|---|---|
| `php/bootstrap.php` | Khởi tạo SQLite (tự migrate cột hồ sơ & phân quyền), đọc config ngoài `public_html`, RBAC `jl_can()`/`jl_require_cap()`, `jl_read_state()`, `jl_mutate()` |
| `php/auth_lib.php` | Rate limit (`auth_attempts`), kiểm tra mật khẩu mạnh, token xác thực/reset 1 lần, SMTP/`mail()` |
| `php/api/auth.php` | `GET` (trạng thái + `?verify=`), `POST` (`register` kèm chọn `role`, `login` chặn tài khoản `locked`, `updateProfile`, `logout`, `logoutAll`, `forgotPassword`, `resetPassword`, `changePassword`, `resendVerify`) |
| `php/api/oauth/google.php` | Khởi tạo luồng Google OAuth 2.0 + cookie `state` chống CSRF |
| `php/api/oauth/google_callback.php` | Xác thực `state`, đổi `code`, kiểm tra `email_verified`, tự liên kết/tạo tài khoản |
| `php/api/state.php` | `GET` công khai (khách hoặc user), `POST` bắt buộc đăng nhập (mọi nghiệp vụ JobLink) |
| `php/api/dossier.php` | `GET` bộ hồ sơ CV + tệp đính kèm (bắt buộc đăng nhập) |
| `php/api/admin.php` | `GET`/`POST` bảng điều hành tuyển dụng & `ops_log` (chỉ `isAdmin`) |
| `php/index.php`, `php/admin/index.php` | Trang chủ SPA (tự động cache-bust `?v=filemtime` cho `styles.css`/`app.js` + `Cache-Control: no-store` + inline `<style>` ẩn cứng `#nav-links`/`.nav-post`/`.nav-burger` khi chưa đăng nhập để chống cache CSS cũ và tránh flash; khi đã đăng nhập `body.is-authed` hiển thị đủ thanh điều hướng 1 hàng theo vai trò + menu rút gọn `<= 1220px`; Hero Banner tích hợp tìm việc nhanh) và trang quản trị `/admin/` |
| `web/` | Nguồn frontend (`index.html`, `styles.css` — hệ thống thiết kế Royal Blue `#1459c5` / Deep Navy `#0f172a` / Emerald `#0f766e` chuẩn WCAG AA, 44px touch targets, `tabular-nums`, `prefers-reduced-motion`, `banner.css`, `auth.css`, `app.js`, `dossier.js`, `free.js`, `auth.js`, `admin.js`) |
| `assets/banners/joblink-hero/` | Bản xem trước độc lập Hero Banner 1920×600 (`joblink-hero-1920x600.html`) |
| `server/build_php.mjs` | Build asset frontend (ghép `styles.css` + `banner.css` + `auth.css` vào `php/styles.css`, ghép JS vào `php/app.js` và `php/admin.js`, sao chép `server/education.json`) |
| `server/dev.mjs` | Chạy local bằng PHP built-in server trên `php/` (xem mục 1) |
| `server/build.mjs`, `server/worker.mjs`, `dist/` | Bản Worker cũ (ChatGPT Sites), không còn dùng |
| `scripts/deploy_joblink.py` | Deploy cPanel UAPI (mặc định `--dry-run`; `--apply` để upload; `--sync-oauth` để nạp OAuth) |
| `tests/php/` | Test tự động API PHP bằng `node:test` (không cần `npm install`): `harness.mjs` chạy `php -S` trên `php/` với SQLite tạm (`JOBLINK_DATA_DIR`) + cookie jar; `auth.test.mjs` (đăng ký, đăng nhập, rate limit, phiên, CSRF, token verify/reset, đổi mật khẩu), `rbac.test.mjs` (ma trận 4 vai trò, `/api/admin.php`, khóa/cấp quyền, IDOR `dossier.php`), `deals.test.mjs` (chào giá, chọn báo giá, các bước giao việc, mời ứng viên). Không nằm trong `php/` nên không bị deploy |
| `docs/CODEX_HANDOFF.md` | Tài liệu bàn giao dự án và tóm tắt phiên trò chuyện từ Antigravity (`07/12/2026`) sang Codex |

## 3. Cơ sở dữ liệu (SQLite — ngoài `public_html`)
- **Đường dẫn production:** `/home/fobeifiwhosting/joblink_data/joblink.sqlite` (chế độ `WAL`, `busy_timeout = 5000`).
- **Nhóm bảng xác thực, trang cá nhân & phân quyền (RBAC):**
  - `users (id, email UNIQUE, name, password_hash, email_verified, role, status, phone, location, headline, bio, skills, website, created, updated_at)`
  - `oauth_identities (provider, provider_uid, user_id, email, created)`
  - `sessions (token_hash, user_id, expires)` — lưu SHA-256 hash của token CSPRNG 32 byte
  - `auth_tokens (token_hash, user_id, purpose, expires, used)` — `verify` (24h), `reset` (15 phút)
  - `auth_attempts (key, count, reset_at)` — giới hạn 5 lần / 15 phút
- **Ma trận phân quyền (RBAC — kiểm tra cứng ở `php/bootstrap.php`):**
  - `candidate` (Ứng viên / Freelancer): ứng tuyển, chào giá, hồ sơ nhận việc, phỏng vấn, CV, tin tìm việc, lưu việc, cộng đồng.
  - `employer` (Nhà tuyển dụng / Doanh nghiệp): đăng việc, mời chào giá, hồ sơ doanh nghiệp, chọn gói, chọn báo giá/nghiệm thu, lưu việc, cộng đồng.
  - `both` (Cả hai): đầy đủ quyền `candidate` + `employer` (không vào `/admin/`).
  - `admin` (Quản trị BPE — gán qua `BPE_ADMIN_EMAIL` hoặc `adminUser`): toàn quyền + quản trị `/admin/` (đổi vai trò, khóa/mở khóa tài khoản, tự thu hồi session khi khóa; chặn tự khóa chính mình).
- **Nhóm bảng nghiệp vụ JobLink:** `profiles`, `jobs`, `posts`, `comments`, `deals`, `deposits`, `saved_jobs`, `partners`, `referrals`, `businesses`, `candidate_posts`, `dossiers`, `admin_events`, `free_cards`, `bid_contact`, `free_invites`, `ops_log`.

## 4. Cấu hình Production (`/home/fobeifiwhosting/joblink_data/config.json`)
File JSON nằm ngoài `public_html`, hỗ trợ các khóa:
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`: Google OAuth 2.0 (Redirect URI: `https://joblink.bpe.com.vn/api/oauth/google_callback.php`).
- `BPE_ADMIN_EMAIL`: Email được cấp quyền vào `/admin/` và `/api/admin.php`.
- `OPENAI_API_KEY`: Kích hoạt tính năng phỏng vấn AI.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`: Tùy chọn gửi email SMTP (nếu bỏ trống sẽ fallback sang PHP `mail()`).

## 5. Lệnh vận hành & Deploy
- Chạy local (giống production): `node server/dev.mjs` → `http://127.0.0.1:8787`
- Build lại bản PHP sau khi sửa `web/`: `node server/build_php.mjs`
- Kiểm tra cú pháp JS: `node --check php/app.js`
- Chạy test API PHP (cần PHP 8.3 CLI có `pdo_sqlite` trong PATH, hoặc đặt `PHP_BIN`; Node ≥ 22.5): `node --test "tests/php/*.test.mjs"` — chạy 1 file: `node --test tests/php/deals.test.mjs`. Thiếu PHP thì các suite tự `skip` kèm lý do.
- Ghi chú hành vi đã khóa bằng test: phản hồi `POST register`/`login` trả `user: null` (cookie phiên chưa có trong cùng request) — frontend luôn gọi lại `loadState()` nên không ảnh hưởng; mọi tin đăng qua `job` đều là tin tự do (`free_cards`) nên `apply` luôn bị chuyển sang `bid`.
- Deploy thử (dry-run): `python scripts/deploy_joblink.py --deploy --dry-run`
- Deploy thật lên `joblink.bpe.com.vn`: `python scripts/deploy_joblink.py --deploy --apply`
- Nạp lại Google OAuth vào `joblink_data/config.json`: `python scripts/deploy_joblink.py --sync-oauth --apply`

## 6. Bộ rule AI của project
- `AGENTS.md` là nguồn rule duy nhất; `CLAUDE.md` chỉ nạp `@AGENTS.md`; `GEMINI.md` trỏ về `AGENTS.md` và tóm tắt quy chuẩn giao diện.
- 08/12/2026: hợp nhất gói `JobLink-FINAL` (v6, chỉ tài liệu). Đã lấy: điều kiện nghiệp vụ riêng (phạm vi đối tác, hồ sơ theo phiên bản lúc nộp, điểm AI chỉ sơ bộ, tiền chống trùng), quy tắc migration/dữ liệu cá nhân/trạng thái UI, cách xử lý khi thiếu công cụ; thêm `docs/QA-QC.md` (ma trận QC-01…09 đã chỉnh cho dự án chưa có staging/CI) và `docs/SKILLS.md` (danh mục rút gọn). Đã bỏ: nhật ký mã `JL-YYYYMMDD-NN` + `CHANGELOG.md` cho mọi yêu cầu, khung mở đầu bằng emoji, phân vai đội lớn và phiếu GO/NO-GO.
- **Chưa chốt:** gói FINAL mô tả stack đề xuất Next.js + FastAPI + PostgreSQL, khác code thật PHP 8.3 + SQLite. Rule hiện ghi xung đột và yêu cầu làm theo code thật cho tới khi người dùng quyết định.
