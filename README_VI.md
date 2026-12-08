# JobLink – bàn giao mã nguồn ngày 07/12/2026

Bản 2f49f7ea2f5b3303141bbae550c209d634412300

- web/ chứa giao diện, hồ sơ, chào giá và trang quản trị /admin.
- server/ chứa Worker, dữ liệu mẫu và công cụ dựng bản chạy.
- drizzle/ chứa các tệp SQL. Với D1 mới, chạy lần lượt 0000 đến 0005. Worker tự tạo các bảng vận hành và việc làm tự do.
- Chạy `node server/build.mjs` tại thư mục JobLink bằng Node.js 24 để tạo lại dist/server/index.js. Không cần npm install.
- Triển khai dưới dạng Worker có D1 gắn tên DB. Cấu hình BPE_ADMIN_EMAIL và OPENAI_API_KEY cho tính năng AI. File .openai/hosting.json tham chiếu dự án hiện tại. Dùng mã dự án riêng nếu triển khai bản khác.
- Cần đăng nhập ChatGPT của môi trường Sites. Khi chuyển máy chủ, thay bằng lớp xác thực tin cậy ở máy chủ cho oai-authenticated-user-id và oai-authenticated-user-email. Không tin cậy các header do trình duyệt tự gửi.
- Không kèm khóa bí mật hoặc dữ liệu khách hàng. Thanh toán và giải ngân đang mô phỏng.
