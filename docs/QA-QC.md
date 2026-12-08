# Kiểm thử theo rủi ro — JobLink

Rút gọn từ `docs/QA-QC.md` của gói `JobLink-FINAL` (v6), chỉnh cho thực tế hiện tại: dự án một người, **chưa có staging, chưa có CI**, production là `https://joblink.bpe.com.vn` (PHP 8.3 + SQLite). Phần phân vai PO/Reviewer/QA/QC và phiếu GO/NO-GO của bản gốc **chưa áp dụng**; bật lại khi có đội và staging.

## Cách dùng
- Mỗi thay đổi chọn các ca dưới đây liên quan tới diff; ca không áp dụng thì ghi lý do một dòng trong câu trả lời.
- Chạy được bằng test tự động thì viết vào `tests/php/` (`node --test "tests/php/*.test.mjs"`). Ca chỉ kiểm được trên trình duyệt thì kiểm local `http://127.0.0.1:8787` (live bị OneShield chặn bot) và ghi rõ bước + kết quả.
- Ghi PASS / FAIL / BLOCKED theo kết quả thật; không ghi PASS cho ca chưa chạy.

## Ma trận
| ID | Thao tác | Kết quả bắt buộc | Áp dụng hiện tại |
|---|---|---|---|
| QC-01 | Đăng nhập tài khoản A, gọi danh sách/chi tiết/dashboard/tải hồ sơ của B | Bản ghi, tổng số và file của B không lộ; API trả `401/403` hoặc lọc đúng phạm vi | Có (RBAC 4 vai trò, `/admin/`) |
| QC-02 | Gửi lại cùng thông báo thanh toán thành công, kể cả hai lần đồng thời | Một giao dịch, một lần kích hoạt gói, doanh thu/hoa hồng tính một lần | Khi nối cổng thanh toán thật |
| QC-03 | Thông báo sai chữ ký/đơn/số tiền/loại tiền; lỗi giữa bước ghi tiền và kích hoạt | Đầu vào sai bị từ chối; lỗi giữa chừng phục hồi hoặc retry an toàn | Khi nối cổng thanh toán thật |
| QC-04 | Ứng viên nộp CV v1 rồi sửa thành v2; tài khoản chỉ có quyền thống kê thử tải CV | Hồ sơ đã nộp vẫn mở v1; quyền thống kê không cho tải | Có (dossier, candidate_posts) |
| QC-05 | Giao dịch chờ/thành công/hoàn tiền, giao dịch sát ranh giới ngày | Dashboard khớp danh sách chi tiết theo múi giờ và bộ lọc | Khi có tiền thật |
| QC-06 | Nâng cấp từ DB bản trước (tự migrate trong `bootstrap.php`) | Dữ liệu, liên kết còn đúng; ghi số bản ghi trước/sau; có bản sao lưu trước khi deploy | Có |
| QC-07 | Mở UI desktop `1440px` / mobile `375px` với mạng chậm, lỗi, dữ liệu trống, thiếu quyền | Đúng trạng thái; thao tác được bằng bàn phím; bấm gửi lại không sinh bản ghi trùng | Có |
| QC-08 | Phỏng vấn AI mất kết nối, nhận dạng sai, chưa đồng ý thu thập | Không lưu khi chưa đồng ý; sửa transcript đúng quyền; điểm AI không tự loại ứng viên | Có (cần `OPENAI_API_KEY`) |
| QC-09 | Danh sách/dashboard với nhiều bản ghi | Có `LIMIT`/phân trang, không truy vấn lặp từng dòng | Có |

## Mức độ lỗi
- **CRITICAL:** lộ CV/dữ liệu giữa tài khoản, sai tiền, mất dữ liệu, chiếm quyền admin → chặn deploy; đang chạy thì báo người dùng ngay.
- **HIGH:** luồng chính hỏng, migration chưa có đường phục hồi → sửa trước khi giao.
- **MEDIUM:** ảnh hưởng giới hạn, có cách tạm an toàn → ghi chú, người dùng quyết hoãn.
- **LOW:** lỗi trình bày nhỏ → bỏ qua hoặc ghi backlog.

## Trước khi deploy production
Theo `AGENTS.md` mục 2: test liên quan pass, không còn CRITICAL/HIGH, đã chạy `--dry-run`, người dùng xác nhận. Sau deploy kiểm nhanh luồng chính trên trình duyệt thật của người dùng.
