# Rà soát Issues và gợi ý Jira ticket

Issues từng không có gợi ý khi ô trống. Kết quả vừa tải không tham gia gợi ý. Nút tìm và đặt lại cũng chưa dùng chung hàng với ô tìm trên màn hình rộng. Các màn hình khác có nhiều cách chọn ticket, bao gồm datalist hoặc danh sách dài.

Đã dùng lại combobox từ Calendar. Hàm chung lọc theo mã/tiêu đề, ưu tiên mã khớp chính xác, loại trùng và giới hạn sáu mục. Khi ô trống, sắp lần cập nhật mới nhất nếu nguồn có thời gian cập nhật. Nguồn không có lịch cập nhật giữ thứ tự do màn hình cung cấp.

- Issues gợi ý từ danh sách đã tải và kết quả gần nhất. Chọn ticket chạy truy vấn theo mã, còn cú pháp jql: gợi ý preset. Nút tìm thể hiện trạng thái tải, và đặt lại dùng được trong lúc tải.
- Calendar tiếp tục dùng worklog tuần và lọc đúng mã khi chọn gợi ý. Reports dùng worklog trong kỳ và phạm vi sprint hiện tại.
- Worklog và timer dùng dữ liệu đang tải và kết quả Jira theo truy vấn hiện tại. AI Assistant giữ tra Jira trực tiếp và cho gợi ý cục bộ khi dùng offline.
- Capacity dùng catalog cho bộ lọc ticket, cửa sổ phân bổ, tìm chỗ trống và mã ticket neo của lịch chia sẻ. Form nhập sự kiện lịch dùng ticket đã tải và kiểm tra lại mã trước khi tạo nháp.
- Các trường JQL, danh sách project/parent, người, nhóm và sprint giữ vai trò riêng. Chọn ticket neo Capacity chỉ điền mã, thao tác tải và phát hành vẫn có bước riêng.

Đã cập nhật hướng dẫn Issues trong ứng dụng VI/EN, README và trạng thái dự án. TypeScript, test gợi ý/JQL/Calendar/Capacity/Assistant, kiểm tra khóa locale VI/EN và diff check đạt. Chưa có browser trong môi trường để kiểm tra menu trên mobile, bàn phím hoặc screenshot. Chưa kiểm tra Jira thật hoặc build extension.
