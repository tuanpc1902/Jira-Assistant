# Calendar: rà soát và đề xuất nâng cấp - 2026-12-20

Phạm vi: Calendar.tsx, host main.tsx, stylesheet/locale, WorklogEditor, WorklogReviewDialog, worklogPolicy/storage và contract Capacity. Đây là review source và kế hoạch, chưa sửa ứng dụng.

## Nền hiện tại

- Xem 1/5/7 ngày, chọn ngày, về hôm nay, chọn/kéo khoảng giờ theo bước 15 phút; cuộn tự động khi kéo gần mép.
- Hiển thị khối worklog theo lane khi chồng giờ, nháp/đã gửi khác style, đường thời gian hiện tại. Bấm event để sửa; worklog rich mở Jira.
- Truyền logs của tuần đã sắp theo start từ main.tsx:649–651. Footer có giờ đã gửi trong tuần và review các nháp tuần; review/editor đã có cảnh báo overlap.
- Múi giờ máy; header sticky và trục giờ sticky. Đã chuẩn hóa tọa độ theo zoom.

## Nâng cấp đề nghị

| Ưu tiên | Nâng cấp | Căn cứ source và lợi ích | Công sức tương đối |
| --- | --- | --- | --- |
| P1 | Tổng giờ mỗi ngày, phân tách đã gửi/nháp và mức còn thiếu | Header ngày hiện chỉ có thứ/ngày; footer main.tsx:956–960 chỉ có tổng tuần và hardcode 40h. Xem ngay ngày nào thiếu worklog. Mục tiêu ngày/tuần cần setting riêng, không dùng maxMinutes của policy vốn giới hạn một entry. | Vừa |
| P1 | Lọc theo ticket/từ khóa, trạng thái tất cả/nháp/đã gửi | Calendar props/render chưa có filter. Dễ rà ngày nhiều worklog; luôn phân biệt tổng của bộ lọc với tổng cả ngày/tuần. Gửi nháp vẫn dùng luồng review hiện tại, không âm thầm đổi phạm vi gửi theo filter. | Nhỏ–vừa |
| P1 | Giờ làm tùy chỉnh, thu gọn ngoài giờ, nhớ chế độ xem | Hiện 24h, hour=72, scroll ban đầu 07:30 và nền giờ làm 08–18 cố định; view chỉ là state khởi tạo từ matchMedia. Giảm cuộn và nhớ 1/5/7 ngày sau reload. Vẫn có cách hiện worklog ngoài giờ/qua đêm. | Vừa |
| P2 | Chế độ danh sách theo ngày và nút thêm worklog rõ ràng | Hiện chủ yếu thao tác trên timeline và title hover; danh sách có giờ, ticket, nội dung, nháp/đã gửi giúp mobile/bàn phím dễ dùng. Không thêm chế độ tháng trước khi nhu cầu rõ. | Vừa |
| P2 | Cảnh báo chồng giờ ngay trên lịch, chọn nhanh khoảng trống | Cảnh báo overlap đã có trong editor/review; tái sử dụng overlaps để hiển thị badge và khoảng giờ trống trong giờ làm. Không tự coi khoảng trống là công việc cần ghi và không tự tạo/gửi worklog. | Vừa |
| P3 | Đối chiếu dự kiến với thực tế từ Capacity | Có dữ liệu allocation theo ngày/giờ và dailyReviewData, nhưng không mặc định có start/end để vẽ time-block. Trước tiên chỉ hiển thị tóm tắt kế hoạch ngày tách riêng worklog. | Vừa–lớn |

## Giới hạn cần giải quyết khi nâng cấp

- README xác định tải/tính worklog theo ngày bắt đầu; log qua nửa đêm có thể vẽ sang ngày sau nhưng tổng ngày vẫn theo start. Phải ghi rõ quy tắc, không âm thầm đổi tổng ở Calendar khác Worklog/Timesheet. Bản ghi bắt đầu ngoài tuần chưa được tải vào tuần hiện tại, nên chưa thể đảm bảo hiển thị đủ phần tràn tuần nếu không sửa phạm vi tải.
- Kéo chuyển/resize event chỉ nên triển khai sau; nháp và worklog đã gửi cần luồng khác nhau. Đổi log đã gửi phải xem trước/xác nhận cập nhật Jira, có lỗi/rollback và giữ bảo vệ gửi trùng hiện có.
- Khối giờ 15 phút có thể chỉ cao 18px và 7 ngày dùng cột tối thiểu 114px; cần kiểm tra target chạm/đọc thông tin. Đây là rủi ro từ CSS, chưa xác nhận trực quan.
- Bàn phím hiện chỉ ArrowUp/ArrowDown giữa slot; chưa có chọn range bằng bàn phím hoặc điều hướng ngang giữa ngày. Khi nâng cấp nên có nút thêm và editor làm đường thao tác tương đương.

## Thứ tự thực hiện và cấu trúc

1. Tổng ngày + target cấu hình + bộ lọc và phân biệt tổng đang lọc/toàn bộ.
2. Cài đặt giờ làm + lưu view + danh sách theo ngày.
3. Badge overlap/khoảng trống; sau đó mới cân nhắc đối chiếu Capacity và kéo/resize event.

Giữ Calendar là coordinator; tách toolbar/settings, header tổng ngày, timeline và agenda theo trách nhiệm. Helper thuần tính tổng/filter/overlap không phụ thuộc DOM; giữ pointer/auto-scroll trong timeline hoặc hook riêng. Tái sử dụng editor, review, model.overlaps và fmt; không viết lại logic ghi Jira. Mọi chuỗi mới có VI/EN.

## Xác minh task này

Đã đọc source và contract, review trạng thái git và `git diff --check` (đạt). Không thay source, không chạy test nghiệp vụ/build vì đây là review/đề xuất. Chưa chạy UI/screenshot hoặc Jira thật; môi trường hiện không có Playwright/Chromium như đã kiểm tra ở các task trước. Các đề xuất trên chưa được triển khai.

## Triển khai

Đã triển khai sáu nâng cấp trong source. Calendar dùng mục tiêu 480 phút/ngày thứ Hai–thứ Sáu mặc định, tùy chỉnh giờ làm, thu gọn ngoài giờ, lưu tùy chọn Calendar trong trình duyệt và có danh sách theo ngày. Bộ lọc áp dụng với hiển thị và tổng theo bộ lọc. Tổng ngày, tổng tuần, cảnh báo chồng giờ, khoảng trống và duyệt nháp tính từ toàn bộ worklog đã tải. Khoảng trống làm tròn vào trong theo bước 15 phút và mở trình sửa hiện có. Đối chiếu Capacity dùng allocation theo ngày của thành viên trùng Jira account ID và giờ đã gửi, với trạng thái cho dữ liệu thiếu, sai hoặc chưa khớp ID.

Các file chính là Calendar.tsx, CalendarTimeline.tsx, CalendarAgenda.tsx, CalendarSettings.tsx, calendarData.ts, calendar.css và phần nối Calendar trong main.tsx. Đã cập nhật locale VI/EN, README và trạng thái dự án.

TypeScript, ba file test Calendar/Capacity/worklog recovery, đối chiếu locale và `git diff --check` đạt. Test hồi quy kiểm tra lọc/tổng, khoảng trống chồng giờ, khôi phục cấu hình và phạm vi đối chiếu Capacity. Chưa xác minh tương tác timeline, mobile hoặc screenshot do môi trường thiếu Playwright/Chromium. Chưa thử Jira thật hoặc build extension. Quy tắc tải và ghi nhận worklog qua đêm vẫn tính theo ngày bắt đầu.

## Rà lại CSS và hướng dẫn trong ứng dụng

Chuyển quy tắc Calendar từ style.css và dashboard.css sang calendar.css. Ô ngày và nút điều hướng dùng chung chiều cao, bộ lọc và cài đặt có khoảng cách cố định, nút thao tác ở hàng riêng. Bố cục hẹp dựa trên chiều rộng workspace và cho phép nhãn chuyển dòng. Timeline giữ vùng cuộn riêng và căn khoảng cuộn theo chiều cao header sticky thực tế khi focus di chuyển bằng bàn phím.

Cập nhật modal Hướng dẫn sử dụng của Calendar và AI Assistant bằng tiếng Việt và tiếng Anh. Modal Calendar mô tả bộ lọc, danh sách, cài đặt, tạo worklog, cảnh báo chồng giờ và đối chiếu Capacity. Modal AI Assistant bổ sung tìm ticket, mặc định, lịch sử, điều chỉnh và Review Comment.

Kiểm tra TypeScript, khóa locale Calendar/Guide VI–EN và diff check đạt. Chưa xác minh bố cục hoặc thao tác bàn phím bằng trình duyệt vì môi trường thiếu Playwright/Chromium.

## Thu gọn bộ lọc Calendar

Thanh thao tác dùng chung cho Bộ lọc, Cài đặt, các chế độ xem và thêm worklog. Mặc định thu gọn Bộ lọc và Cài đặt. Bộ lọc vẫn áp dụng khi đóng bảng, nút hiển thị số điều kiện, còn tổng theo bộ lọc và nút xóa nằm trong bảng. Ô tìm kiếm vẫn gợi ý ticket từ worklog của tuần. Khi mở một bảng, bảng còn lại thu gọn. Đã cập nhật README và hướng dẫn trong ứng dụng ở cả hai ngôn ngữ.

TypeScript, test Calendar, khóa locale Calendar/Guide VI–EN và diff check đạt. Chưa xác minh trực quan do thiếu Playwright/Chromium.

## Chiều cao Calendar

Calendar dùng phần chiều cao còn lại của dashboard. Toolbar, bộ lọc, tóm tắt và footer giữ chiều cao theo nội dung, còn timeline hoặc Danh sách giãn và cuộn trong card. Chiều cao tối thiểu 200px dành cho vùng lịch giúp dashboard vẫn cuộn được khi viewport thấp hoặc biểu mẫu đã mở. Bỏ giới hạn 720px và phép trừ chiều cao viewport cố định của timeline. Chỉ thay CSS, diff check đạt. Chưa xác minh trực quan vì thiếu trình duyệt.

## Rà lại bộ lọc và bố cục - 2026-12-24

Thay cho hai mục thu gọn bộ lọc và chiều cao ở trên: ô tìm và trạng thái luôn hiện, chỉ Cài đặt lịch còn thu gọn. Khi vùng nội dung từ 630px trở xuống, vùng lịch cao tối thiểu 440px và trang cuộn. Mỗi ngày rộng tối thiểu 96px. Một khối chỉ chiếm làn riêng khi thực sự phủ lên khối khác, tính tối thiểu 15 phút. Đã xem trực quan bằng Chromium; kiểm tra tự động ở `tests/calendar-ui.mjs`.
