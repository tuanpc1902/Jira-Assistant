# Jira Assistant

Ứng dụng cá nhân cho developer dùng Jira Cloud REST API v3 và Worklog mặc định. Chạy cục bộ trên Windows với Node.js 24. Không cần MCP hoặc máy chủ bên ngoài để lưu nháp.

Xem [PROJECT_STATUS.md](PROJECT_STATUS.md) để biết kiến trúc, trạng thái task, giới hạn đã biết và cách cập nhật ghi chú sau mỗi thay đổi.

## Kế hoạch nguồn lực

**Kế hoạch Capacity** có một mục điều hướng với bốn tab trong cùng trang: **Theo người (People)**, **Theo ticket (Work)**, **Bản đồ tải (Heatmap)** và **Lịch phân bổ (Schedule)**. Mỗi lần chỉ hiển thị một view; bộ lọc và dữ liệu phân bổ được dùng chung khi chuyển tab. Tải ticket theo JQL, đặt giờ làm/ngày nghỉ từng thành viên, thêm hoặc kéo chuyển phân bổ và kiểm tra khả năng nhận thêm việc. Có thể lưu bộ lọc, nhập roster từ Jira Group vào team cục bộ, chọn trạng thái **Dev Delivered**, hoặc tạo gợi ý xếp lịch từ ticket chưa lên lịch; gợi ý phải xem trước và xác nhận, chỉ lưu thành kế hoạch cục bộ. Màn hình đối chiếu so sánh allocation dự kiến với worklog Jira thực tế cho tối đa 100 ticket trong tuần. Có thể chia sẻ roster, giờ làm, ngày nghỉ, mốc và mapping trạng thái qua issue property trên một ticket Jira được chọn; allocation vẫn được đồng bộ theo từng ticket. Kế hoạch dự kiến không tạo worklog. Cấu hình có xuất/nhập bản sao JSON.

Capacity có thêm view **Theo ticket** để xem remaining, phần đã phân bổ, thiếu giờ và hạn xử lý. KPI giờ/tải theo người tính toàn bộ allocation của những người đang hiển thị; dòng phụ cho biết giờ thuộc ticket đang lọc. Phạm vi JQL trên form cần **Tải từ Jira** trước khi catalog thay đổi. Thanh chính cho biết số ticket có kế hoạch cục bộ chưa đồng bộ. Gợi ý xếp lịch mặc định giữ assignee; có thể cho phép gợi ý người khác.

Capacity nhận diện cả custom field tên **Dev Team** và Team field chuẩn của Jira (thường hiển thị tên **Team**). Dropdown lấy tên và ID từ các ticket được giao cho bạn, tối đa 500 ticket; đây không phải danh bạ đầy đủ của tổ chức. Bấm **Tải lại lựa chọn team** để đọc lại Jira. Với Team field chuẩn, chọn giá trị gợi ý hoặc nhập UUID Team; lọc dùng toán tử khớp chính xác.

Bộ lọc Capacity tách nguồn Jira (JQL + Dev Team, cần tải), người, ticket và tuần. Chỉ số đếm cho biết số người/ticket đang xem. Khi lọc người, ticket chưa giao chỉ hiện nếu bật tùy chọn tương ứng hoặc đã có phân bổ cho người trong phạm vi. Bộ lọc đặt tên lưu cả tuần; áp dụng bộ lọc khác JQL sẽ hiện cảnh báo cần tải lại catalog.

Xem [hướng dẫn Capacity Planner](docs/CAPACITY_PLANNER.md) để biết công thức, cách dùng và giới hạn đồng bộ.

## Chrome Extension chạy trong tab riêng

1. Nếu công ty cho phép, mở `chrome://extensions` trong Chrome, bật **Developer mode** và chọn **Load unpacked**. Chọn thư mục `D:\Jira Assistant\dist-extension`. Nếu dùng tệp ZIP, giải nén rồi chọn thư mục chứa `manifest.json`.
2. Khi nâng cấp, bấm **Reload** trên thẻ Jira Assistant rồi đóng trang Assistant cũ. Bấm biểu tượng extension từ bất kỳ tab nào hoặc mở trang Assistant đã lưu trong dấu trang.
3. Lần đầu, kiểm tra tên site rồi chọn **Kết nối Jira**. Chrome sẽ hỏi quyền truy cập site này. Sau khi đọc được hồ sơ Jira, ứng dụng ghi nhớ site và tự tải ticket, worklog khi mở lần sau.
4. Extension gửi yêu cầu REST từ trang Assistant bằng phiên đăng nhập Jira trong hồ sơ Chrome hiện tại. Khi phiên hết hạn, chọn **Đăng nhập Jira trong Chrome**, hoàn tất đăng nhập rồi quay lại Assistant và chọn **Kết nối Jira**. **Ngắt kết nối** sẽ tắt tự kết nối cho đến lần kết nối thủ công kế tiếp.
5. Web và extension lưu nháp riêng trong trình duyệt. Nếu thay đổi mã nguồn, chạy `npm.cmd run build:extension` rồi tải lại extension.

Khi đã kết nối, chọn **Tần suất đồng bộ** trên thanh công cụ để dùng chế độ thủ công, mỗi 3 giây hoặc mỗi 5 giây. Tự đồng bộ cập nhật danh sách việc được giao và worklog tuần đang xem. Khi gặp lỗi, bấm nút đồng bộ để thử lại.

Khi chưa kết nối, trang chào giới thiệu không gian làm việc và có nút **Kết nối Jira** để mở lựa chọn đăng nhập. Hỗ trợ `#oauth-*` vẫn tự mở bước OAuth tương ứng khi quay lại từ Atlassian.

## Giao diện và ngôn ngữ

Mỗi màn hình có hai nút cạnh tên màn hình trên thanh trên: **i** mở phần tóm tắt ngắn về tính năng, còn nút **Hướng dẫn** có biểu tượng tài liệu mở modal gồm Tổng quan, Các bước sử dụng và Lưu ý riêng cho màn hình hiện tại. Hai nút vẫn hiện khi cửa sổ hẹp. Có thể đóng modal bằng nút Đóng hoặc phím Escape. Màn hình chào trước khi kết nối cũng có cả hai biểu tượng. Nội dung đổi theo ngôn ngữ Việt/Anh đang chọn.

Giao diện dùng bố cục Dashboard cho cả extension và bản web. Thanh điều hướng bên trái có các màn hình **Worklog**, **Issues**, **Timesheet**, **Calendar**, **Report**, **Capacity Plan**, **Daily Review**, **Weekly Planning**, **AI Assistant** và **Settings**. Bấm nút ở góc trên bên phải sidebar để thu gọn; khi đã thu gọn, bấm logo để mở rộng. Nội dung mặc định tận dụng chiều rộng màn hình. Ở vùng hiển thị hẹp, điều hướng chuyển thành hàng ngang có thể cuộn.

Trong **Cài đặt**, thay đổi giao diện không cần tải lại trang:

- **Thu phóng giao diện:** 75–150%, bước 5%, có nút về 100%. Khi kéo thanh, phần trăm hiển thị trước và mức zoom áp dụng lúc thả để thanh điều chỉnh không dịch chuyển trong lúc kéo; dùng bàn phím áp dụng ngay. Tùy chọn này áp dụng cho ứng dụng và hộp thoại, độc lập với zoom của Chrome.
- **Điều hướng:** Biểu tượng hoặc Chi tiết, dùng chung lựa chọn với nút thu/mở sidebar.
- **Mật độ:** Thoải mái hoặc Gọn để điều chỉnh khoảng cách hiển thị.
- **Chiều rộng nội dung:** Rộng hoặc Giới hạn, tùy cách sử dụng màn hình lớn.
- **Giao diện:** Theo hệ thống, Sáng hoặc Tối. Chế độ hệ thống tự cập nhật khi đổi giao diện Windows.
- **Ngôn ngữ:** Tiếng Việt hoặc English (United States); ngày tháng tiếng Anh hiển thị theo quy ước Mỹ. Dữ liệu Jira giữ nguyên ngôn ngữ gốc.
- **Giảm chuyển động:** giảm hiệu ứng hiển thị; ứng dụng cũng tôn trọng thiết lập giảm chuyển động của hệ điều hành.

Tùy chọn lưu trong hồ sơ trình duyệt hiện tại; bản web và extension lưu riêng, không đồng bộ qua tài khoản Jira. Khôi phục tùy chọn bố cục không xóa nháp, bộ đếm, CSV hoặc kế hoạch nguồn lực; giao diện sáng/tối và ngôn ngữ vẫn được giữ.

Nút hình lá cờ trên header chuyển ngay giữa VI và EN bằng một lần bấm; Settings cũng có lựa chọn ngôn ngữ. Tần suất đồng bộ **Thủ công / Mỗi 3 giây / Mỗi 5 giây** nằm trong Settings khi đã kết nối Jira. Nút đồng bộ trên header tải ngay một lần. Nút tài khoản và hộp thoại hồ sơ Jira hiển thị cùng avatar đăng nhập, hoặc chữ viết tắt nếu không có ảnh hay ảnh không tải được.

Mỗi namespace có một tệp JSON cho từng ngôn ngữ trong `src/locales/{vi,en}`. Ví dụ, `tr('calendar:today')` lấy khóa `today` trong `calendar.json`. Quyết định thiết kế và tiêu chí kiểm tra nằm trong [kế hoạch Dashboard](docs/DASHBOARD_PLAN.md).

Thanh header giữ tên màn hình, mô tả ngắn có thể mở từ biểu tượng thông tin, ngôn ngữ, giao diện sáng/tối và thao tác nhanh của trang. Header đứng yên khi vùng nội dung chính cuộn, kể cả trên màn hình hẹp. Tiêu đề và mô tả lớn lặp lại trong nội dung đã được bỏ để tăng diện tích làm việc.

## Thông báo

Toast phân biệt thành công, thông tin, cảnh báo và lỗi. Thành công tự đóng sau 4,8 giây, thông tin sau 6 giây, cảnh báo sau 9 giây; lỗi cần được đóng thủ công. Rê chuột hoặc chuyển focus vào toast sẽ tạm dừng đồng hồ. Toast thành công sau khi lưu/gửi worklog có nút **Xem bảng giờ**. Thông báo trùng khi đang chờ được gộp; hàng đợi giữ tối đa bốn mục và ưu tiên thông báo quan trọng. Toast đọc được bằng trình đọc màn hình, nút đóng có nhãn và vị trí tránh vùng an toàn của thiết bị; trong Calendar nó nằm ở góc trên để không che thao tác cuối lịch.

## Lịch làm việc

- Chọn **Lịch** rồi xem theo ngày, tuần làm việc từ thứ Hai đến thứ Sáu hoặc cả tuần. Thanh chế độ có đúng ba lựa chọn tương ứng. Bấm tiêu đề ngày để chuyển sang xem một ngày. Lịch sử dụng múi giờ trên máy.
- Bấm một ô trống hoặc kéo chuột theo chiều dọc trong cùng ngày để chọn giờ, mỗi ô 15 phút. Di chuyển tới mép trên hoặc dưới để cuộn khi kéo. Chọn ticket, kiểm tra thời lượng và bấm **Gửi lên Jira** để ghi trực tiếp, hoặc **Lưu nháp** để gửi sau.
- Bấm một khối giờ để sửa. Màu vàng là bản nháp. Chọn **Xem nháp** ở cuối lịch để duyệt từng bản ghi trước khi gửi. Có thể lưu nháp cho ngày tới và gửi từ thời điểm bắt đầu. Sửa worklog đã đồng bộ sẽ cập nhật Jira ngay khi bấm **Cập nhật Jira**.
- Mỗi tuần tải các worklog bắt đầu trong tuần đó. Bản ghi qua nửa đêm được tính vào ngày bắt đầu.

## Daily Review

Màn **Daily Review** chọn ngày họp và JQL phạm vi team, tải tối đa 50 ticket cập nhật từ hôm trước. Nếu JQL nhập vào có `ORDER BY`, ứng dụng dùng phần điều kiện và sắp lại theo lần cập nhật mới nhất. Nhóm Đã hoàn thành dựa vào status category Done; đây không phải thời điểm hoàn thành chính xác. Nhóm Cần chú ý đánh dấu ticket chưa Done bị quá hạn hoặc có trạng thái/nhãn chứa `block`. Nhóm Dự kiến hôm nay đọc allocation theo ngày từ Capacity Planner cục bộ; ticket không còn trong catalog vẫn hiện theo mã và tên người được phân bổ. Nếu cache Capacity sai cấu trúc, màn hình báo lỗi dữ liệu và không dùng phần hỏng. Dữ liệu dự kiến không phải worklog thực tế. Ba ô ghi chú Đã làm, Hôm nay, Vướng mắc lưu trong trình duyệt theo site/tài khoản/ngày và không gửi lên Jira. JQL chỉ lọc danh sách ticket cập nhật, không lọc phân bổ Capacity.

## Cập nhật ticket

Trong **Công việc**, bấm tiêu đề ticket. Với tài khoản đang kết nối, thao tác lưu, đổi trạng thái và gửi bình luận cập nhật trực tiếp Jira.

Có thể cập nhật ticket không được giao cho tài khoản đang đăng nhập khi Jira cho phép. Các thao tác sửa trường, chuyển trạng thái, bình luận, worklog và đồng bộ Capacity tuân theo quyền Jira; sửa/xóa worklog vẫn giới hạn ở bản ghi do chính bạn tạo. Nháp và kế hoạch cục bộ không bị ảnh hưởng.

Header modal dùng mã ticket ngắn; phần nội dung đặt trạng thái, project, liên kết Jira và summary theo thứ bậc rõ ràng, không lặp mã/summary. Phần mô tả và bình luận giữ cấu trúc ADF Jira khi hiển thị: đoạn văn, tiêu đề, danh sách, in đậm/nghiêng/gạch chân, mã, trích dẫn, bảng, mention và liên kết an toàn. Nội dung dài cuộn trong modal; trường và thanh điều hướng tự co giãn để tránh đè lên nhau.

- **Trường dữ liệu** hiển thị các trường ngày, ngày giờ, những lựa chọn đơn được hỗ trợ và trường ETA dạng số hoặc văn bản ngắn. Ứng dụng đọc metadata của ticket để xác định Start date, Due date, Dev due date và ETA theo cấu hình dự án. Khi lưu, chỉ các giá trị thay đổi được gửi. Nếu giá trị hiện tại đã khác lúc mở ticket, hãy mở lại ticket để xem dữ liệu mới.
- **Trạng thái** hiển thị các bước chuyển Jira cung cấp và hỗ trợ trường bắt buộc dạng ngày, ngày giờ, số, văn bản, văn bản nhiều dòng và lựa chọn đơn. Với kiểu Jira khác chưa hỗ trợ, chọn **Mở trong Jira**. Xem [API ticket và workflow](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issues/).
- **Bình luận** tải theo từng trang 20 mục và hiển thị phạm vi hạn chế nếu Jira trả về. Bình luận mới có thể dùng quyền mặc định, giới hạn theo nhóm Jira hoặc vai trò dự án; nhập đúng tên nhóm/vai trò như cấu hình trên Jira. Xem [API bình luận](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-comments/).
- Nếu không nhận được phản hồi sau khi lưu, kiểm tra lại trên Jira trước khi gửi lại. Chế độ CSV chỉ hỗ trợ làm việc trên máy.

## Tìm ticket bằng JQL

Trong tab **Công việc**, mở **Dựng bộ lọc JQL** để ghép project, người được giao, status, loại ticket và từ khóa trong summary. Ứng dụng hiển thị JQL trước khi chạy; mặc định loại ticket thuộc status category Done. Có thể chọn bộ lọc đã lưu hoặc lưu cấu hình hiện tại theo tên. Bộ lọc lưu trong trình duyệt theo site/tài khoản, tối đa 30 mục; custom assignee nhận tên hoặc account ID. Vẫn có thể nhập JQL trực tiếp bằng tiền tố `jql:` trong ô tìm kiếm.

**Dev Team** là bộ lọc theo trường Jira, không phải nhóm roster của Capacity. Nhập tên team hoặc ID; nếu cần phân biệt các trường trùng tên, nhập số ID của trường. Chọn **Có chứa** nếu trường dùng kiểu văn bản. Để xem ticket cả team trong Công việc, chọn người được giao **Bất kỳ** thay cho mặc định **Tôi**.

Danh sách kết quả hiển thị thêm project, người được giao và avatar, nhãn, hạn xử lý, lần cập nhật gần nhất cùng số liệu dự kiến/đã ghi/còn lại khi Jira trả về. Các input và select của bộ lọc dùng cùng kiểu viền, kích thước và focus state với phần còn lại của ứng dụng.

## AI Assistant

Mục **AI Assistant** chạy kiểm tra cục bộ, không kết nối mô hình AI và không tự ghi Jira.

- **Flag / Config:** chọn ticket từ danh sách, nhập mã Jira hoặc dùng ticket hiện tại đã điền sẵn. Công cụ đọc tiêu đề, mô tả và nhãn; áp dụng quy tắc Nex Dev Assistant v0.3.0 để sinh hai file SQL ON/OFF theo `ff.<scope>.<feature>.enabled` hoặc một file theo `config.<scope>.<description>`. Ví dụ, marker `[PSBO]` là `partner`; trong mô tả có thể dùng `Scope: partner`, `Type: config`, `Config key: config.partner.request-timeout` và `Default value: 0` để cung cấp dữ liệu rõ ràng.
- Ô **Jira ticket** khi trống hiển thị tối đa 6 ticket chưa hoàn thành được giao cho bạn, sắp theo lần cập nhật mới nhất; bấm vào ô để mở lại gợi ý. Ô tìm từ danh sách đã tải và tìm Jira khi nhập ít nhất hai ký tự; mã đầy đủ được tìm chính xác, phần chữ tìm trong summary. Khi mất kết nối, gợi ý chỉ lấy từ danh sách ticket đã tải.
- **Cài đặt mặc định** ngay trong tab lưu procedure, môi trường và ánh xạ Dev Team sang scope. Có sẵn `Partner Service → partner` và `Payment → payment`; có thể sửa hoặc thêm ánh xạ. Scope nhập thủ công được ưu tiên, tiếp theo là scope rõ ràng trong ticket, rồi mới dùng Dev Team. Giá trị Dev Team được đọc từ ticket Jira khi tạo đề xuất.
- Key ưu tiên `Flag key`/`Config key`, rồi `Feature name`/`Config name` trong mô tả. Nếu không có, công cụ chỉ lấy cụm tên tính năng hoặc cài đặt nhận diện được từ tiêu đề; thông tin triển khai, mục đích bổ sung và giá trị không đi vào key. Ví dụ, `[PSBO] Enable Quick Checkout via the new payment API` cho `ff.partner.quick-checkout.enabled`. Nếu không tách được tên rõ ràng, chưa sinh SQL; có thể điền tên ở **Điều chỉnh tùy chọn**.
- Nếu ticket thiếu phạm vi, loại không rõ, `Type` mâu thuẫn với `Flag key`/`Config key`, hoặc Config chưa nêu giá trị, công cụ không tạo SQL giả định. Bổ sung dữ liệu ở **Điều chỉnh tùy chọn**, nơi cũng có thể đổi môi trường và procedure. Mặc định chọn DEV-ENV, QAT-ENV và STG-ENV, có thể chọn thêm IW hoặc PSG.
- **Điều chỉnh tùy chọn:** tự đọc loại ticket để hiện trường Config ngay cả khi chọn “Theo ticket”. Trường trống dùng dữ liệu ticket; Value type có chế độ tự động riêng, còn kiểu chọn tay áp dụng cả khi giá trị lấy từ ticket. Giá trị nhập tay ở chế độ tự động dùng kiểu văn bản; chọn Number/Boolean nếu cần. Đổi loại sẽ xóa điều chỉnh giá trị; đổi ticket reset form về mặc định và thoát sửa lịch sử. Có nút đặt lại, chỉ báo đang điều chỉnh và lỗi tại trường; lỗi tự mở phần điều chỉnh và chuyển focus tới trường cần sửa. Không thể bỏ chọn môi trường cuối cùng.
- SQL dùng sáu tham số theo extension cũ. Các môi trường được gộp bằng dấu phẩy; `LAST_UPDATE_BY` lấy mã ticket hoặc `NULL`. Tên procedure mặc định là `up_dba_insert` và có thể đổi cho repo dùng tên khác. Có thể sao chép từng file SQL hoặc lệnh PowerShell tạo file theo cấu trúc repo cũ. Ứng dụng không tự tạo file, chạy PowerShell, kết nối DB hay thực thi procedure.
- **Lịch sử Flag / Config:** lưu tối đa 50 đề xuất gần nhất theo site/tài khoản trong localStorage. Có thể nạp đề xuất vào form để sửa rồi tạo lại, hoặc xóa mục. Cài đặt và lịch sử chỉ lưu trong trình duyệt hiện tại, không đồng bộ Jira.
- **Rà soát bình luận:** dùng trong AI Assistant hoặc từ ô soạn bình luận trong **Chi tiết ticket**. Checklist chỉ phát hiện dấu hiệu nhắc đến môi trường, bằng chứng và bước tiếp theo; không xác minh các tuyên bố. Có thể xem và áp dụng đề xuất bỏ dòng trống ở đầu/cuối bản nháp. Sau khi áp dụng định dạng, checklist được giữ lại, có thông báo đã áp dụng và focus trở về ô soạn thảo. Sửa nội dung sẽ ẩn kết quả cũ để review lại. Preview cao tối thiểu 12rem, có thể kéo giãn và chuyển thành một cột ở vùng hẹp. Nhận diện thêm Tested/Testing, QAT/STG/IW/PSG và nhãn Next/TODO. Công cụ không tự đăng và không thay đổi phạm vi hiển thị bình luận.
- **Phân loại lỗi:** tải ticket theo mã hoặc nhập thêm bằng chứng. Quy tắc xét 11 nguyên nhân theo thứ tự và chọn mục đầu tiên có căn cứ; có thể xác nhận/bác bỏ từng quy tắc. Nhóm tiếp nhận chỉ để tham khảo, không gán người trên Jira. Công cụ không mở hay xác minh tài liệu FS/Figma.
- Khi chuyển **Bug → Code Review**, nếu Jira trả trường chọn đơn **Bug Root Cause**, chọn **Gợi ý nguyên nhân → Điền vào trường** để dùng đề xuất. **Missed requirement** và **Wrong implementation** cần link đúng mục FS và bình luận chứa link. Ứng dụng có thể chèn nội dung vào bản nháp mà không xóa bình luận đang soạn. Đăng bình luận và đổi trạng thái là hai thao tác riêng; có thể dùng lại bình luận chứa cùng link đã tải, kể cả qua **Tải bình luận cũ hơn**. Nếu không ánh xạ được lựa chọn, dùng dropdown Jira.

Bản nháp Review Comment và nội dung chưa tạo đề xuất chỉ giữ trong phiên, mất khi tải lại. Cài đặt mặc định và đề xuất đã tạo được lưu cục bộ như mô tả trên.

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
2. Trong **Permissions**, thêm Jira API với các classic scopes `read:jira-user`, `read:jira-work`, `write:jira-work`, `read:sprint:jira-software`. Ứng dụng yêu cầu thêm `offline_access` để làm mới phiên trong bộ nhớ. Quyền ghi của scope Jira rộng hơn thao tác worklog. Nếu ứng dụng OAuth đã được cấp quyền trước đây, cập nhật scope và kết nối lại.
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
- **Gửi lên Jira** cho phép chọn từng nháp của tuần. Mỗi mục được gửi riêng; gửi trực tiếp từ Calendar cũng lưu nháp trước để không mất sau khi tải lại. Nếu Jira chưa xác nhận kết quả, gửi lại cùng nháp chỉ đối chiếu bản ghi cũ, không tạo thêm. Nếu vẫn không xác nhận được, hãy kiểm tra ticket trong Jira trước khi tạo nháp mới. Việc sửa hoặc xóa giờ đã ghi tác động trực tiếp tới Jira. Ứng dụng giữ nguyên Remaining Estimate.
- **Bảng giờ** nhóm theo ticket, chỉ cộng worklog của bạn. CSV gồm cả nháp với cột trạng thái riêng. **Sao chép ngày** tạo nội dung báo cáo từ các bản ghi trong ngày.
- **Mẫu ghi chú**: trong trình sửa worklog, chọn ghi chú gần đây của cùng project trong tuần đang xem hoặc lưu ghi chú hiện tại thành mẫu có tên. Mẫu được lưu cục bộ theo site/tài khoản và có thể xóa; chúng chỉ điền vào bản nháp, không tự gửi Jira.

Nháp, bộ đếm và dấu lần gửi lưu trong localStorage của hồ sơ trình duyệt theo site và tài khoản. Khi dữ liệu worklog bị hỏng, Dashboard vẫn mở được và hiển thị phần dữ liệu đọc được. Trước lần lưu tiếp theo, dữ liệu gốc được giữ ở khóa có hậu tố `:recovery:<timestamp>`. Dữ liệu có thể gồm tiêu đề ticket và ghi chú; xóa dữ liệu site cũng xóa nháp, bản sao và dấu lần gửi. Ứng dụng không gửi dữ liệu đến dịch vụ AI.

## Công cụ nâng cao trong báo cáo

- **Dự báo sprint** tải issue và ngày sprint từ Jira, rồi so sánh estimate còn lại với worklog team trong 7 ngày gần nhất. Có thể đặt lại bộ lọc khi đang tải; phản hồi cũ không áp dụng lại bộ lọc. Dự báo hoàn tất theo ngày làm việc và đánh dấu nguy cơ trễ khi sprint có ngày kết thúc. Phần worklog team giới hạn 100 issue.
- **Đối chiếu worklog** kiểm tra thủ công worklog của bạn trong khoảng ngày đang chọn. Lần đầu lưu baseline cục bộ; lần sau báo mục được thêm, sửa hoặc xóa. Tính năng chỉ đọc Jira và lưu snapshot metadata tối thiểu trong hồ sơ trình duyệt.
- **Ticket tồn đọng** lọc ticket chưa hoàn thành trong tối đa 12 project, đánh dấu quá hạn, lâu chưa cập nhật, chưa giao hoặc có từ khóa trạng thái/nhãn thể hiện bị chặn. Tải tối đa 50 ticket mỗi lần.
- Trang đang chọn được lưu theo site/tài khoản và phục hồi sau khi tải lại.

## Weekly Planning

Màn **Weekly Planning** dùng kế hoạch Capacity và catalog ticket đang lưu trong trình duyệt để chuẩn bị họp tuần. Chọn tuần và nhóm cục bộ để xem giờ khả dụng, giờ dự kiến đã phân bổ, người quá tải, ticket cần quyết định và số ticket chưa đồng bộ. Khi lọc nhóm, số giờ dùng để tính thiếu phân bổ và phân bổ trễ hạn chỉ lấy từ người trong nhóm; giờ do nhóm khác nhận được ghi riêng bên cạnh ticket. Danh sách cần quyết định gồm ticket thiếu phân bổ so với remaining Jira, chưa có estimate, phân bổ sau hạn, quá hạn hoặc chưa có người được giao. Nút **Xếp việc** cho phép chọn thành viên, ngày và số giờ trong tuần; allocation được kiểm tra sức chứa, lưu cục bộ và đánh dấu chờ đồng bộ. Có nút mở **Theo ticket** và **Lịch phân bổ** để chỉnh kế hoạch chi tiết; tuần và nhóm đã chọn được dùng chung với Capacity. Ghi chú mục tiêu, quyết định và vướng mắc lưu cục bộ theo site/tài khoản/tuần, không gửi lên Jira. Màn hình chỉ hiển thị 100 mục cần quyết định đầu tiên và cảnh báo nếu catalog Jira đã bị giới hạn; dữ liệu dự kiến không phải worklog thực tế.
