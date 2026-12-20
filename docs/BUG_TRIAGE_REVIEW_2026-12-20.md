# Rà soát Bug Triage

Phạm vi gồm bộ quy tắc, màn độc lập, gợi ý trong workflow và kiểm tra FS trong Ticket Detail. Đây là review source và tái hiện logic. Ứng dụng chưa được sửa trong task này.

## Các vấn đề cần xử lý

### P1 — Phủ định vẫn tạo gợi ý chắc chắn

Trong src/bugTriage.ts, tentative chỉ bao phủ một số cụm từ phủ định cụ thể. Signal vẫn khớp các câu “The crash was not caused by a race condition.” và “No missing environment config was found.”, trả suggested cho technical/environment. Kết quả này có thể được Apply vào Bug Root Cause.

Node đã tái hiện trực tiếp cả hai câu. Cần xét phủ định theo mệnh đề liên quan, giữ bằng chứng phủ định là không xác nhận và kiểm tra thêm tiếng Việt. Tránh chặn mọi câu chứa “not” vì “not implemented” là bằng chứng có ý nghĩa cho Missed requirement.

### P1 — Yêu cầu FS phụ thuộc vào việc Root Cause có trong transition fields

bugRootCauseField chỉ tìm Bug Root Cause trong move.fields. Khi trường này có trên editmeta và đã được sửa inline nhưng transition Code Review không đưa nó vào form, rootCauseField/chosenCause không có giá trị, needsFsComment thành false. Transition không có trường còn chạy ngay khi chọn tại TicketDetails.tsx. Phía shared/tickets.ts cũng chưa có kiểm tra quy tắc FS này.

Đã kiểm tra helper với transition Code Review có fields rỗng và đọc đường đi của handler. Chưa chuyển trạng thái trên Jira thật. Cần lấy effective cause từ cả dữ liệu hiện tại và giá trị transition, rồi kiểm tra trước mọi đường gửi move.

### P2 — Xác nhận thủ công tồn tại sau khi dữ liệu ticket thay đổi

BugTriagePanel lưu answers trong state và chỉ reset khi extra đổi. Panel trong Ticket Detail không có key theo phiên bản bằng chứng, nên thay summary/description hoặc tải dữ liệu mới cùng ticket vẫn giữ câu trả lời cũ. analyzeBug ưu tiên answers[key] === yes trước khi đối chiếu bằng chứng.

Node xác nhận mô tả mới “Confirmed API contract mismatch.” vẫn trả technical khi còn câu trả lời technical=yes. Cần vô hiệu hóa xác nhận cũ khi bộ dữ liệu phân tích thay đổi, đồng thời thông báo yêu cầu rà lại.

### P3 — Màu metadata của kết quả dùng token chưa có

assistant-review.css dùng var(--muted) cho .bug-triage-result small, trong khi theme cung cấp --text-muted. Màu phụ thuộc vào kế thừa và không nhất quán giữa theme. Nên tái sử dụng token hiện có.

## Hành vi đã kiểm tra trong source

Bộ quy tắc xét 11 nguyên nhân theo thứ tự. Màn độc lập có gợi ý ticket, bỏ phản hồi tải cũ khi đổi input và phân tích bằng chứng nhập tay. Apply chỉ điền lựa chọn Jira khớp duy nhất. Comment FS được thêm vào bản nháp hiện tại và link được so khớp chính xác, có hỗ trợ ADF.

## Kiểm tra thực sự đã chạy

- node --test tests/bugTriage.test.ts đạt 5 test hiện có.
- Node assert tái hiện phủ định, thiếu Root Cause trong transition và xác nhận cũ.
- git diff --check đạt.
- Chưa sửa source, chưa kiểm tra UI/browser, quyền hoặc thao tác Jira thật, chưa build.

## Giới hạn loại ticket

Đã thêm yêu cầu Bug-only cho Bug Triage. Gợi ý gần đây và truy vấn theo tiêu đề/mã thêm điều kiện issuetype = Bug. Gợi ý từ dữ liệu cục bộ cũng lọc trước khi lấy sáu mục. Sau khi đọc detail theo mã nhập tay, kiểm tra kind trước khi đưa ticket vào panel. Flag/Config dùng bộ chọn chung với tùy chọn bugsOnly mặc định tắt. Bằng chứng nhập tay vẫn dùng được khi chưa tải ticket.

TypeScript, test ticketSuggestions/bugTriage, khóa locale và diff check đạt. Chưa kiểm tra Jira thật. Các phát hiện review khác ở trên vẫn chờ sửa.
