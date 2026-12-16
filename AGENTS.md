# Hướng dẫn làm việc trong repo

- Đọc `README.md`, `PROJECT_STATUS.md` và tài liệu trong `docs/` liên quan trước khi triển khai.
- Sau mỗi task, cập nhật docs về hành vi đã thay đổi, trạng thái hoàn thành, phần còn thiếu và kiểm tra thực sự đã chạy. Không đánh dấu kiểm tra Jira thật thành công chỉ từ mock hoặc build.
- Người dùng tự build và cập nhật extension. Không tự chạy `npm run build` hay `npm run build:extension` trừ khi người dùng yêu cầu rõ; báo khi source đã sẵn sàng. Có thể kiểm tra kiểu bằng `tsc --noEmit` và chạy test liên quan.
- Giữ nguyên các thay đổi chưa commit của người dùng. Không tự commit/push hoặc ghi dữ liệu lên Jira thật khi task chỉ triển khai/review mã nguồn.
- Chuỗi giao diện phải có cả `src/locales/vi` và `src/locales/en`.
- Kế hoạch capacity là dữ liệu dự kiến, tách khỏi worklog thực tế. Contract và giới hạn đồng bộ nằm trong `docs/CAPACITY_PLANNER.md`.
