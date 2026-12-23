# Đánh giá sản phẩm và lộ trình — 2026-12-23

Phạm vi: đọc mã nguồn, tài liệu, lịch sử và test; tái hiện lỗi bằng test hoặc Chromium với API giả lập. Chưa dùng Jira thật, AI provider thật hoặc extension đóng gói. Thay đổi nằm trên nhánh `improve/product-audit-2026-12-23`, chưa commit.

## Hiện trạng

**Điểm mạnh**

- Web và extension dùng chung nghiệp vụ trong `shared/`. Gửi worklog có mã nháp để đối chiếu, không gửi trùng khi mất phản hồi.
- AI luôn cho xem trước, che hostname, cần xác nhận và không ghi Jira. Kết quả phải dẫn nguồn có thật.
- Có 249 test nghiệp vụ trước đợt này, giới hạn kích thước chunk và bản dịch VI/EN đầy đủ.

**Điểm yếu tìm thấy**

- Lỗi khi hiển thị không có nơi chặn, nên một màn hỏng làm trắng cả ứng dụng.
- Extension chỉ cho phép các đường dẫn Jira khai báo sẵn. Nghiệp vụ dùng chung có thể chạy trên web nhưng bị chặn trong extension mà không test nào phát hiện.
- Một số quy tắc có hai bản: tên Git và cách đọc nội dung Jira.
- Kiểm tra giao diện tự động duy nhất (`tests/capacity-ui.mjs`) đã hỏng vì nhãn cũ.

## Danh mục tính năng

| Nhóm | Tính năng | Đánh giá |
| --- | --- | --- |
| Ghi giờ | Worklog, Bảng giờ, Lịch, bấm giờ, nháp, mẫu ghi chú | Đầy đủ. Giữ nguyên |
| Công việc | Tìm/JQL, bộ lọc, Board chỉ xem, chi tiết ticket, bình luận | Đầy đủ; phần chi tiết ticket có nhiều lỗi nhất, đã sửa trong đợt này |
| Kế hoạch | Capacity (4 view), Kế hoạch tuần, Rà soát ngày | Đầy đủ. Kế hoạch tuần giữ không dùng AI theo quyết định đã có |
| Báo cáo | Giờ làm, rà soát, tiến độ Jira | Nhiều phần nhất, nên theo dõi mức dùng trước khi thêm |
| AI | Đang hiện: Flag/Config, đọc log, tóm tắt, phân tích yêu cầu, kế hoạch, test case, phản hồi, triage, review bình luận. Đang ẩn khỏi menu: JQL, bàn giao, release notes | Mã nguồn đã phủ gần hết nhu cầu trong yêu cầu; không thêm tác vụ mới |
| Lập trình | Tên nhánh, commit, panel Git trên Jira, cấu hình SQL | Thiếu cầu nối sang công cụ lập trình, đã bổ sung |

## Backlog ưu tiên

| Mức | Loại | Nội dung | Trạng thái |
| --- | --- | --- | --- |
| P0 | Lỗi xác nhận | Màn không tải được làm trắng ứng dụng, tải lại vẫn trắng | Đã sửa |
| P0 | Lỗi xác nhận | Extension không tìm được người để giao ticket | Đã sửa |
| P1 | Lỗi xác nhận | Bình luận đang soạn mất khi đóng ticket hoặc bấm Ghi giờ | Đã sửa |
| P1 | Lỗi xác nhận | Jira đã lưu nhưng ứng dụng báo lỗi, dễ gửi trùng | Đã sửa |
| P1 | Lỗi xác nhận | Checklist, trạng thái, tiêu đề mục mở rộng, ảnh biến mất khỏi mô tả; AI nhận chữ dính liền | Đã sửa |
| P1 | Lỗi xác nhận | Hai gợi ý tên nhánh khác nhau trong cùng ticket | Đã sửa |
| P1 | Lỗi xác nhận | Dữ liệu CSV hỏng làm ứng dụng không mở được | Đã sửa |
| P2 | Lỗi xác nhận | Bôi đen mô tả để sao chép lại mở ô sửa | Đã sửa |
| P2 | UX | Báo "Failed to fetch"; phiên hết hạn chỉ có nút Thử lại vô ích | Đã sửa |
| P2 | Tính năng | Sao chép prompt lập trình từ ticket | Đã làm |
| P2 | Nợ kỹ thuật | Harness Capacity hỏng | Đã sửa |
| P2 | Vấn đề tiềm ẩn | Tự đồng bộ 3/5 giây tải lại toàn bộ tuần; chưa xử lý `Retry-After` khi Jira giới hạn tần suất | Để lại, cần số liệu từ Jira thật |
| P2 | Refactor | `src/main.tsx` khoảng 940 dòng, giữ cả điều hướng, đồng bộ và gửi worklog | Để lại, nên tách phần đồng bộ/gửi khi có task đụng tới |
| P3 | Dọn dẹp | `jira-ai-bug-triage.patch` và tệp `:Zone.Identifier` ở thư mục gốc; `src/components.tsx` không còn nơi dùng | Đã xóa |
| P3 | Tài liệu | `PROJECT_STATUS.md` hơn 650 dòng, khó dùng làm trang trạng thái | Đề xuất chuyển mục cũ sang tệp lưu trữ |

## Thay đổi đã thực hiện

Mọi mục đều được tái hiện là lỗi trên mã cũ trước khi sửa.

### 1. Lỗi một màn không còn làm trắng ứng dụng

- **Trước:** không tải được một màn (ví dụ tab còn mở khi ứng dụng vừa build lại) làm trang trắng. Vì trang cuối được nhớ, tải lại vẫn trắng.
- **Giải pháp:** `ErrorBoundary` bọc nội dung chính, Trợ lý AI, hộp thoại ticket và toàn ứng dụng. Thông báo có nút tải lại trang và chi tiết kỹ thuật; các mục khác vẫn dùng được.
- **File:** `src/ErrorBoundary.tsx`, `src/main.tsx`, `src/style.css`.

### 2. Tìm người giao việc trong extension

- **Trước:** `/user/assignable/search` không nằm trong danh sách được phép, nên extension luôn báo Jira từ chối.
- **Giải pháp:** cho phép đúng mẫu GET này với mã ticket hợp lệ, không nới phạm vi khác. Đã đối chiếu thủ công các đường dẫn khác trong `shared/`, không thấy đường dẫn nào khác bị thiếu.
- **File:** `src/browserJira.ts`, `tests/extensionJiraRequests.test.mjs` (gọi qua client extension thật, giả lập mạng).

### 3. Giữ bình luận chưa gửi

- **Trước:** đóng ticket, bấm Ghi giờ hoặc Bấm giờ làm mất nội dung.
- **Giải pháp:** giữ theo site, tài khoản và ticket trong bộ nhớ đến khi đóng hoặc tải lại trang. Không ghi localStorage vì bình luận có thể là nội dung hạn chế người xem.
- **File:** `src/commentDrafts.ts`, `src/useTicketSession.ts`.

### 4. Tách "đã lưu" khỏi "tải lại lỗi"

- **Trước:** Jira đã nhận thay đổi, nhưng lỗi khi đọc lại ticket bị báo như lưu thất bại.
- **Giải pháp:** hiện cảnh báo rõ là đã lưu, thông tin có thể cũ, không cần gửi lại, kèm nút tải lại.
- **File:** `src/useTicketSession.ts`, `src/TicketDetails.tsx`.

### 5. Đọc đủ nội dung Jira

- **Trước:** giao diện bỏ checklist, emoji, trạng thái, ngày, ảnh và tiêu đề mục mở rộng. Hàm đọc chữ cho AI dính các đoạn trong bảng, khung và trích dẫn; phần triage dùng một bản khác.
- **Giải pháp:** hiển thị các phần này; ảnh được báo là xem trong Jira. `text()` là hàm đọc chung duy nhất và triage gọi lại hàm này. Địa chỉ ẩn sau chữ liên kết không được thêm vào, để không đưa thêm URL nội bộ vào payload AI.
- **File:** `shared/jira.ts`, `src/bugTriage.ts`, `src/ticketFields.tsx`, `tests/jiraText.test.ts`.

### 6. Một quy tắc tên Git

- **Trước:** nút sao chép cho `fix/...`, mục Git cho `bugfix/...` và nội dung commit cũng khác.
- **Giải pháp:** cả hai dùng `src/gitNaming.ts` với `bugfix/`. Loại Defect, Lỗi và tên có chứa từ Bug cũng được nhận. Panel Git trên trang Jira nhận quy tắc này sau khi build lại extension.
- **File:** `src/gitNaming.ts`, `src/ticketSnippets.ts`, `src/TicketCopyActions.tsx` và test.

### 7. Prompt lập trình (mới)

- **Vấn đề:** người dùng Claude Code/Codex phải tự chép lại ticket và nhắc lại quy tắc làm việc cho từng ticket.
- **Vì sao không dùng tính năng có sẵn:** "Kế hoạch thực hiện" gọi AI và cho ra bản kế hoạch để đọc, không phải đề bài cho công cụ đang có mã nguồn.
- **Giải pháp:** một nút sao chép tạo văn bản từ tiêu đề, mô tả, link và tên nhánh. Không gọi AI. Nội dung ticket được đánh dấu là dữ liệu, không phải chỉ dẫn. Bình luận không được đưa vào, prompt chỉ ghi số lượng.
- **Chi phí bảo trì:** một hàm thuần khoảng 45 dòng.
- **File:** `src/codingPrompt.ts`, `src/TicketCopyActions.tsx`, `tests/codingPrompt.test.ts`.

### 8. Sửa nhỏ

- CSV đã lưu bị hỏng được coi là danh sách rỗng; dữ liệu gốc không bị ghi đè (`src/offline.ts`).
- Bôi đen mô tả không còn mở ô sửa (`src/TicketInlineField.tsx`).
- Khi ứng dụng trên máy ngừng chạy hoặc phiên hết hạn, thông báo nói rõ và có nút phù hợp (`src/model.ts`, `src/main.tsx`).
- Xóa `src/TicketFieldsSection.tsx`, không còn nơi nào dùng.
- Hai khóa trùng (`assignee`, `status`) trong bản dịch `ticket.json` được gộp, giữ giá trị đang có hiệu lực.

## Kiến trúc và quyết định refactor

- **Giữ** ranh giới `shared/` – `server/` – `src/browserJira.ts`. Danh sách đường dẫn cho phép của extension là lớp bảo vệ tốt, nên thêm test khi thêm đường dẫn thay vì nới danh sách.
- **Đã gộp** hai nơi trùng quy tắc: tên Git và đọc nội dung Jira.
- **Không tách** `main.tsx` trong đợt này: thay đổi lớn, không sửa lỗi người dùng nào.

## Khuyến nghị UI/UX

- Báo cáo có rất nhiều bảng. Trước khi thêm, nên hỏi người dùng phần nào thật sự dùng.
- Trợ lý AI trước đây có bảy nút ngang hàng; nay chia thành Kỹ thuật, Ticket và Trao đổi. Flag / Config vẫn mở mặc định.
- Tiến độ checklist trong mô tả chỉ xem. Sửa vẫn làm trong Jira để không mất định dạng.

## Tính năng đã cân nhắc và loại

| Đề xuất | Lý do loại |
| --- | --- |
| Thêm tác vụ AI (standup, retrospective...) | Trùng Rà soát ngày, Phản hồi và Bàn giao (đang ẩn) |
| Thư viện prompt do người dùng tự tạo | Thêm nơi lưu trữ và quản lý, chưa có nhu cầu chứng minh |
| Kho kiến thức cá nhân | Trùng ghi chú tuần và Confluence |
| Sửa mô tả có định dạng | Đã có quyết định chỉ xem |
| Thông báo nền từ Jira | Cần thêm quyền extension và đọc Jira liên tục |

## Kiểm tra

Kết quả lần chạy cuối nằm trong mục cùng ngày của `PROJECT_STATUS.md`. Harness mới `tests/ticket-ui.mjs` chạy 16 kịch bản với API giả lập:

```bash
./node_modules/.bin/vite --host 127.0.0.1 --port 4318
node tests/ticket-ui.mjs
node tests/ticket-ui.mjs "refresh fails"   # chạy một kịch bản theo tên
```

## Rủi ro còn lại

- Chưa thử với Jira thật, extension đã cài và AI provider thật. Quyền tìm người giao việc phụ thuộc quyền dự án của tài khoản.
- Tên nhánh gợi ý từ nút sao chép đổi từ `fix/` sang `bugfix/`. Nhánh đã tạo không bị ảnh hưởng.
- Chưa kiểm tra bằng trình đọc màn hình.

## Rà bổ sung: Báo cáo, Capacity và zoom

- **Báo cáo giữ số liệu kỳ cũ:** khi đổi khoảng ngày mà đang tải hoặc tải lỗi, màn hình, CSV và tệp timesheet gửi duyệt mang ngày mới nhưng chứa worklog kỳ cũ. Nay dữ liệu chỉ được dùng khi khớp kỳ đang chọn; tải lỗi không hiện `0h` và có nút thử lại (`src/Report.tsx`).
- **Nhắc ghi giờ sai:** không nhắc khi chưa biết số giờ. Nhắc ghi giờ và nhóm "chưa đạt mục tiêu" tính cả ngày, không theo bộ lọc ticket hoặc sprint.
- **Đối chiếu worklog:** kết quả về muộn của kỳ cũ không thay kỳ đang xem (`src/ReportAdvanced.tsx`).
- **Capacity:** đã đọc phần tính toán, lưu trữ, đồng bộ và các hộp thoại ghi dữ liệu. Tìm chỗ trống và Gợi ý xếp lịch mặc định bắt đầu từ hôm nay nếu đang xem tuần hiện tại (`planningRange` trong `src/capacitySelectors.ts`).
- **Thanh bên:** khi cửa sổ thấp hoặc zoom cao, dòng trạng thái che mục Cài đặt; nay thanh bên cuộn (`src/dashboard.css`).
- **Zoom 75, 100, 125, 150%:** đã mở mọi màn hình ở 1366px và 430px với API giả lập, không có tràn ngang hay lỗi JavaScript.

## Quyết định đã thực hiện

1. **ESLint:** `typescript-eslint` cần API của TypeScript 6, còn dự án dùng TypeScript 7 (không còn API này). ESLint được đặt trong `tools/lint` với lockfile riêng, nên trình kiểm tra kiểu của dự án không đổi. Khi `typescript-eslint` hỗ trợ TypeScript 7 thì gộp lại. Đã tắt các quy tắc không hợp với dự án, ví dụ nhóm dành cho React Compiler; 13 chỗ cố ý khác quy tắc hook đều có ghi lý do tại dòng.
2. **`playwright-core`:** là dev dependency; Chromium vẫn cài riêng.
3. **Menu Trợ lý AI:** đã nhóm; Tóm tắt và Test case được bật lại. Khi kiểm tra luồng này đã sửa lỗi một bình luận chỉ có ảnh làm khóa nút gửi của các công cụ đọc ticket.
4. **Dọn tệp:** đã xóa `src/components.tsx`, `jira-ai-bug-triage.patch` và tệp `:Zone.Identifier`.

## Còn cần bạn quyết định

- Ba công cụ AI đang ẩn (Soạn JQL, Bàn giao, Release notes): bật lại hay xóa. Chúng vẫn được tải cùng màn Trợ lý AI và vẫn cần bảo trì.
- Tách phần cũ của `PROJECT_STATUS.md` sang tệp lưu trữ.
