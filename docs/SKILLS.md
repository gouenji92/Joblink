# Chọn skill theo việc — JobLink

Rút gọn từ `docs/SKILLS.md` của gói `JobLink-FINAL` (v6). Bản gốc liệt kê cả các skill của môi trường ChatGPT/Codex (Canva, Pages, Sites, pets, ...) không liên quan tới code JobLink nên đã bỏ. Trước khi dùng, đối chiếu skill thực sự có trong công cụ hiện tại (`.agents/skills/` có 24 skill); thiếu thì làm bước tương đương và nói rõ.

## Nguyên tắc
1. Ưu tiên skill người dùng gọi đích danh. Việc nhỏ, rõ → đường ngắn nhất vẫn đủ kiểm chứng.
2. Một workflow chính theo giai đoạn, thêm skill chuyên môn khi có đầu ra riêng.
3. Skill không cấp thêm quyền: không tự cài plugin, giao agent, commit/push, sửa production hay deploy.

## Ví dụ
| Việc | Thứ tự | Bằng chứng bàn giao |
|---|---|---|
| Callback thanh toán chạy hai lần làm tăng doanh thu | `systematic-debugging` → `test-driven-development` → sửa tối thiểu (`ponytail`) → `verification-before-completion` | Test đồng thời RED/GREEN, một giao dịch, một lần kích hoạt |
| Thiết kế DB và phân quyền quản trị | `brainstorming` → `writing-plans` | Bảng/cột, ma trận quyền, ca QC liên quan; dừng ở tài liệu nếu chỉ yêu cầu kế hoạch |
| Đổi bộ lọc dashboard đối tác | `ui-ux-pro-max` → `test-driven-development` cho logic lọc/quyền → `playwright-cli` → `verification-before-completion` | API và UI giới hạn đúng đối tác kể cả tổng số; kiểm desktop/mobile, trạng thái trống/lỗi |

## Danh mục
| Skill | Khi dùng |
|---|---|
| `using-superpowers` | Đầu phiên: chọn workflow theo đầu ra, rủi ro, bằng chứng cần có |
| `ponytail` | Mọi việc: thay đổi nhỏ nhất, dùng lại logic sẵn có, giữ đủ kiểm chứng |
| `brainstorming` | Thiết kế tính năng/hành vi mới còn mơ hồ |
| `writing-plans` / `executing-plans` | Đặc tả rõ, nhiều bước / triển khai kế hoạch đã duyệt |
| `systematic-debugging` | Bug, test đỏ, dữ liệu sai: tái hiện, tìm nguyên nhân rồi mới sửa |
| `test-driven-development` | Sửa bug hoặc thêm hành vi cần test: RED → sửa → GREEN |
| `ui-ux-pro-max` | Thiết kế/sửa/review giao diện |
| `playwright-cli` | Kiểm UI hoặc lỗi chỉ thấy trên trình duyệt (snapshot/find trước, screenshot khi cần bằng chứng) |
| `verification-before-completion` | Trước khi báo xong: kiểm đúng phiên bản, kết quả thật, phần chưa kiểm |
| `requesting-code-review` / `receiving-code-review` | Chuẩn bị review thay đổi lớn / xử lý góp ý |
| `ponytail-review` / `ponytail-audit` / `ponytail-debt` | Review một diff / audit cả repo (chỉ khi được yêu cầu) / thống kê nợ kỹ thuật |
| `graphify` | Tra quan hệ, luồng dữ liệu khi có `graphify-out/` (sau CodeGraph nếu có `.codegraph/`) |
| `using-git-worktrees` | Cần checkout cô lập khi workspace đang có sửa đổi |
| `finishing-a-development-branch` | Test liên quan đã đạt, chuẩn bị tích hợp nhánh |
| `subagent-driven-development` / `dispatching-parallel-agents` | Chỉ khi người dùng cho phép giao agent và việc thực sự độc lập |
