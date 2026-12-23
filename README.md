# Jira Assistant

Ứng dụng cá nhân cho developer dùng Jira Cloud REST API v3 và Worklog mặc định. Chạy cục bộ trên Windows với Node.js 24. Không cần MCP hoặc máy chủ bên ngoài để lưu nháp.

Xem [PROJECT_STATUS.md](PROJECT_STATUS.md) để biết kiến trúc, trạng thái task, giới hạn đã biết và cách cập nhật ghi chú sau mỗi thay đổi.

Các đoạn mã, SQL/lệnh tạo file và ô chỉ đọc có icon sao chép bên trong. Bấm nội dung hoặc icon để copy; khi thành công, icon đổi thành dấu xác nhận trong 2 giây. Nếu clipboard bị chặn, icon báo lỗi và có thể bấm để thử lại. Nút copy hỗ trợ bàn phím; ô nhập chỉnh sửa vẫn dùng để nhập liệu.

## Kế hoạch nguồn lực

**Kế hoạch Capacity** có một mục điều hướng với bốn tab trong cùng trang: **Theo người (People)**, **Theo ticket (Work)**, **Bản đồ tải (Heatmap)** và **Lịch phân bổ (Schedule)**. Mỗi lần chỉ hiển thị một view; bộ lọc và dữ liệu phân bổ được dùng chung khi chuyển tab. Tải ticket theo JQL, đặt giờ làm/ngày nghỉ từng thành viên, thêm hoặc kéo chuyển phân bổ và kiểm tra khả năng nhận thêm việc. Có thể lưu bộ lọc, nhập roster từ Jira Group vào team cục bộ, chọn trạng thái **Dev Delivered**, hoặc tạo gợi ý xếp lịch từ ticket chưa lên lịch; gợi ý phải xem trước và xác nhận, chỉ lưu thành kế hoạch cục bộ. Màn hình đối chiếu so sánh allocation dự kiến với worklog Jira thực tế cho tối đa 100 ticket trong tuần. Có thể chia sẻ roster, giờ làm, ngày nghỉ, mốc và mapping trạng thái qua issue property trên một ticket Jira được chọn; allocation vẫn được đồng bộ theo từng ticket. Kế hoạch dự kiến không tạo worklog. Cấu hình có xuất/nhập bản sao JSON.

Capacity có thêm view **Theo ticket** để xem remaining, phần đã phân bổ, thiếu giờ và hạn xử lý. KPI giờ/tải theo người tính toàn bộ allocation của những người đang hiển thị; dòng phụ cho biết giờ thuộc ticket đang lọc. Mở **Nguồn Jira** rồi bấm **Tải phạm vi Jira** để thay catalog; catalog đã tải được giữ khi mở lại trang. Thanh chính cho biết số ticket có kế hoạch cục bộ chưa đồng bộ. Gợi ý xếp lịch mặc định giữ assignee; có thể cho phép gợi ý người khác.

Capacity nhận diện cả custom field tên **Dev Team** và Team field chuẩn của Jira (thường hiển thị tên **Team**). Dropdown lấy tên và ID từ các ticket được giao cho bạn, tối đa 500 ticket; đây không phải danh bạ đầy đủ của tổ chức. Trong **Nguồn Jira**, chọn Dự án, Team, Trạng thái và Người được giao từ danh sách có tìm kiếm, không cần nhớ mã hay ID. Bấm **Tải lại danh sách** để đọc lại Jira. Điều kiện khác viết trong **JQL nâng cao**.

Tuần và người nằm trên thẻ phạm vi; **Bộ lọc ticket** và **Nguồn Jira** (JQL + Dev Team, cần tải) mở riêng khi cần. Chỉ số đếm cho biết số người/ticket đang xem. Khi lọc người, ticket chưa giao chỉ hiện nếu bật tùy chọn tương ứng hoặc đã có phân bổ cho người trong phạm vi. Bộ lọc đặt tên lưu cả tuần; áp dụng bộ lọc khác JQL sẽ hiện cảnh báo cần tải lại catalog.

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

Nút **Hướng dẫn** cạnh tên màn hình mở hộp thoại gồm Tổng quan, Các bước sử dụng và Lưu ý riêng cho màn hình hiện tại. Nút vẫn hiện khi cửa sổ hẹp và có cả trên màn hình chào. Có thể đóng hộp thoại bằng nút Đóng hoặc phím Escape. Nội dung đổi theo ngôn ngữ Việt/Anh đang chọn.

Giao diện dùng bố cục Dashboard cho cả extension và bản web. Thanh điều hướng bên trái có các màn hình **Worklog**, **Issues**, **Chờ phản hồi**, **Timesheet**, **Calendar**, **Report**, **Capacity Plan**, **Rà soát ngày**, **Kế hoạch tuần**, **Trợ lý AI** và **Settings** khi chọn tiếng Việt. Bấm nút ở góc trên bên phải sidebar để thu gọn; khi đã thu gọn, bấm logo để mở rộng. Nội dung mặc định tận dụng chiều rộng màn hình. Ở vùng hiển thị hẹp, điều hướng chuyển thành hàng ngang có thể cuộn và ẩn phần đầu sidebar.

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

Thanh header giữ tên màn hình, nút Hướng dẫn, ngôn ngữ, giao diện sáng/tối và thao tác nhanh của trang. Header đứng yên khi vùng nội dung chính cuộn, kể cả trên màn hình hẹp. Tiêu đề và mô tả lớn lặp lại trong nội dung đã được bỏ để tăng diện tích làm việc.

**Bảng lệnh (Ctrl+K, trên Mac là ⌘K)** mở nhanh màn hình, ticket, công cụ AI, ghi giờ và bộ đếm bằng bàn phím; nút kính lúp trên header mở cùng bảng. Gõ không dấu vẫn tìm được. Gõ đủ mã ticket để mở, ghi giờ, bấm giờ hoặc hỏi AI; gõ cả dòng như `ABC-12 1h30 sửa lỗi` để đưa sang Ghi nhanh. Bảng lọc trên ticket đã tải; muốn tìm cả Jira thì chọn dòng **Tìm trên Jira**. Phím tắt không mở bảng khi đang có hộp thoại khác.

## Bảng giờ tuần

Trong **Timesheet**, chọn tuần để xem giờ đã ghi và giờ nháp theo ticket và ngày. Giờ nháp có nhãn riêng và không cộng vào tổng giờ đã ghi. Khi chưa tải được worklog, tổng ngày và tuần hiện `-` thay vì `0h`. Bấm ngày ở đầu cột để mở **Worklog** của ngày đó. **Xuất CSV** vẫn xuất cả giờ đã ghi và nháp, có cột trạng thái.

## Báo cáo

- **Thời gian:** giờ cá nhân trong kỳ, xu hướng, so với kỳ trước, phân bổ và bảng chi tiết. Giờ của bạn trong kỳ được ghi nhãn riêng với estimate và tổng giờ trên ticket Jira.
- **Rà soát:** dùng chung kỳ với Thời gian để xem phát hiện, kiểm tra thay đổi worklog, nhật ký, và xuất/nhập gói duyệt bảng giờ. Đối chiếu Jira xét toàn bộ worklog cá nhân trong kỳ, không áp dụng lọc ticket/sprint.
- **Tiến độ Jira:** xem sprint của nhóm hoặc ticket tồn đọng theo project. Bộ lọc ở đây độc lập với báo cáo cá nhân. Lối tắt **Kế hoạch và thực tế** chuyển đến công cụ có sẵn trong Capacity; chọn phạm vi và bấm tải ở đó.

Trong bảng **Chi tiết worklog**, tìm theo mã, tiêu đề hoặc ghi chú; lọc theo trạng thái, bấm tiêu đề để sắp xếp và chuyển trang nếu có nhiều bản ghi. Tổng kết quả tách giờ đã ghi và nháp cục bộ trong kỳ. **Xuất CSV kết quả lọc** xuất tất cả dòng khớp trên mọi trang theo thứ tự đang xem; nút **Xuất CSV** trên thanh bộ lọc kỳ vẫn giữ phạm vi cũ. Tìm và lọc trong bảng không đổi các biểu đồ, chỉ số hoặc bộ lọc kỳ.

**Tóm tắt theo tuần** trình bày tuần mới nhất trước, tách tổng giờ, số worklog đã gửi, số ticket, thời lượng và ghi chú theo từng ticket. Khoảng ngày trên mỗi thẻ là phần của tuần nằm trong kỳ đã chọn. Bản nháp không cộng vào tóm tắt; nút sao chép giữ cùng nội dung ở dạng văn bản.

Mở từng nhóm trong **Cần xem lại** để biết ngày, ticket, khoảng giờ, trạng thái và ghi chú liên quan. Ngày chưa đủ giờ hiển thị giờ đã ghi, mục tiêu đã cấu hình và phần còn thiếu. Kết quả theo phạm vi bộ lọc báo cáo, riêng tổng giờ theo ngày luôn tính mọi ticket trong ngày; có tính đến nháp cục bộ khi kiểm tra chồng lấn; một worklog có thể thuộc nhiều nhóm. Việc mở nhóm không chỉnh sửa worklog.

## Thông báo

Toast phân biệt thành công, thông tin, cảnh báo và lỗi. Thành công tự đóng sau 4,8 giây, thông tin sau 6 giây, cảnh báo sau 9 giây; lỗi cần được đóng thủ công. Rê chuột hoặc chuyển focus vào toast sẽ tạm dừng đồng hồ. Toast thành công sau khi lưu/gửi worklog có nút **Xem bảng giờ**. Thông báo trùng khi đang chờ được gộp; hàng đợi giữ tối đa bốn mục và ưu tiên thông báo quan trọng. Toast đọc được bằng trình đọc màn hình, nút đóng có nhãn và vị trí tránh vùng an toàn của thiết bị; trong Calendar nó nằm ở góc trên để không che thao tác cuối lịch.

## Lịch làm việc

Mở **Hướng dẫn sử dụng** ở thanh tiêu đề Calendar để xem các bước lọc, đặt giờ làm, thêm worklog và đối chiếu Capacity. Nội dung đi theo ngôn ngữ giao diện.

- Chọn **Lịch** rồi xem theo ngày, tuần làm việc từ thứ Hai đến thứ Sáu hoặc cả tuần. Lịch nhớ chế độ ngày/tuần và lựa chọn danh sách trên trình duyệt. Bấm tiêu đề ngày để chuyển sang xem một ngày. Timeline và Danh sách dùng phần chiều cao còn lại của dashboard và có vùng cuộn riêng. Lịch sử dụng múi giờ trên máy.
- Bấm một ô trống hoặc kéo chuột theo chiều dọc trong cùng ngày để chọn giờ, mỗi ô 15 phút. Di chuyển tới mép trên hoặc dưới để cuộn khi kéo. Chọn ticket, kiểm tra thời lượng và bấm **Gửi lên Jira** để ghi trực tiếp, hoặc **Lưu nháp** để gửi sau.
- Bấm một khối giờ để sửa. Màu vàng là bản nháp. Chọn **Xem nháp** ở cuối lịch để duyệt từng bản ghi trước khi gửi. Có thể lưu nháp cho ngày tới và gửi từ thời điểm bắt đầu. Sửa worklog đã đồng bộ sẽ cập nhật Jira ngay khi bấm **Cập nhật Jira**.
- Mỗi tuần tải các worklog bắt đầu trong tuần đó. Bản ghi qua nửa đêm được tính vào ngày bắt đầu.

- Tổng từng ngày tách giờ đã gửi và nháp. **Cài đặt lịch** đặt mục tiêu theo ngày làm việc (mặc định 8 giờ từ thứ Hai đến thứ Sáu) và giờ bắt đầu/kết thúc. Bật **Chỉ giờ làm** để thu gọn timeline. Giờ còn thiếu dựa trên worklog đã gửi và chỉ hiện cho hôm nay và các ngày đã qua; thứ Bảy/CN không có mục tiêu.
- Ô tìm và ô trạng thái luôn hiện trên lịch: tìm theo mã ticket, tiêu đề hoặc ghi chú và lọc nháp/đã gửi. Bấm vào ô tìm là thấy gợi ý tối đa 6 ticket từ worklog đã tải trong tuần; chọn một gợi ý để lọc đúng ticket đó. Nội dung tìm kiếm chỉ được xử lý cục bộ. Tổng theo bộ lọc chỉ tính những ngày đang xem; tổng ngày, tổng tuần, xung đột và khoảng trống vẫn dùng đầy đủ worklog đã tải. Chọn **Danh sách** để xem các bản ghi theo ngày bắt đầu. Nút **Ghi giờ** ở thanh đầu trang và các khoảng trống mở trình sửa worklog để kiểm tra trước khi lưu/gửi.
- Khối chồng giờ có cảnh báo. Chân lịch hiển thị giờ dự kiến của ngày đang chọn từ Capacity cục bộ cho thành viên có ID trùng tài khoản Jira đang kết nối; giờ đã gửi nằm ở tiêu đề ngày. Nếu thiếu kế hoạch hoặc chưa khớp thành viên, lịch báo trạng thái tương ứng.

## Rà soát ngày (Daily Review)

Màn **Daily Review** chọn ngày họp và JQL phạm vi team, tải tối đa 50 ticket cập nhật từ hôm trước. Nếu JQL nhập vào có `ORDER BY`, ứng dụng dùng phần điều kiện và sắp lại theo lần cập nhật mới nhất. Nhóm Đã hoàn thành dựa vào status category Done; đây không phải thời điểm hoàn thành chính xác. Nhóm Cần chú ý đánh dấu ticket chưa Done bị quá hạn hoặc có trạng thái/nhãn chứa `block`. Nhóm Dự kiến hôm nay đọc allocation theo ngày từ Capacity Planner cục bộ; ticket không còn trong catalog vẫn hiện theo mã và tên người được phân bổ. Nếu cache Capacity sai cấu trúc, màn hình báo lỗi dữ liệu và không dùng phần hỏng. Dữ liệu dự kiến không phải worklog thực tế. Ba ô ghi chú Đã làm, Hôm nay, Vướng mắc lưu trong trình duyệt theo site/tài khoản/ngày và không gửi lên Jira. JQL chỉ lọc danh sách ticket cập nhật, không lọc phân bổ Capacity.

## Chờ phản hồi

Bấm **Tải bình luận** để xem ai đang chờ bạn trả lời và bạn đang chờ ai. Ứng dụng đọc 20 bình luận mới nhất của tối đa 40 ticket bạn được giao, đã tạo hoặc đang theo dõi, cập nhật trong 7, 14 hoặc 30 ngày. Quy tắc cố định, không dùng AI: **Đang chờ bạn** gồm bình luận nhắc tên bạn, bình luận sau bình luận của bạn, hoặc bình luận trên ticket được giao cho bạn; **Bạn đang chờ** gồm câu hỏi hoặc bình luận nhắc tên người khác của bạn mà chưa có trả lời. Bình luận chỉ nhắc tên người khác và bình luận của ứng dụng tự động không tính.

**Đã xử lý** ẩn ticket cho đến khi có bình luận mới, lưu trong trình duyệt. **Soạn phản hồi bằng AI** mở Trợ lý AI với ticket và mục đích điền sẵn; nội dung chỉ gửi đi sau khi bạn xem trước và xác nhận. Màn hình này không ghi gì lên Jira.

## Cập nhật ticket

Trong **Công việc**, bấm tiêu đề ticket. Với tài khoản đang kết nối, thao tác lưu, đổi trạng thái và gửi bình luận cập nhật trực tiếp Jira.

Có thể cập nhật ticket không được giao cho tài khoản đang đăng nhập khi Jira cho phép. Các thao tác sửa trường, chuyển trạng thái, bình luận, worklog và đồng bộ Capacity tuân theo quyền Jira; sửa/xóa worklog vẫn giới hạn ở bản ghi do chính bạn tạo. Nháp và kế hoạch cục bộ không bị ảnh hưởng.

Ticket Detail mở với mô tả bên trái, thông tin ticket bên phải và bình luận ngay bên dưới. Bố cục chuyển thành một cột theo chiều rộng nội dung modal. Các giá trị có cấu trúc hiển thị tên hoặc nội dung tóm tắt, và nút gửi bình luận nằm ngay dưới ô soạn. Mô tả và bình luận hiện cùng lúc với trường dữ liệu và chuyển trạng thái. Ô sửa mô tả dùng hết chiều rộng cột nội dung, cao tối thiểu 240px và giữ chiều cao phần mô tả trước khi sửa. Có thể kéo giãn theo chiều dọc. Bấm tiêu đề Summary để sửa ngay tại đầu ticket. Trạng thái hiện tại ở đầu mở danh sách bước chuyển khi chọn. Mỗi trường dữ liệu xuất hiện một lần tại giá trị tương ứng và có thể bấm để sửa khi được Jira hỗ trợ. Dropdown lưu khi chọn, văn bản/ngày lưu khi Enter hoặc rời ô, Escape hủy. Với văn bản nhiều dòng, Ctrl/Cmd+Enter lưu và Enter xuống dòng. Chuyển trạng thái đơn giản áp dụng khi chọn, còn bước có dữ liệu bắt buộc cần bổ sung và xác nhận. Bình luận có nút gửi tại chỗ. Phần dữ liệu workflow chỉ hiện khi bước chuyển yêu cầu bổ sung. Trên màn hình hẹp, mô tả và thông tin chuyển thành một cột.

Header modal dùng mã ticket ngắn; phần nội dung đặt trạng thái, project, liên kết Jira và summary theo thứ bậc rõ ràng, không lặp mã/summary. Phần mô tả và bình luận giữ cấu trúc ADF Jira khi hiển thị: đoạn văn, tiêu đề, danh sách, in đậm/nghiêng/gạch chân, mã, trích dẫn, bảng, mention và liên kết an toàn. Nội dung dài cuộn trong modal; trường và thanh điều hướng tự co giãn để tránh đè lên nhau.

- **Trường dữ liệu** lấy các trường có thao tác `set` từ metadata Jira của ticket, gồm summary, người phụ trách/báo cáo, labels, ngày/giờ, số, văn bản, boolean và lựa chọn đơn/nhiều. Trường người dùng tìm theo tên qua Jira khi nhập ít nhất hai ký tự. Lựa chọn đơn và boolean là dropdown đổi là lưu ngay; ngày chọn từ lịch lưu ngay, gõ tay lưu khi Enter hoặc rời ô; Esc hủy. Trường người dùng hiện tên đang chọn; lựa chọn nhiều là danh sách checkbox. Mô tả hiển thị ADF và sửa bằng văn bản thường tại chỗ (dòng trống = đoạn mới). Mô tả có định dạng (đậm, danh sách, code…) chỉ đọc kèm liên kết **Sửa trong Jira** để không mất định dạng. Các kiểu cấu trúc khác vẫn có editor JSON giữ nguyên cấu trúc. Khi lưu, metadata và giá trị hiện tại được đọc lại để kiểm tra quyền và phát hiện thay đổi đồng thời.
- Kết quả lưu thành công/thất bại của Ticket Detail hiện bằng toast phía trên modal. Vùng trạng thái Review Comment chỉ chiếm chỗ khi có nội dung thông báo.

- **Sao chép nhanh** dưới tiêu đề ticket: mã ticket, tên nhánh và thông điệp commit (cùng quy tắc với mục **Git** bên dưới), link Markdown tới trang Jira và **Prompt lập trình**. Prompt là đề bài cho Claude Code hoặc Codex, gồm tiêu đề, mô tả, link và tên nhánh; không gọi AI, không kèm bình luận (chỉ ghi số lượng). Xem lại thông tin nhạy cảm trước khi dán.
- Bình luận chưa gửi được giữ khi đóng ticket hoặc chuyển sang ghi giờ, đến khi đóng hoặc tải lại trang. Nội dung này không được lưu vào thiết bị.
- Nếu Jira đã lưu nhưng ứng dụng chưa tải lại được ticket, cảnh báo sẽ nói rõ là đã lưu và không cần gửi lại.
- **Git** (cuối cột thông tin): gợi ý tên branch dạng `bugfix/APP-123-tieu-de` (Bug, Defect, Lỗi) hoặc `feature/APP-123-tieu-de` (loại khác), lệnh `git checkout -b ...` và nội dung commit `APP-123: Tiêu đề` (tối đa 72 ký tự). Tiêu đề bỏ dấu tiếng Việt, tên branch tối đa khoảng 50 ký tự phần tiêu đề. Chỉ sao chép; ứng dụng không chạy git và không ghi Jira. Mã ticket không hợp lệ thì ẩn phần này.
- **Git ngay trong Jira (chỉ extension):** sau khi **Kết nối Jira**, trang issue của site đã cấp quyền (`/browse/KEY`, `/jira/...?selectedIssue=KEY`, `/issues/...`) có nút **Git** nổi ở góc dưới bên phải; bấm để xem và sao chép tên branch, lệnh checkout và nội dung commit. Panel chỉ đọc mã, tiêu đề và loại ticket bằng một GET cùng origin (phiên Jira của bạn), không ghi Jira. **Ngắt kết nối** gỡ panel. Ngôn ngữ panel theo ngôn ngữ trình duyệt (VI/EN), không theo cài đặt trong app. Cần build lại extension và **Reload**; extension nay có thêm quyền `scripting`, Chrome có thể yêu cầu xác nhận khi cập nhật.
- **Trạng thái** hiển thị các bước chuyển Jira cung cấp và hỗ trợ trường bắt buộc dạng ngày, ngày giờ, số, văn bản, văn bản nhiều dòng và lựa chọn đơn. Với kiểu Jira khác chưa hỗ trợ, chọn **Mở trong Jira**. Xem [API ticket và workflow](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issues/).
- **Bình luận** tải theo từng trang 20 mục và hiển thị phạm vi hạn chế nếu Jira trả về. Bình luận mới có thể dùng quyền mặc định, giới hạn theo nhóm Jira hoặc vai trò dự án; nhập đúng tên nhóm/vai trò như cấu hình trên Jira. Xem [API bình luận](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-comments/).
- Nếu không nhận được phản hồi sau khi lưu, kiểm tra lại trên Jira trước khi gửi lại. Chế độ CSV chỉ hỗ trợ làm việc trên máy.

## Tìm ticket bằng JQL

Trong **Công việc (Issues)**, chọn **Board** để xem kết quả tìm kiếm theo nhóm trạng thái Jira. **Board việc của tôi · 30 ngày** mở nhanh ticket tạo trong 30 ngày qua, được giao cho bạn và sắp xếp theo ngày tạo mới nhất. Thẻ hiển thị trạng thái hiện tại và mở Chi tiết ticket khi bấm tiêu đề. Board chỉ xem và giữ thao tác **Tải thêm** theo trang.

Trong **Công việc (Issues)**, bấm vào ô tìm để xem tối đa 6 ticket từ dữ liệu đã tải. Nhập mã hoặc tiêu đề để thu hẹp gợi ý. Dùng phím mũi tên và Enter hoặc bấm vào gợi ý để tìm đúng mã, hoặc bấm **Tìm kiếm** để chạy truy vấn. Khi nhập `jql:`, gợi ý chuyển sang bộ lọc JQL đã lưu.

Ô tìm kiếm hoạt động như ô tìm nhanh của Jira: chữ thường tìm trong tiêu đề, mô tả và bình luận (`text ~`); một hoặc nhiều mã ticket (`ABC-1, ABC-2`) tìm đúng các mã đó, mã không tồn tại hoặc không có quyền xem cho kết quả rỗng thay vì lỗi JQL. Ký tự đặc biệt của tìm kiếm văn bản Jira (`+ - & | ! ( ) { } [ ] ^ ~ * ? \ :`) được thoát tự động, nên có thể tìm `C++` hay `login-timeout`. Mỗi lần tải 50 ticket; bấm **Tải thêm** để đọc trang tiếp theo từ Jira. Ô **Sắp xếp** thay phần `ORDER BY` của truy vấn (cập nhật, ngày tạo, ưu tiên, hạn xử lý, mã); **Theo truy vấn** giữ nguyên thứ tự đã viết.

Calendar, Worklog, AI Assistant, Capacity, Reports và nhập sự kiện lịch dùng cùng cách hiển thị mã và tiêu đề. Gợi ý lấy từ dữ liệu phù hợp với mỗi màn hình: worklog của tuần, kết quả tìm, catalog, hoặc worklog trong kỳ báo cáo. Trình chọn Worklog và AI Assistant cũng có thể tra Jira khi đã kết nối.

Trong tab **Công việc**, mở **Dựng bộ lọc JQL** để ghép điều kiện như bộ lọc của Jira. Dự án, trạng thái, loại ticket, ưu tiên và nhãn là danh sách chọn nhiều lấy từ Jira (chọn nhiều giá trị thành `in (...)`); nếu Jira không trả về một danh sách cho tài khoản, vẫn có thể gõ giá trị rồi thêm vào. Người được giao chọn **Tôi**, **Chưa giao**, **Bất kỳ** hoặc **Người cụ thể**: tìm theo tên/email và lọc theo account ID. Có thêm sprint đang mở (`sprint in openSprints()`), lần cập nhật gần đây, hạn xử lý (quá hạn, trong 7 ngày, chưa có hạn) và từ khóa trong summary. Ứng dụng hiển thị JQL trước khi chạy. Mặc định loại ticket thuộc status category Done; khi đã chọn trạng thái cụ thể thì chỉ theo trạng thái đó (chọn `Done` sẽ thấy ticket Done). Bộ dựng được giữ lại theo site/tài khoản sau khi tải lại trang; **Xóa điều kiện** đưa về mặc định.

**Chọn bộ lọc** gộp bộ lọc lưu trên máy (tối đa 30, theo site/tài khoản) và bộ lọc đã gắn sao trên Jira (chỉ đọc, chạy theo JQL của bộ lọc). Bộ lọc trên máy đổi tên hoặc xóa được ngay cạnh danh sách; xóa cần xác nhận. Vẫn có thể nhập JQL trực tiếp bằng tiền tố `jql:` trong ô tìm kiếm.

**Dev Team** là bộ lọc theo trường Jira, không phải nhóm roster của Capacity. Nhập tên team hoặc ID; nếu cần phân biệt các trường trùng tên, nhập số ID của trường. Chọn **Có chứa** nếu trường dùng kiểu văn bản. Để xem ticket cả team trong Công việc, chọn người được giao **Bất kỳ** thay cho mặc định **Tôi**.

Danh sách kết quả hiển thị thêm project, người được giao và avatar, nhãn, hạn xử lý, lần cập nhật gần nhất cùng số liệu dự kiến/đã ghi/còn lại khi Jira trả về. Các input và select của bộ lọc dùng cùng kiểu viền, kích thước và focus state với phần còn lại của ứng dụng.

## Trợ lý AI (AI Assistant)

Menu chia theo việc cần làm: **Kỹ thuật** (Flag / Config, Đọc log ứng dụng), **Ticket** (Hỏi đáp về ticket, Tóm tắt và timeline, Phân tích yêu cầu, Kế hoạch thực hiện, Test case, Phân loại lỗi) và **Trao đổi** (Phản hồi theo ngữ cảnh, Rà soát bình luận). Soạn JQL, Bàn giao và Release notes đã có mã nguồn nhưng đang ẩn khỏi menu.

**Đọc log ứng dụng** cho phép dán đoạn log và nhập bối cảnh. Công cụ che các mẫu dữ liệu nhạy cảm ngay khi dán, kiểm tra lại trước khi gửi và giữ số dòng trong phần xem trước. Kết quả gồm dấu hiệu quan sát được, giả thuyết, kiểm tra tiếp theo và thông tin còn thiếu. Bấm số dòng để đối chiếu đoạn log đã che. Có thể sao chép bản phân tích. Cần duyệt payload trước khi gửi vì dữ liệu nhạy cảm ngoài các mẫu nhận diện vẫn có thể còn trong log.


Trong **Kế hoạch tuần → Của tôi**, chọn ngày để xem việc đã xếp, giờ trống và chọn việc dự phòng. **Soạn ưu tiên hôm nay bằng AI** đề xuất tối đa ba việc đã xếp và bước bắt đầu. **Rà nguy cơ trễ hạn** tính phần thiếu trước due date theo quỹ giờ trống của cả tuần đang xem. Chọn ticket cần giải thích để AI soạn phương án. Số giờ mô phỏng chưa được ghi vào kế hoạch.

Trong **Rà soát ngày**, khối **Cập nhật cuối ngày** tải worklog cá nhân theo ngày. Bạn chọn gửi giờ đã ghi, kế hoạch cá nhân và ghi chú đã xác nhận. Giờ nháp dùng để đối chiếu trên màn hình. Bản nháp AI có hoạt động/kết quả, việc tiếp theo và vướng mắc. Cả ba công cụ mở phần xem trước nội dung và yêu cầu xác nhận provider/model trước khi gửi. Kết quả có thể chỉnh và sao chép.


Bốn công cụ xử lý ticket trong Trợ lý AI:

- **Hỏi đáp về ticket:** đặt câu hỏi tự do về một ticket, hoặc bấm **Hỏi AI** trong hộp thoại ticket. Mỗi ý trả lời dẫn nguồn từ mô tả hoặc bình luận, mở ra xem được nguyên văn; phần nguồn không nói tới được liệt kê riêng. Mỗi câu hỏi gửi độc lập và xác nhận riêng.
- **Phân tích yêu cầu:** tách yêu cầu/AC theo nguồn, câu hỏi cần xác nhận và rủi ro trước khi bắt đầu.
- **Kế hoạch thực hiện:** đề xuất các bước, phụ thuộc/điều kiện trước và checklist kiểm tra. AI không đọc repository, không tự tạo subtask hoặc thực hiện kế hoạch.
- **Phản hồi theo ngữ cảnh:** soạn câu trả lời dựa trên ticket/bình luận và mục đích của bạn, tách câu hỏi/lưu ý trước khi gửi. Có thể sao chép riêng lời phản hồi hoặc cả bản nháp kèm nhãn/nguồn.

Chọn ticket bằng ô gợi ý rồi **Tải ticket**, hoặc thêm nguồn thủ công khi offline. Chỉ tải mô tả/trạng thái cùng trang 20 bình luận gần nhất và loại bình luận bị hạn chế hiển thị; có chỉ báo số lượng nguồn. Mỗi nguồn có thể chọn/bỏ chọn và sửa trước khi gửi. Có thể thêm trích đoạn FS/AC, bối cảnh kỹ thuật hoặc kết quả thực tế đã xác nhận; ứng dụng không tự mở link/tệp đính kèm. Chọn mục đích, người đọc (developer/QA/BA) và ngôn ngữ VI/EN; xem payload đã che thông tin rồi xác nhận provider/model riêng từng lần. Tổng đầu vào tối đa 16.000 ký tự, không tự cắt.

Kết quả có nhãn **Theo nguồn / Đề xuất / Cần xác nhận**, đối chiếu nguồn, sửa tại chỗ và sao chép Markdown/JSON. Kiểm tra tự động chặn sai cấu trúc/tham chiếu và một số chi tiết không có trong nguồn, không chứng minh AI diễn giải đúng; phần chỉnh tay chưa được kiểm tra lại. Không suy ra hoàn thành/test đạt/phát hành từ trạng thái Jira. Nguồn/kết quả chỉ giữ trong phiên theo từng công cụ và tài khoản, không tự đăng bình luận hoặc ghi Jira. Ba tác vụ mới có thể đặt provider/model riêng trong AI Providers.

AI Provider có **Mặc định theo tác vụ** để đặt provider/model riêng cho đặt tên Flag/Config, rà bình luận, phân loại Bug, tóm tắt, test case, JQL, bàn giao và release note. Lựa chọn lưu trên thiết bị, tách web/extension, không chứa API key; mỗi lần gửi vẫn phải xem trước và xác nhận. Nếu mặc định đã chỉ định không còn sẵn sàng, ứng dụng yêu cầu chọn lại thay vì tự đổi provider.

Khối cấu hình phân biệt thay đổi chưa lưu, cấu hình đã lưu và kiểm tra metadata theo đúng model/thời điểm. Đổi model/key trong extension xóa hiệu lực check cũ; web có nút **Tải lại cấu hình**. Lỗi mạng, timeout, lỗi dịch vụ, phản hồi bị cắt hoặc sai cấu trúc có thông báo riêng. Chi tiết cách dùng, contract và giới hạn kiểm tra tại [AI Providers](docs/AI_PROVIDERS.md).

**Nhà cung cấp AI:** mở biểu tượng phích cắm ngay trên **Cài đặt** ở sidebar, hoặc ngay trước Cài đặt ở màn hình chào. Trong extension, nhập **ID model** và **API key** cho Gemini, Claude hoặc Codex rồi bấm **Lưu cấu hình**. Model lưu trên thiết bị; API key chỉ giữ trong phiên Chrome, không đồng bộ và có thể xóa ngay trong hộp thoại. Khi bấm **Kiểm tra kết nối**, Chrome có thể hỏi quyền truy cập đúng máy chủ của nhà cung cấp. Extension không cần máy chủ Node.

Mỗi tab hiển thị model đã lưu và trạng thái API key mà không hiện lại key. Extension dùng `chrome.storage.local` cho model và `chrome.storage.session` cho key, tách theo provider; nhập key mới rồi lưu để thay thế. Kiểm tra định dạng tại trường chỉ xác nhận kiểu ID phù hợp (Gemini: `gemini-` hoặc `models/gemini-`; Claude: `claude-`; OpenAI: `gpt-` hoặc `codex-`) và loại bỏ ký tự không hợp lệ trong key. Chỉ thao tác kiểm tra được xác nhận mới xác minh quyền truy cập với nhà cung cấp. Xem phạm vi truy cập ở nút **ⓘ** cạnh tiêu đề hộp thoại.

Nếu không biết ID, nhập API key hoặc dùng key đã lưu rồi bấm **Tải danh sách model → Cho phép tải danh sách**. Không cần biết trước ID model. Chọn một ID từ kết quả; extension điền ID vào form để lưu, còn bản web chỉ dùng lựa chọn để kiểm tra và không sửa biến môi trường. Danh sách chỉ lấy một trang mỗi lần xác nhận, lọc ID theo quy tắc của tab và không bảo đảm quyền sinh nội dung; extension vẫn cho nhập ID thủ công.

Nếu Chrome chưa cung cấp quyền lưu trữ, hộp thoại tạm khóa biểu mẫu. Sau khi cập nhật extension, bấm **Reload** ở `chrome://extensions`, đóng tab Jira Assistant cũ rồi mở lại từ biểu tượng extension.

Bản web đọc cấu hình riêng từ biến môi trường của tiến trình Node; đặt cặp tương ứng rồi khởi động lại máy chủ:

| Provider | API key | ID model |
| --- | --- | --- |
| Google Gemini | `GEMINI_API_KEY` | `GEMINI_MODEL` |
| Anthropic Claude | `ANTHROPIC_API_KEY` | `ANTHROPIC_MODEL` |
| OpenAI Codex | `OPENAI_API_KEY` | `CODEX_MODEL` |

Chọn tab **Gemini**, **Claude** hoặc **Codex** để chỉ xem cấu hình của nhà cung cấp đó. Khối trên của biểu mẫu hiện cấu hình đã lưu; các trường bên dưới là dữ liệu đang chỉnh sửa. **Kiểm tra kết nối** hiển thị máy chủ đích và model trước; chỉ khi bấm **Cho phép kiểm tra** mới xin quyền host (nếu Chrome cần) và gửi yêu cầu. Yêu cầu chỉ đọc metadata model qua API chính thức với API key, không gửi cookie, prompt, ticket hoặc phiên Jira; kết quả thành công không xác nhận quota sinh nội dung. Không có tác vụ tự chạy hay tính năng kết nối Jira từ AI. Codex dùng API key của OpenAI, không dùng phiên CLI/ChatGPT hoặc quyền truy cập repo. Trên web, thao tác kiểm tra cần máy chủ Node, không hoạt động với Vite standalone.

AI chỉ nhận văn bản người dùng chủ động cung cấp và đã xem trước cùng nhà cung cấp đích. Mọi lần gửi hoặc gửi lại đều cần xác nhận riêng; không cấp cho AI công cụ Jira, thông tin đăng nhập Jira hay quyền tự thực hiện hành động.

Tên máy chủ nhận diện được trong URL, hostname dạng miền, địa chỉ IPv4/IPv6 và các trường `host`/`hostname`/`server` được thay bằng `[HOST]`; địa chỉ email được thay bằng `[EMAIL]`, trong bản xem trước và trước khi gọi nhà cung cấp. Tên tệp (`README.md`) và lời gọi mã (`a.b.run()`) được giữ nguyên. Cổng và đường dẫn vẫn được giữ lại; tên máy một nhãn không có `host:` (ví dụ `payment-db01`) không được nhận diện; kiểm tra bản xem trước để loại bỏ thông tin nhạy cảm khác nếu cần.

Mục **AI Assistant** mặc định chạy quy tắc cục bộ và không tự ghi Jira.

- **Tạo từ AI:** trong Flag / Config, tiêu đề và mô tả đã có của ticket đang chọn được điền sẵn; trường nhập tay trong Điều chỉnh tùy chọn được ưu tiên. Nếu chưa có nội dung, có thể tự dán vào. Bạn có thể sửa hoặc xóa nội dung rồi bấm **Xem trước yêu cầu → Cho phép gửi**. Nút này không tự tải thêm Jira; nội dung đã chỉnh hoặc đã xem trước không bị ghi đè khi dữ liệu đến muộn. AI chỉ gợi ý tên ngắn cho key, không chọn scope, giá trị, môi trường hay sinh SQL. Nút **Dùng tên và tạo đề xuất** mở xác nhận môi trường rồi tạo SQL theo luồng thông thường, không gọi lại AI. Nếu thiếu dữ liệu bắt buộc sau xác nhận, tên được giữ lại để sửa form. Nội dung gửi không được lưu trong lịch sử của ứng dụng.

Dialog **Tạo từ AI** chia ba bước Nội dung → Xem trước → Kết quả. Form nhập không lặp bên cạnh bản xem trước/kết quả; vùng nội dung cao hơn và có bộ đếm tối đa 4.000 ký tự. Nút chính nằm ở footer ngoài vùng cuộn. Ở bước kết quả, có thể mở lại nội dung đã gửi hoặc chọn sửa nội dung để tạo lại; mỗi lần gửi vẫn cần xác nhận riêng.


- **Flag / Config:** chọn **Feature Flag** hoặc **Cấu hình** ngay cạnh ô Jira ticket; mặc định là Feature Flag. Chọn ticket từ danh sách, nhập mã Jira hoặc dùng ticket hiện tại đã điền sẵn. Công cụ đọc tiêu đề, mô tả và nhãn để điền các dữ liệu còn thiếu; loại đã chọn quyết định sinh hai file SQL ON/OFF theo `ff.<scope>.<feature>.enabled` hoặc một file theo `config.<scope>.<description>`. Ví dụ, marker `[PSBO]` là `partner`; trong mô tả có thể dùng `Scope: partner`, `Config key: config.partner.request-timeout` và `Default value: 0` để cung cấp dữ liệu rõ ràng.
- Ô **Jira ticket** khi trống hiển thị tối đa 6 ticket chưa hoàn thành được giao cho bạn, sắp theo lần cập nhật mới nhất; bấm vào ô để mở lại gợi ý. Ô tìm từ danh sách đã tải và tìm Jira khi nhập ít nhất hai ký tự; mã đầy đủ được tìm chính xác, phần chữ tìm trong summary. Khi mất kết nối, gợi ý chỉ lấy từ danh sách ticket đã tải.
- **Cài đặt mặc định** ngay trong tab lưu procedure, môi trường và ánh xạ Dev Team sang scope. Có sẵn `Partner Service → partner` và `Payment → payment`; có thể sửa hoặc thêm ánh xạ. Scope được xét theo thứ tự: Dev Team đã ánh xạ, marker trong tiêu đề ticket, rồi scope nhập thủ công. Nếu không nguồn nào cung cấp scope hợp lệ, đề xuất báo thiếu scope. Giá trị Dev Team được đọc từ ticket Jira khi tạo đề xuất. Ở bước xác nhận môi trường, phải chọn ít nhất một trong `IW` hoặc `PSG` mới tiếp tục được.
- Mỗi proposal hiển thị nguồn scope, môi trường đích và cảnh báo khi key đã xuất hiện trong lịch sử. Có thể ghi chú lý do quyết định; ghi chú lưu cùng lịch sử cục bộ. Tải từng file SQL từ phần kết quả.
- Trong form proposal, nguồn của tên key và giá trị được ghi rõ là nhập tay, key khai báo trong ticket, nội dung ticket hoặc chưa xác định. Modal xác nhận môi trường liệt kê môi trường được thêm/bỏ so với lựa chọn ban đầu trước khi sinh SQL.
- Có thể dán nhiều mã ticket để review lần lượt; mỗi ticket mở xác nhận môi trường riêng. Lịch sử lọc theo key/mã/tiêu đề, proposal trùng key hiển thị SQL cũ và mới cạnh nhau. Kết quả cho phép tải từng file SQL hoặc tải JSON chứa key, môi trường, đường dẫn và nội dung các file.
- Key ưu tiên `Flag key`/`Config key`, rồi `Feature name`/`Config name` trong mô tả. Nếu không có, công cụ chỉ lấy cụm tên tính năng hoặc cài đặt nhận diện được từ tiêu đề; thông tin triển khai, mục đích bổ sung và giá trị không đi vào key. Ví dụ, `[PSBO] Enable Quick Checkout via the new payment API` cho `ff.partner.quick-checkout.enabled`. Nếu không tách được tên rõ ràng, chưa sinh SQL; có thể điền tên ở **Điều chỉnh tùy chọn**.
- Quy tắc tên theo Nex Dev Assistant v0.3.0: ghép chức năng nghiệp vụ và hành vi thành một đoạn kebab-case; không lặp scope và không thêm ID ticket. Ví dụ mẫu KAN-1 là `ff.partner.user-login-history-date-range-filter.enabled`. Config không thêm `.enabled`; tên mới có phiên bản đặt trước hậu tố tài nguyên (ví dụ `format-api-cancel-wager-v4-url`). Key đầy đủ đã khai báo đúng loại được giữ nguyên; nếu scope nhập tay mâu thuẫn thì báo lỗi thay vì sửa key. Khi đã có key đầy đủ, dùng luồng thường, không dùng AI để đặt lại tên. Công cụ không dò key trùng trong repo.
- Nếu ticket thiếu phạm vi hoặc tên key, hoặc Cấu hình chưa nêu giá trị, công cụ không tạo SQL giả định. Người dùng chọn loại bên cạnh Jira ticket và kiểm tra tên key, giá trị trước khi tạo; thông tin `Type` trong ticket không tự thay lựa chọn này. Bổ sung dữ liệu ở **Điều chỉnh tùy chọn**, nơi cũng có thể đổi môi trường và procedure. Mặc định chọn DEV-ENV, QAT-ENV và STG-ENV, có thể chọn thêm IW hoặc PSG.
- **Điều chỉnh tùy chọn:** khi chọn Cấu hình, trường giá trị xuất hiện; trường trống dùng dữ liệu ticket. Value type có chế độ tự động riêng, còn kiểu chọn tay áp dụng cả khi giá trị lấy từ ticket. Giá trị nhập tay ở chế độ tự động dùng kiểu văn bản; chọn Number/Boolean nếu cần. Đổi loại sẽ xóa điều chỉnh giá trị; đổi ticket reset các trường điều chỉnh nhưng giữ loại đang chọn và thoát sửa lịch sử. Có nút đặt lại, chỉ báo đang điều chỉnh và lỗi tại trường; lỗi tự mở phần điều chỉnh và chuyển focus tới trường cần sửa. Không thể bỏ chọn môi trường cuối cùng.
- SQL dùng sáu tham số theo extension cũ. Các môi trường được gộp bằng dấu phẩy; `LAST_UPDATE_BY` lấy mã ticket hoặc `NULL`. Tên procedure mặc định là `up_dba_insert` và có thể đổi cho repo dùng tên khác. Có thể sao chép từng file SQL hoặc lệnh PowerShell tạo file theo cấu trúc repo cũ. Ứng dụng không tự tạo file, chạy PowerShell, kết nối DB hay thực thi procedure.
- Trước khi tạo đề xuất từ form hoặc tên AI, hộp thoại **Xác nhận môi trường** hiển thị danh sách hiện tại và nhắc nếu bỏ IW hoặc PSG. Có thể thêm hoặc bỏ môi trường ngay tại đây; nếu hủy, không tạo SQL và không đổi biểu mẫu. Lựa chọn đã xác nhận áp dụng cho đề xuất hiện tại, không thay cài đặt mặc định.
- **Lịch sử Flag / Config:** lưu tối đa 50 đề xuất gần nhất theo site/tài khoản trong localStorage. Có thể nạp đề xuất vào form để sửa rồi tạo lại, hoặc xóa mục. Cài đặt và lịch sử chỉ lưu trong trình duyệt hiện tại, không đồng bộ Jira.
- **Rà soát bình luận:** dùng trong AI Assistant hoặc ô soạn bình luận tại **Chi tiết ticket**. **Rà tiếng Anh bằng AI** hỗ trợ Review, Grammar only, Rewrite, Translate, Shorten, Change tone, Explain only và Draft reply; chọn context/tone/ngôn ngữ, xem và xác nhận payload đã che hostname trước từng lần gửi. Kết quả có recommended, các phiên bản nếu bật, findings và bản dịch; tinh chỉnh phiên bản đang chọn bằng yêu cầu bổ sung. Apply chỉ thay bản nháp, Undo có thể khôi phục ngay khi chưa chỉnh tiếp. Kiểm tra lại nội dung và thay `[HOST]` khi cần. Công cụ không tự đăng, không thêm thông tin ticket và không thay đổi phạm vi hiển thị bình luận. Xem [hướng dẫn Review Comment](docs/COMMENT_REVIEW_2026-12-20.md).
- **Kiểm tra cục bộ** vẫn khả dụng không cần provider: nhận diện dấu hiệu nhắc đến môi trường, bằng chứng và bước tiếp theo; không xác minh tuyên bố. Có thể xem và áp dụng đề xuất bỏ dòng trống ở đầu/cuối bản nháp mà không đổi nội dung.
- **Phân loại lỗi:** chỉ tải ticket có loại **Bug**. Danh sách cục bộ và truy vấn Jira đều lọc loại Bug, mã nhập tay được kiểm tra lại loại trước khi phân tích. Dùng chung ô gợi ý với Flag/Config để chọn ticket gần đây hoặc tìm theo tiêu đề/mã. Chọn một gợi ý sẽ tự tải chi tiết; nếu nhập mã thủ công, bấm **Tải ticket**. Có thể nhập bằng chứng để phân tích mà không cần tải ticket. Quy tắc xét 11 nguyên nhân theo thứ tự và chọn mục đầu tiên có căn cứ; có thể xác nhận/bác bỏ từng quy tắc. Nhóm tiếp nhận chỉ để tham khảo, không gán người trên Jira. Công cụ không mở hay xác minh tài liệu FS/Figma.
- **Phân loại bằng AI:** mở Phân loại lỗi trong AI Assistant hoặc Gợi ý nguyên nhân ở bước Bug → Code Review, rồi chọn **Phân loại bằng AI**. Có thể tải tối đa 20 bình luận Jira mới nhất theo yêu cầu. Bình luận có giới hạn hiển thị được loại khỏi nội dung tải vào AI. Kiểm tra và chỉnh nội dung trước khi xem trước dữ liệu gửi đến nhà cung cấp.
- Với option 7 và 8, nhập trích đoạn FS vào ô riêng. AI phải trích đúng đoạn này, và bạn cần kiểm tra link mục FS trước khi áp dụng. Ứng dụng không mở tài liệu FS/Figma. Bằng chứng có dấu hiệu phủ định hoặc chưa xác nhận được đánh dấu cần xác minh. Kết quả AI và gợi ý quy tắc cục bộ được ghi nhãn riêng. Xác nhận ticket đích và bằng chứng trước khi điền trường hoặc sao chép kết quả. Mỗi lần gửi cần xác nhận riêng; hãy loại bỏ thông tin nhạy cảm còn lại trong bản xem trước.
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

- **Công việc** hiển thị 50 ticket đang mở được giao cho bạn, bấm **Tải thêm** để xem tiếp. Tìm theo chữ (tiêu đề, mô tả, bình luận), một hoặc nhiều mã ticket, hoặc nhập `jql: assignee = currentUser() ORDER BY updated DESC`.
- **Worklog** có mục tiêu 8 giờ/ngày và 40 giờ/tuần, từ thứ Hai đến Chủ nhật theo giờ trên máy. Chọn ngày cần ghi. Giờ nháp có màu vàng, chưa tính vào mục tiêu.
- **Ghi giờ** nhận `1.5h`, `1,5`, `1h30m`, `90m`, `1:30` hoặc giờ bắt đầu/kết thúc cùng ngày và số phút nghỉ. Khoảng nghỉ được trừ khỏi tổng số phút. Cảnh báo trùng giờ so sánh các khoảng từ lúc bắt đầu đến lúc bắt đầu cộng thời lượng làm việc trong tuần đang tải.
- **Ghi nhanh** nhận mỗi dòng một việc, ví dụ `ABC-12 1h30 sửa lỗi đăng nhập`. Thời lượng cần đơn vị (`1h30`, `45m`, `1,5h`). Lịch bên cạnh cho thấy giờ bắt đầu dự kiến: các việc nối tiếp nhau và tránh giờ đã có. Mã ticket lạ được tra trên Jira trước khi cho lưu. Tối đa 30 dòng mỗi lần; chỉ tạo bản nháp, chưa gửi lên Jira. Đóng hộp thoại vẫn giữ chữ đã gõ cho đến khi tải lại trang.
- **Ghi giờ** cho ngày khác hôm nay bắt đầu ở khoảng trống đầu tiên kể từ giờ làm đã đặt trong Lịch, thay vì luôn là 09:00.
- **Bộ đếm** cho phép tạm dừng, tiếp tục và dừng. Khi dừng, thời gian thực làm được làm tròn tới phút gần nhất, tối thiểu một phút. Bản nháp có thể chỉnh lại. Worklog được tính vào ngày bắt đầu.
- **Gửi lên Jira** cho phép chọn từng nháp của tuần. Mỗi mục được gửi riêng; gửi trực tiếp từ Calendar cũng lưu nháp trước để không mất sau khi tải lại. Nếu Jira chưa xác nhận kết quả, gửi lại cùng nháp chỉ đối chiếu bản ghi cũ, không tạo thêm. Nếu vẫn không xác nhận được, hãy kiểm tra ticket trong Jira trước khi tạo nháp mới. Việc sửa hoặc xóa giờ đã ghi tác động trực tiếp tới Jira. Ứng dụng giữ nguyên Remaining Estimate.
- **Bảng giờ** nhóm theo ticket, chỉ cộng worklog của bạn. CSV gồm cả nháp với cột trạng thái riêng. **Sao chép ngày** tạo nội dung báo cáo từ các bản ghi trong ngày.
- **Kết thúc ngày**: thẻ bên cạnh bộ đếm của Worklog cho ngày hôm nay và các ngày đã qua. Hiện giờ đã ghi lên Jira, giờ nháp (không cộng vào giờ đã ghi) và giờ còn chưa ghi so với capacity của bạn trong kế hoạch Capacity. Liệt kê việc đã xếp cho bạn trong ngày mà phần giờ đã ghi cộng nháp chưa phủ hết; nút **Ghi giờ** mở trình sửa worklog đã điền sẵn mã ticket và số giờ còn thiếu, chỉ lưu khi bạn xác nhận. Nếu giờ đã ghi chưa tải được, ba số hiện `–` và không có gợi ý, thay vì coi là 0h. Không có capacity hoặc kế hoạch cho tài khoản thì không tính được giờ chưa ghi. Gợi ý chỉ dựa trên kế hoạch Capacity, bản nháp và bộ đếm trên máy này; ứng dụng không lưu lịch sử đổi trạng thái hoặc bình luận. Cảnh báo nếu bộ đếm vẫn đang chạy. Không ghi Jira và không thay đổi remaining.
- **Mẫu ghi chú**: trong trình sửa worklog, chọn ghi chú gần đây của cùng project trong tuần đang xem hoặc lưu ghi chú hiện tại thành mẫu có tên. Mẫu được lưu cục bộ theo site/tài khoản và có thể xóa; chúng chỉ điền vào bản nháp, không tự gửi Jira.

Nháp, bộ đếm và dấu lần gửi lưu trong localStorage của hồ sơ trình duyệt theo site và tài khoản. Khi dữ liệu worklog bị hỏng, Dashboard vẫn mở được và hiển thị phần dữ liệu đọc được. Trước lần lưu tiếp theo, dữ liệu gốc được giữ ở khóa có hậu tố `:recovery:<timestamp>`. Dữ liệu có thể gồm tiêu đề ticket và ghi chú; xóa dữ liệu site cũng xóa nháp, bản sao và dấu lần gửi. Các luồng worklog không tự gửi dữ liệu đến dịch vụ AI; tính năng AI chỉ gửi nội dung được người dùng xem trước và xác nhận riêng.

## Công cụ nâng cao trong báo cáo

- **Dự báo sprint** tải issue và ngày sprint từ Jira, rồi so sánh estimate còn lại với worklog team trong 7 ngày gần nhất. Có thể đặt lại bộ lọc khi đang tải; phản hồi cũ không áp dụng lại bộ lọc. Dự báo hoàn tất theo ngày làm việc và đánh dấu nguy cơ trễ khi sprint có ngày kết thúc. Phần worklog team giới hạn 100 issue.
- **Đối chiếu worklog** kiểm tra thủ công worklog của bạn trong khoảng ngày đang chọn. Lần đầu lưu baseline cục bộ; lần sau báo mục được thêm, sửa hoặc xóa. Tính năng chỉ đọc Jira và lưu snapshot metadata tối thiểu trong hồ sơ trình duyệt.
- **Ticket tồn đọng** lọc ticket chưa hoàn thành trong tối đa 12 project, đánh dấu quá hạn, lâu chưa cập nhật, chưa giao hoặc có từ khóa trạng thái/nhãn thể hiện bị chặn. Tải tối đa 50 ticket mỗi lần.
- Trang đang chọn được lưu theo site/tài khoản và phục hồi sau khi tải lại.

## Kế hoạch tuần (Weekly Planning)

Chọn **Của tôi** (mặc định khi kết nối) để lập kế hoạch cho accountId Jira khớp thành viên Capacity, hoặc **Theo nhóm** để xem nhóm cục bộ. Nút **Tuần này / Tuần tới** chuyển nhanh tuần. Bảng **Kế hoạch từng ngày** hiển thị sức chứa theo lịch/ngày nghỉ Capacity, giờ phân bổ, phần chưa phân bổ và vượt tải; có thể mở danh sách allocation từng ngày và bấm ngày để mở Worklog. Thiếu/vượt giờ tính riêng theo từng người, không bù trừ tải giữa các thành viên.

Trong phạm vi cá nhân, **Tải giờ đã ghi của tôi** đọc worklog Jira của tuần qua API hiện có. Giờ đã ghi, nháp cục bộ và kế hoạch hiển thị riêng, không cộng dồn. Trước khi tải hoặc khi lỗi, giờ đã ghi và phần chưa ghi hiện `–`; tải thành công rỗng mới hiện `0h`. Phần chưa ghi đối chiếu với sức chứa Capacity, không thay thế chính sách mục tiêu log của công ty. Tải lại sau khi sửa worklog. Bản dữ liệu ticket cho biết thời điểm/nguồn/JQL đã tải; muốn cập nhật ticket, tải lại trong Capacity. Cache hỏng/thiếu có thông báo riêng và không bị ghi đè.

**Gợi ý lấp lịch cá nhân** cho phép chọn các ticket được giao cho bạn sau khi kiểm tra remaining và khả năng bắt đầu. Gợi ý dùng sức chứa còn lại, giữ các allocation cũ, không đổi assignee, không thêm ngày đã qua, trước ngày bắt đầu hoặc sau due date. Các allocation từ hôm nay/đầu tuần trở đi (kể cả ngoài tuần và của người khác) giảm phần việc còn cần xếp. Ticket cha có con trong catalog được bỏ khỏi gợi ý để tránh tính trùng; còn phụ thuộc ngoài catalog cần tự kiểm tra. Xem trước phần xếp được/chưa xếp được rồi áp dụng cục bộ; ticket được đánh dấu chờ đồng bộ. Không tự tạo worklog, sửa estimate hoặc ghi Jira. Worklog qua ứng dụng giữ nguyên remaining, nên phải xác nhận remaining trước khi dùng gợi ý. Xếp tay trong Weekly cũng kiểm tra ngày bắt đầu/hạn; lịch phục hồi sau hạn có thể đặt trong Capacity Schedule.


Màn **Weekly Planning** dùng kế hoạch Capacity và catalog ticket đang lưu trong trình duyệt để chuẩn bị họp tuần. Chọn tuần và nhóm cục bộ để xem giờ khả dụng, giờ dự kiến đã phân bổ, người quá tải, ticket cần quyết định và số ticket chưa đồng bộ. Khi lọc nhóm, số giờ dùng để tính thiếu phân bổ và phân bổ trễ hạn chỉ lấy từ người trong nhóm; giờ do nhóm khác nhận được ghi riêng bên cạnh ticket. Danh sách cần quyết định gồm ticket thiếu phân bổ so với remaining Jira, chưa có estimate, phân bổ sau hạn, quá hạn hoặc chưa có người được giao. Nút **Xếp việc** cho phép chọn thành viên, ngày và số giờ trong tuần; allocation được kiểm tra sức chứa, lưu cục bộ và đánh dấu chờ đồng bộ. Có nút mở **Theo ticket** và **Lịch phân bổ** để chỉnh kế hoạch chi tiết; tuần và nhóm đã chọn được dùng chung với Capacity. Ghi chú mục tiêu, quyết định và vướng mắc lưu cục bộ theo site/tài khoản/tuần, không gửi lên Jira. Màn hình chỉ hiển thị 100 mục cần quyết định đầu tiên và cảnh báo nếu catalog Jira đã bị giới hạn; dữ liệu dự kiến không phải worklog thực tế.

Quy tắc mốc thời gian: trong tuần hiện tại, giờ đã phân bổ, thiếu giờ và trạng thái quá hạn chỉ tính từ hôm nay; tuần tương lai tính từ thứ Hai, tuần đã qua hiển thị như lúc đó. Vì vậy phân bổ ở ngày đã qua không che phần remaining còn thiếu, và bản xem trước gợi ý dùng cùng quy tắc. Ô **Giờ trống** cộng khoảng trống của từng người theo ngày nên không bị người quá tải bù trừ. **Xếp việc** chỉ cho chọn ngày từ hôm nay, trong khoảng bắt đầu/hạn của ticket và là ngày làm việc của người đó. Khi tài khoản chưa khớp thành viên roster, số mục cần quyết định hiện `–` thay vì `0`.

**Chuẩn bị tuần (chế độ Của tôi):** danh sách các ticket đang mở được giao cho bạn (không tính ticket cha và ticket đã Done), xếp bằng luật cố định, không cần nhà cung cấp AI: quá hạn, đến hạn trong tuần, còn giờ chưa lên kế hoạch, rồi chưa có estimate; đồng hạng theo hạn rồi mã ticket. Mỗi ticket ghi rõ lý do và số giờ còn thiếu. Remaining của Jira được dùng nguyên trạng, giờ đã ghi không bị trừ; phân bổ tính từ mốc lập kế hoạch như phần thiếu giờ và gợi ý lịch. Khi thiếu kế hoạch, catalog, catalog hỏng hoặc tài khoản chưa khớp roster, danh sách hiện thông báo riêng thay vì rỗng; thời điểm, nguồn catalog và cảnh báo giới hạn hiện ngay trên danh sách. Tick ticket trong danh sách rồi bấm **Xem trước** để xem lịch đề xuất; chỉ khi bấm áp dụng thì kế hoạch cục bộ mới được lưu. Hàng đợi chủ động không dùng AI: sau khi đánh giá trên catalog thật (4–5 trên top 5 ticket hữu ích), phần AI giải thích đã được quyết định không thực hiện.

## Kiểm tra mã nguồn

```bash
npm run lint:install                       # một lần, cài ESLint vào tools/lint
npm run lint
./node_modules/.bin/tsc --noEmit
node --test tests/*.test.ts tests/*.test.mjs
```

Kiểm tra giao diện dùng API giả lập, không chạm Jira thật. Cài Chromium một lần bằng `npx playwright-core install chromium`, chạy `./node_modules/.bin/vite --host 127.0.0.1 --port 4318`, rồi `node tests/ticket-ui.mjs`, `node tests/capacity-ui.mjs` và `node tests/calendar-ui.mjs`.

## Kích thước bundle

Build tách React runtime và dữ liệu locale VI/EN thành chunk riêng. Các màn hình tải lười tiếp tục tải khi được mở. Mỗi chunk JavaScript có giới hạn 450 kB sau minify. Nếu vượt giới hạn, build dừng và nêu tên file cần tách hoặc giảm kích thước. Kiểm tra chạy trong cả mode web và extension thông qua cấu hình Vite. Test hồi quy chạy bằng `node --test tests/chunkBudget.test.mjs`.

### AI Assistant: các luồng chi tiết — 2026-12-21

Đã tích hợp form riêng cho tóm tắt/diễn biến, test case từ yêu cầu, mô tả thành JQL và bàn giao/release note. Tóm tắt chủ động tải ticket + 20 bình luận gần nhất, chọn/sửa nguồn bằng checkbox và giữ kết quả riêng. Test case có parser, sửa từng trường, đối chiếu mã AC và sao chép bảng Markdown/CSV. JQL làm rõ phạm vi/ngày/sort và chặn query còn mơ hồ. Bàn giao/release note có người đọc, nhiều nguồn nhập tay, ngữ cảnh và kết quả phân biệt thông tin theo nguồn/đề xuất/chưa rõ.

Mỗi lần gửi cần duyệt payload đã che hostname và xác nhận provider/model; web và extension dùng chung generator/parser. Không tự cắt đầu vào, chạy JQL, ghi Jira hoặc xuất bản. Chi tiết contract, file thay đổi và giới hạn: [AI Workspaces](docs/AI_WORKSPACES.md).

Kiểm tra: `./node_modules/.bin/tsc --noEmit` đạt; `node --test tests/aiTextWorkspace.test.ts tests/aiSummary.test.ts tests/requirementsTestCases.test.ts tests/handoverDraft.test.ts tests/aiHandover.test.ts tests/aiJqlDraft.test.ts tests/aiProviders.test.ts` đạt 7 file. Diff check trong source/docs và file mới đạt. Chưa kiểm tra trực quan do thiếu Playwright/Chromium; chưa gọi provider/Jira thật, build hoặc reload extension. Giữ nguyên thay đổi chưa commit và whitespace có sẵn ngoài phạm vi.
