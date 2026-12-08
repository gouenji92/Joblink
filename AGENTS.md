# AGENTS.md — Joblink (`Joblink`)

Rules ưu tiên cao nhất cho project `Joblink`. Mục tiêu: **ít token nhất, đúng lỗi, đúng ý, không đụng chạm project khác**.

## 0. Bản đồ project & Cô lập tuyệt đối
- **Phạm vi:** Chỉ thao tác trong thư mục `Joblink/` (`d:\Project\Joblink`). Tuyệt đối không đọc/sửa/deploy sang các project khác (`Schedule`, `Account-Management`, `Salary-Management`, `BPE-Ecosystem`, `VocabFlow2`, ...).
- **Trạng thái hiện tại:** Production live trên `https://joblink.bpe.com.vn` (PHP 8.3 `ea-php83` + PDO SQLite, Google OAuth 2.0, RBAC 4 vai trò); Local Dev trên `http://127.0.0.1:8787` (`node server/dev.mjs` chạy `php -S` trên chính thư mục `php/`, cùng mã Auth/OAuth/RBAC với production; cần PHP 8.2+ có `pdo_sqlite`, không dùng `npm install`). Xem chi tiết kiến trúc & ngữ cảnh bàn giao tại `docs/TECHNICAL.md` và `docs/CODEX_HANDOFF.md`.
- **Cấu trúc chính:**
  - `server/dev.mjs`: Máy chủ dev local — build `php/` rồi chạy `php -S 127.0.0.1:8787 -t php` với `JOBLINK_DATA_DIR=.local/php-data` (DB `joblink.sqlite`, email ghi ra `mail.log`).
  - `server/worker.mjs`: Backend Worker cũ (ChatGPT Sites, tin header `oai-authenticated-*`) — không còn dùng cho local hay production.
  - `server/build.mjs`, `server/build_php.mjs`: Script dựng `dist/server/index.js` (Worker/local) và bundle tài nguyên `php/` (`styles.css`, `app.js`, `admin.js`, `education.json`).
  - `server/samples.json`, `server/education.json`: Dữ liệu mẫu tham chiếu (đã bỏ khỏi luồng động) và danh mục giáo dục.
  - `web/`: Giao diện thuần (`index.html`, `styles.css`, `banner.css`, `auth.css`, `app.js`, `auth.js`, `dossier.js`, `free.js`, `admin.js`).
  - `assets/banners/joblink-hero/`: Bản xem trước độc lập Hero Banner `1920×600`.
  - `drizzle/`: Migration SQL cho D1/local (`0000_joblink.sql` → `0005_admin.sql`).
  - `dist/server/index.js`: Bản build đầu ra (sinh tự động bởi `node server/build.mjs`, không sửa tay).
  - `.openai/hosting.json`: Cấu hình tham chiếu dự án hosting + D1 ban đầu.
  - `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`: Bộ rules và quy chuẩn thiết kế/kỹ thuật của project.
  - `docs/TECHNICAL.md`, `docs/CODEX_HANDOFF.md`: Tài liệu kỹ thuật sống (cập nhật sau mỗi lệnh có thay đổi) và tài liệu bàn giao phiên từ Antigravity sang Codex.
  - `php/`: Bản chạy production PHP 8.3 & PDO SQLite trên `https://joblink.bpe.com.vn`.
  - `tests/php/`: Test tự động API PHP (`node:test` + `php -S` + SQLite tạm): đăng nhập, phân quyền, chọn báo giá. Chạy `node --test "tests/php/*.test.mjs"`.
  - `scripts/deploy_joblink.py`: Script deploy cPanel UAPI (mặc định `--dry-run`, `--apply` mới upload).
  - `.agents/skills/`: Bộ 24 skill chuẩn đồng bộ từ các project khác (bản copy, không sửa, không index).
- **Bỏ qua, không đọc, không index:** `.agents/`, `node_modules/`, `graphify-out/cache/`, `dist/`, `*.zip`, `*.db`, `*.sqlite`.

## 1. Quy trình làm việc
1. **Đầu phiên:** Áp dụng `using-superpowers` và `ponytail` (giải pháp nhỏ nhất, giải quyết trọn vẹn bài toán). Việc nối tiếp phiên cũ → `claude-mem:mem-search` (nếu có) trước khi đọc code.
2. **Tra cứu gọn:** Dùng bản đồ mục 0 → nếu có `.codegraph/` thì ưu tiên `codegraph_explore` (kết quả = đã Read, không grep lại) → `graphify` nếu có `graphify-out/` → mới Read/Grep. Cấm quét toàn repo (`ls -R`, `find .`), không mở file >300 dòng mà không có offset/limit.
3. **Chọn Skill đúng việc:**
   - Khởi tạo tính năng mới / kiến trúc nhiều bước → `brainstorming` (nếu còn mơ hồ) → `writing-plans` → `executing-plans`.
   - Sửa nhỏ rõ ràng → `ponytail`.
   - Bug / lỗi → `systematic-debugging` (tái hiện + ghi root cause 1 câu trước khi sửa) → `test-driven-development` (test tái hiện RED) → `verification-before-completion`.
   - UI / màu / layout → `ui-ux-pro-max` (tương phản WCAG AA ≥ 4.5:1).
   - Kiểm tra trực tiếp trên trình duyệt → built-in browser hoặc `playwright-cli` (snapshot/find trước, screenshot chỉ khi cần bằng chứng).
   - Rà soát code → `ponytail-review` (1 thay đổi) / `ponytail-audit` (cả repo) / `ponytail-debt`.
   - Kiến trúc / luồng dữ liệu → `graphify`.
   - Review bảo mật / lỗi im lặng (khi người dùng yêu cầu) → agent `security-reviewer` · `silent-failure-hunter` (và `php-reviewer` nếu dùng PHP).
   - Không dùng `subagent-driven-development` / `dispatching-parallel-agents` trừ khi người dùng yêu cầu hoặc công việc thực sự độc lập.
4. **Sửa code:** Thay đổi tối thiểu bằng `Edit`/`Write`, không refactor/đổi tên ngoài phạm vi. Bug: tái hiện + root cause 1 câu trước khi sửa, sửa ở nguồn gốc. Không dùng mock/dữ liệu giả trong code production (mock chỉ trong `tests/`).
5. **Vừa phát triển vừa cập nhật tài liệu kỹ thuật sau mỗi lệnh:** Sau mỗi lệnh có thay đổi mã nguồn, CSDL, API, cấu hình hoặc deploy, bắt buộc cập nhật đồng bộ `docs/TECHNICAL.md` (và mục 0 của `AGENTS.md`/`CLAUDE.md` nếu đổi cấu trúc).
6. **Dừng hỏi chỉ khi:** thao tác không hoàn tác được / production (xoá dữ liệu, SQL ghi DB production, deploy production) hoặc yêu cầu có ≥ 2 cách hiểu dẫn tới code khác nhau.

## 2. Quy tắc Deploy & An toàn
- **Cấm tuyệt đối:** Không upload/ghi đè `.htaccess`, `.env`, `php.ini`, `.user.ini`, `scripts/`, `.agents/`; không commit `.env`/DB/zip; không in secret/API key/token/mật khẩu ra output.
- Luôn chạy kiểm tra `--dry-run` (nếu có script deploy) và chạy test liên quan trước khi báo xong. Hỏi người dùng xác nhận trước khi deploy production. Nếu môi trường local không chạy được runtime đích, ghi rõ "chưa kiểm chứng trên server đích".
- **Git:** commit/push chỉ khi được yêu cầu; Conventional Commits `<type>(<vùng>): <mô tả>`; commit nhỏ 1 mục đích.

## 3. Chuẩn code & Bảo mật
- **Ngôn ngữ & Giao diện:** 100% Tiếng Việt chuyên nghiệp, súc tích (trừ thuật ngữ/nhãn thương hiệu quốc tế); dùng SVG / Material Symbols (không dùng emoji thô); số liệu, thời lượng và mốc thời gian dùng font monospace kèm `font-variant-numeric: tabular-nums`.
- **Bảo mật & Toàn vẹn dữ liệu:**
  - Không lưu secret trong code/tài liệu/log (đọc từ env, dùng placeholder).
  - Validate dữ liệu ở biên (kiểu, khoảng, bắt buộc) → sai trả `400` rõ ràng; mọi endpoint kiểm đăng nhập + phân quyền (`401`/`403`), không tin ID phạm vi từ request.
  - SQL luôn dùng prepared statements / parameterized query; tên cột/bảng động phải whitelist.
  - Mật khẩu băm chuẩn (`password_hash`/`bcrypt`/`argon2`); token sinh bằng CSPRNG (`random_bytes`/`crypto.randomBytes`).
  - Frontend: escape dữ liệu trước khi render HTML (`textContent` / `escapeHtml`), không đưa dữ liệu ngoài vào `innerHTML` chưa escape, không `eval`.
- **Không nuốt lỗi im lặng:** Lỗi xác thực, phân quyền, đồng bộ hoặc lưu DB phải log và trả mã lỗi rõ ràng, không lộ SQL/stack/đường dẫn máy chủ hay dữ liệu nhạy cảm. Ghi nhiều bảng dùng transaction + rollback; gọi mạng/DB có timeout; tránh N+1, danh sách có `LIMIT`/phân trang.
- **Vệ sinh code & Kiểm thử:**
  - Hàm ≤ ~50 dòng, lồng ≤ 4 cấp, file mới ≤ ~800 dòng; không để lại `console.log`/`var_dump` debug, code chết hay TODO vô chủ.
  - Bug → test RED trước; logic rủi ro mới (parser, phân quyền, tiền, ghi DB) có ≥ 1 test có ý nghĩa; chỉ chạy test liên quan (`node --check`, `pytest <file>`, ...), không chạy full suite nếu không cần.
  - Review theo mức: **CRITICAL** (lỗ hổng, mất dữ liệu) → chặn · **HIGH** (bug, thiếu xử lý lỗi) → sửa trước khi giao · **MEDIUM** → ghi chú · **LOW** → bỏ qua.

## 4. Cách trả lời
- Trả lời tiếng Việt ngắn gọn: **kết quả → file đã sửa (kèm link) → kiểm chứng đã chạy → điều chưa kiểm chứng / rủi ro**.
- Không lặp lại quá trình làm việc, không dán lại toàn bộ code vừa sửa, không tạo file tài liệu mới ngoài `docs/TECHNICAL.md` trừ khi được yêu cầu. Không làm lại việc đã có kết quả trong context.
- "Xong" = test liên quan pass · không còn CRITICAL/HIGH tự phát hiện · nêu rõ điều chưa kiểm chứng.
