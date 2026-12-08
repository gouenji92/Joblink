# QUY CHUẨN DỰ ÁN JOBLINK (`Joblink`)

> Bộ rule đầy đủ và duy nhất nằm ở `AGENTS.md` (đọc trước). File này chỉ tóm tắt định hướng và quy chuẩn giao diện; nếu khác nhau, `AGENTS.md` thắng.

---

## 1. Định Hướng Kiến Trúc & Cô Lập
- **Cô lập hoàn toàn:** Không phụ thuộc mã nguồn, CSDL hay tệp cấu hình (`.env`, script deploy) của các project khác (`Schedule`, `Account-Management`, `Salary-Management`, `BPE-Ecosystem`, `VocabFlow2`, ...).
- **Minh bạch & Dễ bảo trì:** Ưu tiên kiến trúc gọn, tách bạch logic nghiệp vụ khỏi tầng giao diện, có test kiểm chứng cho các luồng quan trọng và toàn vẹn dữ liệu.

## 2. Quy Chuẩn Giao Diện & Trải Nghiệm
- **Ngôn ngữ:** 100% Tiếng Việt chuyên nghiệp, rõ ràng (trừ thuật ngữ/nhãn thương hiệu quốc tế).
- **Biểu tượng & Chữ số:** Dùng Material Symbols / SVG sắc nét (không dùng emoji thô); mọi con số, thời lượng, mã định danh và mốc thời gian dùng font monospace với `font-variant-numeric: tabular-nums`.
- **Khả năng tiếp cận & Responsive:** Đảm bảo độ tương phản WCAG AA ≥ 4.5:1, hỗ trợ tốt từ chiều rộng di động `375px` đến desktop `1440px` (không tràn ngang), vùng chạm tối thiểu `44px`, hỗ trợ bàn phím (`:focus-visible`) và tôn trọng `prefers-reduced-motion`.
- **Trạng thái UI:** Mỗi màn hình có trạng thái đang tải, trống, thành công, lỗi và thiếu quyền.
- **Hệ thống thiết kế:** Áp dụng quy chuẩn từ skill `ui-ux-pro-max`, đảm bảo phân cấp thị giác rõ ràng.

## 3. Bảo Mật & Chất Lượng
- Luôn validate dữ liệu ở biên, dùng prepared statements / parameterized query cho truy vấn SQL, mã hoá/băm thông tin nhạy cảm đúng chuẩn, escape HTML khi hiển thị (`textContent` / escape), không `eval`, không lưu secret trong mã nguồn.
- Mọi thao tác nhạy cảm (xoá dữ liệu hàng loạt, ghi DB production, deploy production) phải được người dùng xác nhận trước.
- Luôn chạy `--dry-run` (nếu có script deploy) và xác minh thực tế trước khi báo xong.
- **Tài liệu kỹ thuật sống:** Vừa phát triển vừa cập nhật tài liệu kỹ thuật (`docs/TECHNICAL.md`) sau mỗi lệnh có thay đổi mã nguồn, CSDL, API hoặc cấu hình deploy.
