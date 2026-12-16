# Review tính năng từ ảnh tham khảo

Ngày review: 2026-12-15. Nguồn: bốn ảnh JPG trong `src/images`, theo thứ tự tên file tăng dần. Đây là phân tích ảnh và đối chiếu mã nguồn, chưa phải backlog được duyệt hay xác nhận hành vi của ứng dụng trong ảnh.

Cập nhật sau review: People, Heatmap và Schedule đã có trong repo; bảng đối chiếu bên dưới ghi nhận các khác biệt nhìn thấy và giới hạn hiện tại. Trạng thái, cách dùng và contract đồng bộ ở [CAPACITY_PLANNER.md](CAPACITY_PLANNER.md).

## Các tính năng nhìn thấy

### Ảnh 1 - People, tên bắt đầu bằng `1797335221119`

- Capacity Planner có ba góc nhìn Schedule, Heatmap, People.
- Chọn tuần, nhóm, tìm người và lọc Over Capacity.
- KPI giờ đã phân bổ/tổng khả năng, phần trăm trung bình, người quá tải, việc chưa lên kế hoạch và số mục có rủi ro.
- Mỗi người có phần trăm sử dụng, số giờ đã phân bổ/khả năng làm việc, nhãn Available/At Capacity/Over-allocated và mã ticket.
- Có các nút Add allocation, Reload from Jira, Sync to Jira; ảnh không cho biết chính xác trường nào được đồng bộ.
- Có mục thu gọn Can this fit?; không thấy nội dung bên trong.

### Ảnh 2 - Heatmap, tên bắt đầu bằng `1797335221156`

- Ma trận thành viên × ngày của tuần, hiển thị mức sử dụng theo phần trăm.
- Có chuyển đổi đơn vị %/hrs và hàng Team average.
- Chú giải Available (<50%), Balanced (50–84%), At capacity (85–100%), Over-allocated (>100%), On leave và Non-working.
- Ảnh thể hiện mức vượt 100%; không được cắt giá trị này về 100% trong phép tính.

### Ảnh 3 - Schedule, tên bắt đầu bằng `1797335221176`

- Timeline chia theo nhóm/người và ngày; có tổng giờ mỗi người, giờ theo ngày và các thẻ ticket.
- Lọc nhóm, người, fix version, epic, mã hoặc tiêu đề ticket; có bộ lọc Over Capacity và Dev Delivered.
- Thẻ ticket hiển thị mã, tiêu đề, giờ phân bổ, trạng thái, ngày bắt đầu, hạn và phiên bản.
- Có đánh dấu Today, mốc phiên bản/QAT/UAT, Re-center, điều khiển mức thu phóng và vùng Unplanned bên phải.
- Có điều khiển trạng thái và Set date trên thẻ. Không thể xác nhận thao tác kéo thả hoặc lưu tự động từ ảnh tĩnh.

### Ảnh 4 - Trao đổi lỗi nghiệp vụ, tên bắt đầu bằng `1797335221192`

Đây là ảnh cuộc trao đổi và bảng kết quả dữ liệu liên quan quan hệ cấp tài khoản. Không có đủ ngữ cảnh để coi là yêu cầu tính năng của Jira Assistant; không đưa nội dung này vào backlog của project.

## Đối chiếu Jira Assistant

| Nhóm tính năng | Trạng thái trong repo |
| --- | --- |
| Lịch worklog cá nhân, nháp và ghi giờ | Có trong `src/Calendar.tsx`, `src/main.tsx` |
| Báo cáo ngày/tuần, tổng hợp và so sánh estimate/spent | Có trong `src/Report.tsx`, `src/ReportInsights.tsx` |
| Lọc ticket bằng JQL | Có nhập JQL trong `src/main.tsx`; chưa có trình dựng JQL trực quan |
| Mục tiêu giờ theo ngày/tuần | Có trong `src/ReportFeatures.tsx`; chưa phải capacity theo thành viên |
| Sửa ticket, ngày và workflow | Có trong `src/TicketDetails.tsx`; chưa có thao tác trên timeline phân bổ |
| People capacity và heatmap cả nhóm | Đã có; People được trình bày thành hàng ngang để quét tải nhanh, Heatmap có giờ/% và chú giải |
| Phân bổ dự kiến theo người/ticket/ngày, Unplanned | Đã có; form hỗ trợ khoảng ngày, chỉnh sửa và áp dụng Can this fit? |
| Lịch nghỉ, ngày không làm việc và capacity từng người | Đã có; cấu hình giờ theo thứ và ngoại lệ theo ngày |
| Timeline nhóm, epic/version và mốc phát hành | Đã có phần lớn: lọc parent/fix version, nhóm thu gọn, mốc thủ công, kéo phân bổ; chưa có bộ lọc Dev Delivered giống ảnh |
| Sync kế hoạch phân bổ lên Jira | Đã có qua issue property, có bước xem xét và xác nhận; đây là contract của Jira Assistant, không thể suy ra contract ứng dụng trong ảnh |

## Khác biệt giao diện còn lại

- People trước đây dùng thẻ hai cột, tạo cảm giác như dashboard KPI cá nhân hơn là danh sách tải nhóm. CSS hiện chuyển sang hàng toàn chiều rộng, có thanh tải rõ và ngày theo tuần ở cùng hàng; mobile tự xếp dọc.
- KPI được nén thành một dải để nhường chiều cao cho danh sách, đồng thời vẫn xếp lại ở màn hình hẹp.
- Schedule có điều khiển zoom, ngày hiện tại, recenter và thu gọn nhóm. Unplanned hiện nằm dưới timeline dạng khối thu gọn, còn ảnh đặt nó thành panel cạnh phải; đây vẫn là khác biệt bố cục cần xử lý riêng.
- Ảnh có bộ lọc **Dev Delivered** nhưng không xác định được Jira field hoặc quy tắc phân loại. Chưa thêm bộ lọc này để tránh gán nghĩa sai; cần xác định field/category Jira mà người dùng muốn dùng.

`shared/jira.ts` hiện truy vấn worklog của `currentUser()` rồi lọc theo accountId của người đang kết nối. Dữ liệu này chưa đủ để tính capacity cả nhóm. Giờ đã ghi và giờ phân bổ dự kiến phải có mô hình riêng để tránh cộng trùng.

## Đề xuất nếu mở rộng project

1. Xác định nguồn thành viên, giờ khả dụng theo ngày và cách lưu allocation; thống nhất trường Jira được đọc/ghi trước khi làm Sync to Jira.
2. Làm People view với giờ đã phân bổ/khả dụng, giờ còn trống và cảnh báo vượt khả năng.
3. Thêm Heatmap từ cùng một phép tính và dữ liệu với People view; mô tả rõ cách tính Team average và xử lý ngày có capacity bằng 0.
4. Thêm Schedule, Unplanned và các bộ lọc epic/version sau khi mô hình allocation ổn định.

## Nhận xét giao diện

- Ba góc nhìn dùng chung bộ lọc giúp xem cùng một kế hoạch ở mức tổng hợp hoặc chi tiết.
- People view có nhãn chữ và số đi kèm màu; heatmap cần giữ số liệu và chú giải để không phụ thuộc riêng vào màu.
- Schedule trong ảnh có nhiều khoảng trống dọc; nên giới hạn số dòng ticket hiện ngay và cho mở chi tiết theo người.
- Thanh lọc có nhiều điều khiển; khi áp dụng nên thu gọn bộ lọc nâng cao và giữ vùng bảng/timeline cuộn riêng.
- Sidebar có thêm Worklog Report, Custom Report, Estimate vs Actual, Effort Report, Leave Calendar, Import worklog, JQL Builder và Settings. Chỉ thấy tên menu, chưa review được chức năng bên trong.
