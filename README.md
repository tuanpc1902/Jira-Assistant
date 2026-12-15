# Jira Assistant

Ứng dụng cá nhân cho developer dùng Jira Cloud REST API v3 và Worklog mặc định. Chạy cục bộ trên Windows với Node.js 24. Không cần MCP hoặc máy chủ bên ngoài để lưu nháp.

## Chrome Extension chạy trong tab riêng

1. Nếu công ty cho phép, mở `chrome://extensions` trong Chrome, bật **Developer mode** và chọn **Load unpacked**. Chọn thư mục `D:\Jira Assistant\dist-extension`. Nếu dùng tệp ZIP, giải nén rồi chọn thư mục chứa `manifest.json`.
2. Khi nâng cấp, bấm **Reload** trên thẻ Jira Assistant rồi đóng trang Assistant cũ. Bấm biểu tượng extension từ bất kỳ tab nào hoặc mở trang Assistant đã lưu trong dấu trang.
3. Lần đầu, kiểm tra tên site rồi chọn **Kết nối Jira**. Chrome sẽ hỏi quyền truy cập site này. Sau khi đọc được hồ sơ Jira, ứng dụng ghi nhớ site và tự tải ticket, worklog khi mở lần sau.
4. Extension gửi yêu cầu REST từ trang Assistant bằng phiên đăng nhập Jira trong hồ sơ Chrome hiện tại. Khi phiên hết hạn, chọn **Đăng nhập Jira trong Chrome**, hoàn tất đăng nhập rồi quay lại Assistant và chọn **Kết nối Jira**. **Ngắt kết nối** sẽ tắt tự kết nối cho đến lần kết nối thủ công kế tiếp.
5. Web và extension lưu nháp riêng trong trình duyệt. Nếu thay đổi mã nguồn, chạy `npm.cmd run build:extension` rồi tải lại extension.

Khi đã kết nối, chọn **Tần suất đồng bộ** trên thanh công cụ để dùng chế độ thủ công, mỗi 3 giây hoặc mỗi 5 giây. Tự đồng bộ cập nhật danh sách việc được giao và worklog tuần đang xem. Khi gặp lỗi, bấm nút đồng bộ để thử lại.

## Giao diện và ngôn ngữ

Biểu tượng màn hình, mặt trời hoặc mặt trăng mở lựa chọn **Theo hệ thống**, **Sáng**, **Tối**. Chế độ hệ thống tự cập nhật khi đổi giao diện Windows. Chọn **VI** hoặc **EN** trên thanh điều hướng để đổi ngôn ngữ. Hai tùy chọn được lưu trên máy. Mỗi namespace có một tệp JSON cho từng ngôn ngữ trong `src/locales/{vi,en}`. Ví dụ, `tr('calendar:today')` lấy khóa `today` trong `calendar.json`. Dữ liệu Jira giữ nguyên ngôn ngữ gốc.

## Lịch làm việc

- Chọn **Lịch** rồi xem theo ngày, tuần làm việc từ thứ Hai đến thứ Sáu hoặc cả tuần. Bấm tiêu đề ngày để chuyển sang xem một ngày. Lịch sử dụng múi giờ trên máy.
- Bấm một ô trống hoặc kéo chuột theo chiều dọc trong cùng ngày để chọn giờ, mỗi ô 15 phút. Di chuyển tới mép trên hoặc dưới để cuộn khi kéo. Chọn ticket, kiểm tra thời lượng và bấm **Gửi lên Jira** để ghi trực tiếp, hoặc **Lưu nháp** để gửi sau.
- Bấm một khối giờ để sửa. Màu vàng là bản nháp. Chọn **Xem nháp** ở cuối lịch để duyệt từng bản ghi trước khi gửi. Có thể lưu nháp cho ngày tới và gửi từ thời điểm bắt đầu. Sửa worklog đã đồng bộ sẽ cập nhật Jira ngay khi bấm **Cập nhật Jira**.
- Mỗi tuần tải các worklog bắt đầu trong tuần đó. Bản ghi qua nửa đêm được tính vào ngày bắt đầu.

## Cập nhật ticket

Trong **Công việc**, bấm tiêu đề ticket. Với tài khoản đang kết nối, thao tác lưu, đổi trạng thái và gửi bình luận cập nhật trực tiếp Jira.

- **Trường dữ liệu** hiển thị các trường ngày, ngày giờ, những lựa chọn đơn được hỗ trợ và trường ETA dạng số hoặc văn bản ngắn. Ứng dụng đọc metadata của ticket để xác định Start date, Due date, Dev due date và ETA theo cấu hình dự án. Khi lưu, chỉ các giá trị thay đổi được gửi. Nếu giá trị hiện tại đã khác lúc mở ticket, hãy mở lại ticket để xem dữ liệu mới.
- **Trạng thái** hiển thị các bước chuyển Jira cung cấp. Điền trường bắt buộc khi có. Với màn hình chuyển trạng thái yêu cầu kiểu dữ liệu chưa hỗ trợ, chọn **Mở trong Jira**. Xem [API ticket và workflow](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issues/).
- **Bình luận** hiển thị tối đa 20 bình luận mới nhất dưới dạng văn bản. Bình luận mới dùng phạm vi hiển thị mặc định của ticket. Không có tùy chọn giới hạn người đọc trong ứng dụng. Xem [API bình luận](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-comments/).
- Nếu không nhận được phản hồi sau khi lưu, kiểm tra lại trên Jira trước khi gửi lại. Chế độ CSV chỉ hỗ trợ làm việc trên máy.

## Khởi động bản web

Nhấp đúp **Start Jira Assistant.cmd**. Giữ cửa sổ dòng lệnh mở trong khi dùng. Mở [Jira Assistant](http://127.0.0.1:4317) nếu trình duyệt không tự mở. Dừng bằng Ctrl+C trong cửa sổ máy chủ, hoặc nhấp đúp **Stop Jira Assistant.cmd** để dừng tiến trình chạy nền của dự án này.

Nếu chỉnh sửa mã nguồn, chạy các lệnh sau trong PowerShell tại thư mục dự án. Dùng `npm.cmd ci` khi cài lần đầu hoặc khi tệp khóa thay đổi.

```powershell
npm.cmd run build
npm.cmd start
```

## Kết nối Jira

Chọn **Kết nối Jira** để xem các lựa chọn.

### OAuth 2.0 khi không dùng API token cá nhân

Ứng dụng cần được công ty cho phép truy cập Jira. Bấm **OAuth → Sao chép yêu cầu gửi IT** để lấy nội dung yêu cầu nếu chưa có cấu hình. Người quản lý ứng dụng thực hiện các bước sau trên máy được phép lưu thông tin của ứng dụng.

1. Mở [Atlassian Developer Console](https://developer.atlassian.com/console/myapps/), chọn ứng dụng đã được phê duyệt hoặc đăng ký ứng dụng OAuth 2.0 (3LO).
2. Trong **Permissions**, thêm Jira API với các classic scopes `read:jira-user`, `read:jira-work`, `write:jira-work`. Ứng dụng yêu cầu thêm `offline_access` để làm mới phiên trong bộ nhớ. Quyền ghi của scope Jira rộng hơn thao tác worklog.
3. Trong **Authorization → OAuth 2.0 (3LO)**, đặt Callback URL chính xác là `http://localhost:4317/oauth/callback`. Giữ nguyên tên máy và đường dẫn này khi mở giao diện qua 127.0.0.1.
4. Dùng biến môi trường máy chủ hoặc điền `ATLASSIAN_CLIENT_ID` và `ATLASSIAN_CLIENT_SECRET` vào tệp `.env` cạnh package.json. Tệp này lưu cấu hình dưới dạng văn bản, đã được loại khỏi Git. Không phân phối tệp cùng mã nguồn. Nếu triển khai cho nhiều người, giữ secret trên backend do công ty quản lý. Xem [OAuth của Atlassian](https://developer.atlassian.com/cloud/jira/platform/oauth-2-3lo-apps/).
5. Sau khi sửa tệp, chọn **Đọc lại cấu hình**, nhập site, chọn **Đăng nhập với Atlassian** và cấp quyền cho đúng site. Khi thay đổi biến môi trường, khởi động lại máy chủ. Nếu công ty chưa cho phép ứng dụng, liên hệ quản trị viên.

### CSV khi không kết nối trực tiếp

Nếu được phép xuất dữ liệu, chọn CSV UTF-8 trong Jira với hai cột **Issue key** (hoặc **Key**) và **Summary**. Có thể thêm **Issue Type**, **Priority**, **Status**. Chọn **Kết nối Jira → CSV**, chọn tệp tối đa 10 MB rồi bấm **Nhập CSV**. Tệp được xử lý trong trình duyệt. Danh sách mới thay thế danh sách cũ, giữ lại các giờ đã ghi trong cùng vùng CSV. Chỉ dùng cho một site trong mỗi hồ sơ trình duyệt.

Nhãn **CSV · Chỉ trên máy** cho biết giờ và ticket lưu tại trình duyệt, tách khỏi dữ liệu tài khoản Jira. Không tải worklog có sẵn và không gửi bản ghi lên Jira. Dùng **Bảng giờ → Xuất CSV** để lấy báo cáo tuần. Ghi giờ thật qua giao diện Jira nếu không được cấp kết nối API.

### API token cá nhân nếu được phép

1. Chọn **Kết nối Jira**, nhập tên site Jira Cloud, email Atlassian và API token được công ty cho phép sử dụng. Không dùng mật khẩu tài khoản.
2. Đánh dấu **Token có giới hạn quyền** nếu token được tạo với scopes. Với token thường, bỏ dấu chọn. Xem [hướng dẫn token của Atlassian](https://support.atlassian.com/atlassian-account/docs/manage-api-tokens-for-your-atlassian-account/).
3. Cần đọc được hồ sơ hiện tại, tìm kiếm issue và đọc worklog. Để ghi giờ, cần thêm quyền ghi worklog, Time Tracking của Jira và quyền Work on issues trong dự án. Sửa và xóa cần quyền tương ứng với worklog của mình. Xem [tài liệu Worklog](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-worklogs/).
4. Bấm tên site để ngắt kết nối. Token nằm trong RAM tới khi ngắt kết nối, dừng máy chủ hoặc sau 8 giờ không gọi API. Đóng tab không dừng máy chủ.

## Ghi giờ

- **Công việc** hiển thị tối đa 50 ticket đang mở được giao cho bạn. Tìm theo tên, mã ticket hoặc nhập `jql: assignee = currentUser() ORDER BY updated DESC`.
- **Worklog** có mục tiêu 8 giờ/ngày và 40 giờ/tuần, từ thứ Hai đến Chủ nhật theo giờ trên máy. Chọn ngày cần ghi. Giờ nháp có màu vàng, chưa tính vào mục tiêu.
- **Ghi giờ** nhận `1.5h`, `1,5`, `1h30m`, `90m`, `1:30` hoặc giờ bắt đầu/kết thúc cùng ngày và số phút nghỉ. Khoảng nghỉ được trừ khỏi tổng số phút. Cảnh báo trùng giờ so sánh các khoảng từ lúc bắt đầu đến lúc bắt đầu cộng thời lượng làm việc trong tuần đang tải.
- **Bộ đếm** cho phép tạm dừng, tiếp tục và dừng. Khi dừng, thời gian thực làm được làm tròn tới phút gần nhất, tối thiểu một phút. Bản nháp có thể chỉnh lại. Worklog được tính vào ngày bắt đầu.
- **Gửi lên Jira** cho phép chọn từng nháp của tuần. Mỗi mục được gửi riêng. Nếu lỗi, hãy đồng bộ và đối chiếu trước khi gửi lại vì Jira có thể đã nhận yêu cầu. Việc sửa hoặc xóa giờ đã ghi tác động trực tiếp tới Jira. Ứng dụng giữ nguyên Remaining Estimate.
- **Bảng giờ** nhóm theo ticket, chỉ cộng worklog của bạn. CSV gồm cả nháp với cột trạng thái riêng. **Sao chép ngày** tạo nội dung báo cáo từ các bản ghi trong ngày.

Nháp và bộ đếm lưu trong localStorage của hồ sơ trình duyệt theo site và tài khoản. Dữ liệu này có thể gồm tiêu đề ticket và ghi chú. Xóa dữ liệu site trong trình duyệt sẽ xóa nháp cục bộ. Sử dụng một tab khi xử lý nháp. Ứng dụng không gửi dữ liệu đến dịch vụ AI.
