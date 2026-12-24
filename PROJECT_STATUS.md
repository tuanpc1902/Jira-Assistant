# Trạng thái dự án

Cập nhật lần cuối: 2026-12-24

### Capacity: ảnh Gravatar, panel Chưa lên lịch, gợi ý nhóm/người, phiên bản build — 2026-12-24

- **Ảnh avatar:** CSP của extension (`extension/manifest.json`) và web (`server/index.ts`) cho phép `https://secure.gravatar.com`; trước đó ảnh avatar Jira lấy từ Gravatar bị chặn.
- **Chưa lên lịch:** ở vùng nội dung từ 1480px, thu gọn panel cạnh Schedule chỉ còn dải dọc 46px bên phải; trạng thái giữ khi đổi view trong phiên.
- **Nhóm thành viên / Tìm người:** nhóm là roster cục bộ, không phải Dev Team. Tải theo Team trên Jira nay gán tên Team cho người được giao chưa có nhóm (nhóm đặt tay được giữ), nên bộ lọc nhóm có Team. Chưa có nhóm thì ô ghi cách tạo. Ô Tìm người gợi ý tên trong roster.
- **Phiên bản:** cuối sidebar ghi `v<version> · <ngày giờ build>` (Vite `define` trong `vite.config.mjs`, `src/buildInfo.ts`). Dev server ghi giờ khởi động. Version vẫn lấy từ `package.json`, chưa tự tăng.
- **Kiểm tra:** `tsc --noEmit`, `npm run lint` đạt; `node --test tests/*.test.ts tests/*.test.mjs` 341/341; `node tests/capacity-ui.mjs` đạt, thêm kiểm tra nhóm theo Team và gợi ý tên. Đã xem ảnh Chromium 1920px: panel mở/thu gọn và ghi chú build ở sidebar (API giả lập).
- **Chưa kiểm tra:** ảnh Gravatar thật trong extension đã cài, Jira thật, build, trình đọc màn hình.

### Capacity Schedule: chế độ Theo Jira — 2026-12-24

- **Mới:** công tắc **Kế hoạch / Theo Jira** trong Schedule, theo cách theo dõi của công cụ TMS người dùng đang dùng. Ticket Open/Dev To Do/In Progress kéo dài từ Start date theo Man days; từ Code Review trở đi nằm ở Dev Due Date. Tải ngày/tuần tính từ các thanh này. Quy tắc và giới hạn ở [docs/CAPACITY_PLANNER.md](docs/CAPACITY_PLANNER.md).
- **Dữ liệu:** tải catalog đọc thêm trường `Man days` và `Dev Due Date` theo tên (`shared/capacityJira.ts`), lưu thành trường tùy chọn `manDays`, `devDue`. Không đổi khóa localStorage, property Jira, quyền hay luồng đồng bộ; chế độ này không tạo allocation.
- **File:** `src/capacityTimeline.ts` (tính vị trí, tải, làn), `src/CapacityJiraTimeline.tsx`, `src/CapacityScheduleView.tsx`, `src/CapacityPlanner.tsx`, `shared/capacity.ts`, `src/capacityPersistence.ts`, `src/capacity.css`, locale `capacity` VI/EN, `tests/capacityTimeline.test.ts`.
- **Kiểm tra:** `tsc --noEmit` và `npm run lint` đạt; `node --test` cho capacityTimeline, capacity, capacityPersistence, capacitySelectors, locales, fileNames 30/30; `node tests/capacity-ui.mjs` đạt. Đã xem ảnh Chromium (API giả lập theo dữ liệu trong ảnh TMS: tải 16/16/17.6/8/0h, 57.6/40h) ở 1440px EN sáng, 1440px VI tối, 820px VI kể cả cuộn ngang.
- **Chưa kiểm tra:** Jira thật (tên trường Man days/Dev Due Date trên site thật, kiểu datetime), extension đã cài, build, trình đọc màn hình.

### Lịch: rà lại bộ lọc và bố cục — 2026-12-24

- **Bộ lọc:** ô tìm (gợi ý ticket đã ghi giờ trong tuần) và trạng thái luôn hiện, không cần mở bảng. Lịch giờ/Danh sách là một cặp nút. Mục tiêu ngày nhập theo giờ, vẫn lưu theo phút.
- **Bố cục:** vùng giờ ở 1440px cao 655px thay vì 572px, ở 390px là 440px thay vì 200px; đủ 7 ngày ở 1024px. Tiêu đề ngày ghi dạng `5h 30m / 8h`; Còn thiếu chỉ hiện tới hôm nay. Danh sách gọn theo hàng, ngày ghi theo ngôn ngữ. Bỏ nút Thêm worklog vì trùng Ghi giờ và luôn mở lúc bắt đầu giờ làm.
- **Lỗi đã sửa:** việc 15 phút ép việc ngay sau còn nửa cột; nhãn `Xem nháp ( (3)`.
- **Không đổi:** khóa và schema localStorage, cách tải và ghi worklog.
- **Kiểm tra:** `tsc --noEmit` và `npm run lint` đạt; `node --test tests/*.test.ts tests/*.test.mjs` 336/336; harness mới `node tests/calendar-ui.mjs` đạt, `node tests/ticket-ui.mjs` 21/21 (API giả lập). Đã xem ảnh Chromium VI/EN, sáng/tối, 1440, 1024 và 390px; kéo chọn giờ đúng ở zoom 75, 125 và 150%.
- **Chưa kiểm tra:** Jira thật, extension đã cài, build, trình đọc màn hình.

### Capacity: rà lại tính năng và sắp lại bố cục — 2026-12-23

- **Bố cục:** thẻ phạm vi gọn, hai bảng mở khi cần (Bộ lọc ticket, Nguồn Jira), KPI một hàng. Ở 1440px, nội dung view bắt đầu tại 334px thay vì 847px; ở 390px là khoảng 810px thay vì 1.736px. Bốn view, Chưa lên lịch và các hộp thoại được làm lại theo cùng một khung. Mô tả ở [docs/CAPACITY_PLANNER.md](docs/CAPACITY_PLANNER.md).
- **Bộ lọc:** Nguồn Jira còn 4 ô chọn có gợi ý (Dự án, Team, Trạng thái, Người được giao), thay cho ô JQL và 5 ô Team; JQL nằm ở mục nâng cao. Bộ lọc ticket chỉ hiện ô dùng được và có tiêu đề ticket cha. Bỏ ba nút phạm vi mẫu và ô nhập Team thủ công. Danh sách chọn dùng chung không còn đẩy trang lệch ngang trên màn hình hẹp (áp dụng cả trang Công việc).
- **Lỗi đã sửa:** catalog đã tải/nhập bị thay khi mở lại trang; JQL riêng bị báo chưa tải; thiếu chỗ đặt Dev Delivered; biểu tượng tìm che mã ticket; thêm phân bổ mặc định vào ngày đã qua; bảng đối chiếu không đóng được; Schedule che thứ Hai khi mở; thông báo nổi che nút dùng bản Jira; focus bàn phím dừng sau cột cố định; hộp xác nhận không nêu mục bị xóa; hết chỗ lưu làm catalog cũ mang JQL mới; chọn preset sau khi mở lại trang làm mất Dev Team.
- **Không đổi:** khóa localStorage, route, quyền và luồng đồng bộ Jira. Catalog có thêm trường tùy chọn `parentTitle`; dữ liệu cũ vẫn đọc được.
- **Kiểm tra:** `./node_modules/.bin/tsc --noEmit` đạt; ESLint đạt cho `src`, `shared` và test của Capacity; `node --test tests/*.test.ts tests/*.test.mjs` 336/336; `node tests/ticket-ui.mjs` 21/21; `node tests/capacity-ui.mjs` đạt (API giả lập, đã mở rộng). Đã xem ảnh Chromium từ 390 đến 1920px, VI/EN, sáng/tối, zoom 75/125/150%, mật độ gọn, sidebar biểu tượng.
- **Chưa kiểm tra:** Jira thật, extension đã cài, build và kích thước chunk, trình đọc màn hình. Ở 390px, trong Schedule còn vài điểm focus bị che khi hai vùng cuộn lồng nhau.

### Ghi nhanh, Chờ phản hồi, Hỏi đáp về ticket và bảng lệnh — 2026-12-23

Bốn tính năng do người dùng chọn. Làm trên nhánh `feat/daily-workflow-tools`, chưa commit. Cách dùng ở `README.md`, quy tắc AI ở `docs/AI_WORKSPACES.md`.

- **Ghi nhanh** (`src/quickLog.ts`, `src/QuickLogDialog.tsx`): mỗi dòng một việc, xem trước lịch trong ngày rồi lưu thành nháp.
- **Chờ phản hồi** (`src/replyInboxData.ts`, `src/useReplyInbox.ts`, `src/ReplyInbox.tsx`): màn hình số 10. Chỉ đọc Jira khi bấm tải. Khóa mới `ja-reply-inbox-v1:<site>:<id>` giữ các mục đã xử lý, tối đa 300.
- **Hỏi đáp về ticket** (`ticket-question` trong `shared/aiTicketWork.ts`, `src/TicketAnswer.tsx`): mọi ý trả lời phải dẫn nguồn. Mở được từ hộp thoại ticket. Các công cụ ticket khác cũng tải được bình luận cũ hơn.
- **Bảng lệnh Ctrl+K** (`src/paletteCommands.ts`, `src/workCommands.ts`, `src/CommandPalette.tsx`): không gọi Jira khi gõ.
- **Đổi hành vi có sẵn:** Ghi giờ cho ngày khác hôm nay bắt đầu ở khoảng trống đầu tiên từ giờ làm trong Lịch, thay vì 09:00.
- **Lỗi có sẵn đã sửa:** bản web báo lỗi sau khi Jira đã lưu lịch dùng chung của Capacity (`server/client.ts`).
- **Không đổi:** route, quyền extension, dependency, schema localStorage cũ.
- **Kiểm tra:** `tsc --noEmit` và `npm run lint` đạt; `node --test tests/*.test.ts tests/*.test.mjs` 328/328; `node tests/ticket-ui.mjs` 21/21 (API giả lập); `vite build` hai mode ra thư mục tạm đạt, chunk lớn nhất 218 kB, entry từ 159 lên 181 kB. Đã xem ảnh Chromium VI/EN, sáng/tối, 1366 và 390px; tương phản chữ đo được từ 4,56:1. `tests/locales.test.ts` mới kiểm tra khóa và placeholder VI/EN khớp nhau.
- **Chưa kiểm tra:** Jira thật, AI provider thật, extension đã cài, máy Mac, trình đọc màn hình.
- **Giới hạn:** Chờ phản hồi chỉ xét 20 bình luận mới nhất của tối đa 40 ticket; câu hỏi không có dấu `?` và không nhắc tên ai thì không nhận ra.

### Đánh giá sản phẩm và sửa lỗi ticket, extension, app shell — 2026-12-23

Chi tiết, backlog và phần cần quyết định: [docs/PRODUCT_AUDIT_2026-12-23.md](docs/PRODUCT_AUDIT_2026-12-23.md). Làm trên nhánh `improve/product-audit-2026-12-23`, chưa commit.

- **Đã sửa:** màn không tải được làm trắng ứng dụng; extension chặn tìm người giao việc; mất bình luận đang soạn; báo lỗi dù Jira đã lưu; nội dung Jira bị thiếu khi hiển thị và khi đưa cho AI; hai quy tắc tên Git khác nhau (nay chỉ dùng `bugfix/`); CSV hỏng chặn mở ứng dụng; bôi đen mô tả mở ô sửa; thông báo mất kết nối và hết phiên.
- **Mới:** nút sao chép **Prompt lập trình** trong ticket, không gọi AI.
- **Kiểm tra:** `./node_modules/.bin/tsc --noEmit` đạt; `node --test tests/*.test.ts tests/*.test.mjs` 261/261; `node tests/ticket-ui.mjs` 9/9; `node tests/capacity-ui.mjs` đạt lại sau khi cập nhật nhãn; `vite build` cả hai mode ra thư mục tạm đạt, chunk lớn nhất 218 kB. Đã xem ảnh EN sáng 1366px và VI tối 430px.
- **Chưa kiểm tra:** Jira thật, AI provider thật, extension đã cài, trình đọc màn hình, zoom 75–150%.
- **Đợt tiếp theo cùng ngày, theo lựa chọn của người dùng:** thêm ESLint trong `tools/lint` (tách riêng vì `typescript-eslint` cần TypeScript 6, dự án vẫn dùng TypeScript 7) và dọn hết cảnh báo; `playwright-core` thành dev dependency và hai harness import trực tiếp; menu Trợ lý AI chia ba nhóm và bật lại Tóm tắt, Test case (Soạn JQL, Bàn giao, Release notes vẫn ẩn); bình luận không có chữ (ví dụ chỉ có ảnh) không còn khóa nút gửi của Tóm tắt, Phân tích yêu cầu, Kế hoạch và Phản hồi; xóa `src/components.tsx`, `jira-ai-bug-triage.patch` và tệp `:Zone.Identifier`.
- **Kiểm tra sau đợt này:** `npm run lint:install` rồi `npm run lint` không lỗi; `tsc --noEmit` đạt; 261/261 test; `tests/ticket-ui.mjs` 12/12; `tests/capacity-ui.mjs` đạt; `vite build` hai mode ra thư mục tạm đạt. Đã xem ảnh menu EN sáng 1366px và VI tối 430px. Giới hạn như trên.
- **Sửa build trên Windows:** `src/issueBoard.ts` và `src/worklogWrapUp.ts` trùng tên (chỉ khác hoa/thường) với `IssueBoard.tsx` và `WorklogWrapUp.tsx`, nên trên ổ không phân biệt hoa/thường `IssueSearchPage.tsx` và `main.tsx` nạp nhầm tệp. Đổi tên thành `issueBoardData.ts` và `worklogWrapUpData.ts`, thêm `tests/fileNames.test.ts`. Kiểm tra trên WSL; chưa build lại trên Windows.
- **Rà bổ sung Báo cáo, Capacity và zoom:** Báo cáo, CSV và tệp timesheet không còn dùng worklog của kỳ khác khi đang tải hoặc tải lỗi; nhắc ghi giờ và mục tiêu ngày tính trên cả ngày; Capacity mặc định xếp việc từ hôm nay; thanh bên cuộn được khi cửa sổ thấp. Chi tiết ở [bản đánh giá](docs/PRODUCT_AUDIT_2026-12-23.md). Đạt: lint, `tsc --noEmit`, 262/262 test, `tests/ticket-ui.mjs` 16/16, `tests/capacity-ui.mjs`, `vite build` hai mode ra thư mục tạm; đã quét mọi màn ở zoom 75–150%. Chưa thử Jira thật và extension đã cài.

### Tối ưu tải worklog, Capacity và tách toast — 2026-12-23

- **Tải worklog Jira:** mới `shared/concurrency.ts` (`mapWithConcurrency`) chạy tối đa 4 issue cùng lúc theo hàng đợi và giữ thứ tự kết quả, thay cho lô cố định 4 issue phải chờ issue chậm nhất. Ba vòng phân trang worklog trùng nhau (`loadWorklogRange`, `report`, Capacity `actual`) dùng chung `issueWorklogs` trong `shared/jira.ts`. Sửa phát hiện còn mở về `week()`: khi Jira không trả `total`, tiếp tục đọc tới trang rỗng thay vì dừng sau trang đầu (tối đa 100 trang, vượt thì đánh dấu `limited`). Phản hồi thiếu danh sách `worklogs` báo `errors:response` (502) thay vì lỗi runtime; Capacity `actual` trước đây coi phản hồi này là 0 giờ.
- **Capacity:** `selectCapacityData` dựng bảng tra một lần (allocation theo ticket, giờ đã xếp theo người/ngày, người đầu tiên theo id, kết quả lọc ticket) thay cho lọc toàn bộ allocation cho từng ticket/người/ngày; `CapacityPlanner` bọc bằng `useMemo` theo đúng các input nên không tính lại khi gõ trong dialog. Hàm mới `bookedLookup` (`shared/capacity.ts`) cho cùng tổng như `booked`; People/Heatmap/Schedule/Work dùng bảng tra thay vì lọc lại ở mỗi ô. Đầu ra không đổi: so với bản HEAD trên 20.000 kịch bản ngẫu nhiên cho kết quả giống hệt; plan 40 người, 800 ticket, 6.000 allocation giảm từ khoảng 16–17 ms xuống 2 ms mỗi lần tính (Node 24, cùng máy).
- **`main.tsx`:** chuyển toast (`ToastCard`, hàng đợi, ưu tiên, đếm lặp) sang `src/Toasts.tsx` (`useToasts`, `ToastRegion`); `main.tsx` từ 1.077 còn 928 dòng. Không đổi hành vi, class CSS hay khóa i18n.
- Test: mới `tests/worklogReading.test.ts` (6 ca: hàng đợi giữ thứ tự, giới hạn và không chờ theo lô; dừng sau lỗi; trang không có `total`; thứ tự và bộ lọc report; phản hồi hỏng; tổng plan-vs-actual); thêm 1 ca `bookedLookup` vào `tests/capacity.test.ts`.
- Kiểm tra: `./node_modules/.bin/tsc --noEmit` đạt; `node --test tests/*.test.ts tests/*.test.mjs` 249/249; `git diff --check` sạch trên các file đã sửa. Đã xem trên Chromium headless với API giả lập qua Vite 4318: bốn view Capacity (Andrew 10h trên ngày 8h: 125% ở Heatmap, 25% tuần ở People), thêm allocation hai ngày cập nhật tổng tuần, lọc người/quá tải, 390px không tràn ngang, giao diện tối bằng nút chuyển thật; toast cảnh báo, đếm ×2, đóng, toast thành công với **Xem bảng giờ** ở EN và VI; không có lỗi trang.
- `tests/capacity-ui.mjs` hiện không chạy được: harness tìm nút `Capacity planner`, nhãn hiện tại là `Capacity Plan` (lỗi có sẵn, không do thay đổi này; đã sửa ở mục phía trên). Chưa kiểm tra Jira thật, extension đóng gói hoặc build nên chưa đo kích thước chunk.

### Sửa dấu xung đột còn sót trong nguồn

Nối lại TicketComments với session hiện tại, giữ key theo ticket và hợp nhất CSS, bản dịch VI/EN của Review Comment với các công cụ AI đang có. Đã bỏ dấu xung đột trong TicketDetails, assistant-review.css và hai tệp aiProvider.json.

`./node_modules/.bin/tsc --noEmit` và 41 ca từ các file test Review Comment, Ticket Write và runtime AI liên quan đạt. Hai locale có cùng 198 khóa. Diff check theo phạm vi đạt với CRLF hiện có. Chưa kiểm tra trực quan, Jira thật hoặc chạy build extension.

### Board chỉ xem trong Công việc — 2026-12-22

Đã thêm Danh sách/Board và lối tắt **Board việc của tôi · 30 ngày**. Lối tắt dùng đúng JQL từ người dùng, giữ cả ticket Done và áp dụng sắp xếp ngày tạo giảm dần. Board nhóm theo status category, hiển thị tên trạng thái gốc, hỗ trợ phân trang và mở chi tiết. Không có thao tác chuyển trạng thái từ board. Không đọc được Jira thật trong phiên này và chưa cập nhật Description các ticket.

Kiểm tra TypeScript, hai file test Issues/JQL, khóa VI/EN và scoped diff. Đã xem ảnh Chromium với API giả lập tại 1280px EN sáng và 430px VI tối. Kiểm tra đúng JQL, phân nhóm, tải thêm, chuyển về danh sách và không gửi thao tác ghi. Chưa build/reload extension.

### Bộ lọc màn Công việc gần với Jira — 2026-12-22

Làm trực tiếp trong working tree, TDD theo lát dọc trên các hàm thuần; không commit, không build.

- **Sửa lỗi (A):** chọn trạng thái cụ thể không còn bị ghép thêm `statusCategory != Done` (trước đây chọn `Done` luôn ra rỗng). Ký tự đặc biệt của tìm văn bản Jira được thoát (`C++`, `login-timeout`). Ô tìm dùng `text ~` (tiêu đề, mô tả, bình luận) thay cho `summary ~`. Một hoặc nhiều mã (`ABC-1, ABC-2`) tìm bằng `key in (...)`: mã không tồn tại cho kết quả rỗng thay vì lỗi JQL; nếu Jira từ chối cả danh sách vì một mã sai, từng mã (tối đa 20) được tra riêng để giữ các mã đúng.
- **Kết quả (C):** **Tải thêm** đọc trang tiếp bằng `nextPageToken` (`search()` nhận/trả token, cả server `/api/issues` và extension route `issues`); bỏ thông báo "50 kết quả đầu". Ô **Sắp xếp** thay `ORDER BY` (bỏ qua chữ `order by` nằm trong chuỗi), **Theo truy vấn** giữ nguyên.
- **Giống Jira hơn (B):** dự án, trạng thái, loại, ưu tiên, nhãn là danh sách chọn nhiều lấy từ Jira (`IN (...)`), vẫn gõ được giá trị không có trong danh sách. Người được giao tìm theo tên/email và lọc theo account ID (bỏ ô nhập tên tự do, vốn sai trên Jira Cloud). Thêm sprint đang mở, cập nhật trong 1/7/30 ngày, hạn xử lý (quá hạn, 7 ngày tới, chưa có hạn). Route chỉ đọc mới: `search-options` (`/project/search`, `/status`, `/issuetype`, `/priority`, `/label`), `search-users` (`/user/search`), `favourite-filters` (`/filter/favourite?expand=jql`). Một danh sách bị Jira từ chối (400/403/404) chỉ đánh dấu "không có"; phiên hết hạn/mất kết nối báo lỗi và mở lại bộ dựng sẽ tải lại. Allowlist của extension (`jiraRequest`) thêm đúng các đường dẫn GET này; OAuth scope hiện có đã đủ.
- **Bộ lọc đã lưu (D):** bộ dựng giữ lại sau khi tải lại trang, khóa mới `ja-jql-builder-v1:<site>:<user>` (đọc lại có kiểm tra từng trường, dữ liệu hỏng về mặc định). Danh sách chọn gộp bộ lọc trên máy và bộ lọc gắn sao trên Jira (chỉ đọc, có **Thử lại** khi lỗi). Bộ lọc trên máy đổi tên (từ chối tên trùng, không ghi đè) và xóa có xác nhận. Khóa `ja-jql-presets-v1` giữ nguyên định dạng. **Xóa điều kiện** đưa bộ dựng về mặc định.
- File: `src/jqlBuilder.ts`, `src/useIssueSearch.ts`, `src/IssueSearchPage.tsx`, mới `src/IssueFilterControls.tsx`, `src/SavedFilters.tsx`, `src/issue-filters.css`; `shared/jira.ts` (`search` + `searchOptions`, `searchUsers`, `favouriteFilters`), `server/index.ts`, `server/client.ts`, `src/browserJira.ts`, `src/style.css`, locale ticket VI/EN (thêm khóa mới, bỏ 7 khóa không còn dùng: `limit`, `assigneeCustom`, `assigneeValue`, `projectKey`, `jql*Example`), `README.md`; test `tests/jqlBuilder.test.ts` (thêm 8), mới `tests/issueSearch.test.ts` (7).
- Sửa theo `/code-review`: tra từng mã khi danh sách mã bị từ chối; đổi tên trùng không còn xóa bộ lọc khác; lỗi đăng nhập/kết nối không bị nuốt thành "không có danh sách"; tải lại lựa chọn và bộ lọc gắn sao sau lỗi. Một phát hiện về `week()` (dừng phân trang worklog khi Jira thiếu `total`, cờ `limited` bị bỏ) thuộc thay đổi có sẵn trong working tree, không thuộc nhóm này nên chưa sửa.
- Kiểm tra: `./node_modules/.bin/tsc --noEmit` đạt; `node --test tests/*.test.ts` 219/219; `git diff --check` sạch (gồm file mới); khóa locale ticket VI/EN khớp. Đã xem trên Chromium với API giả lập: bộ dựng VI sáng 1280px và EN tối 600px (không tràn ngang), panel chọn nhiều, Esc trả focus về nút, chọn người, xem trước/chạy JQL, lưu/đổi tên/trùng tên/xóa, bộ lọc gắn sao, giữ trạng thái sau tải lại, Tải thêm 50→52, sắp xếp, mã không tồn tại, lỗi 401/502 rồi thử lại.
- Chưa kiểm tra: Jira thật (quyền `/label`, `/user/search` trên site công ty, JQL `text ~` và `key in` với mã sai, thứ tự `priority`), extension thật, zoom 75–150%. Chưa build nên chưa đo chunk (thêm khoảng 20 kB nguồn ở màn Công việc).

### Trợ lý AI đọc log ứng dụng

Đã sửa các lỗi phát hiện khi rà soát: che giá trị nhạy cảm xuống dòng, giữ phần log sau đối tượng hoặc mảng credential đã đóng, và từ chối trích dẫn chỉ còn dấu che hoặc nhãn credential đã che. Trường hợp credential không xác định được dấu đóng tiếp tục được che đến cuối đoạn. TypeScript và sáu file test AI liên quan đạt. Test giả lập kiểm tra payload đã che và không cho lấy dòng đã che toàn bộ làm bằng chứng. Chưa xác minh thao tác dán trong trình duyệt hoặc provider thật.

Đã thêm công cụ đọc log có bối cảnh tùy chọn, che theo mẫu khi dán và trước khi gửi, xem trước payload, phân tích theo dấu hiệu/giả thuyết/kiểm tra/thông tin thiếu và dẫn số dòng log đã che. Dùng lại route, màn xác nhận và cấu hình provider/model theo tác vụ. Hành vi và giới hạn nhận diện được mô tả trong [AI Workspaces](docs/AI_WORKSPACES.md).

Kiểm tra: TypeScript, sáu file test liên quan, khóa VI/EN và scoped diff check. Test provider giả lập xác minh payload đã che và chặn trích dẫn ngoài log. Chưa kiểm tra trực quan do Chromium thiếu thư viện runtime. Chưa gọi Jira/provider thật hoặc build extension.

### Sửa lỗi định dạng phản hồi AI

Workspace đọc được một khối JSON bọc Markdown và đưa nội dung đã chuẩn hóa cho giao diện. Các tác vụ theo ngày nhận mục hợp lệ dù thứ tự thay đổi hoặc model bỏ mục rỗng. Vẫn chặn mục trùng/lạ và tham chiếu nguồn sai. Prompt dùng mẫu JSON theo tác vụ. Nguồn kế hoạch/ghi chú mang ngày đã chọn để xác thực khi phản hồi nhắc lại ngày đó.

TypeScript, 5 file test AI liên quan và scoped diff check đạt. Test provider giả lập xác nhận phản hồi bọc Markdown và thiếu mục rỗng hiển thị được, còn ngày ngoài nguồn bị từ chối. Chưa xác minh provider thật hoặc build extension.

### AI hỗ trợ công việc theo ngày

Kế hoạch tuần cá nhân có **Chuẩn bị ngày làm việc** và **Rà nguy cơ trễ hạn**. Đọc phân bổ và catalog hiện có. Tính giờ trống theo ngày và mô phỏng phần thiếu trước hạn trên cùng quỹ giờ, xét start/due/ngày nghỉ. Bản tin AI giới hạn ba ưu tiên có nguồn và chỉ dùng việc dự phòng đã chọn. Rà soát ngày có **Cập nhật cuối ngày** với worklog phân theo ngày, giờ nháp riêng và tùy chọn dùng kế hoạch/ghi chú đã xác nhận. Route tuần nhận tùy chọn trả độ đầy đủ, giữ kiểu trả về cũ cho caller hiện tại.

Tái sử dụng hộp thoại duyệt nội dung, provider/model và bản nháp có nguồn. Xem contract và phạm vi ở [AI Workspaces](docs/AI_WORKSPACES.md). Quỹ giờ là tổng theo ngày. Mô phỏng chỉ trong tuần đang xem và dựa trên snapshot local. Worklog có thể bị giới hạn bởi quyền hoặc tìm kiếm Jira.

Kiểm tra TypeScript, khóa VI/EN, diff check và tám file test Daily/Weekly/AI đã đạt, gồm render HTML SSR và provider giả lập. Chromium cài sẵn thiếu thư viện runtime gồm `libnspr4.so` và `libnss3.so`. Chưa xác minh trực quan, Jira/provider thật hoặc build/reload extension.

### Sửa lỗi tải ticket trong Trợ lý AI

Tóm tắt và ba công cụ xử lý ticket dùng chung `assistantTicketSources.ts` để đọc chi tiết và bình luận. Bình luận đi qua route `ticket` với action `comments` trên web và extension. Route `comments` cũ gây lỗi “Thao tác không được hỗ trợ” trên extension. Bộ lọc visibility vẫn loại bình luận hạn chế khỏi nguồn AI.

`./node_modules/.bin/tsc --noEmit` và `node --test tests/ticketWorkRuntime.test.mjs tests/aiTicketWork.test.ts tests/aiSummary.test.ts` đạt. Test runtime kiểm tra route web và cầu nối extension với dữ liệu giả lập. Chưa xác minh trên trình duyệt hoặc Jira thật. Người dùng tự build/reload extension.

### AI xử lý ticket: phân tích, kế hoạch và phản hồi — 2026-12-21

Theo nhóm ưu tiên người dùng chọn, đã thêm ba công cụ trong AI Assistant: Phân tích yêu cầu (yêu cầu/AC, câu hỏi, rủi ro), Kế hoạch thực hiện (bước làm, phụ thuộc, checklist kiểm tra) và Phản hồi theo ngữ cảnh (nội dung trả lời, câu hỏi, lưu ý). Dùng picker chung, chủ động tải ticket + trang 20 bình luận gần nhất không bị hạn chế, chọn/sửa nguồn và thêm trích đoạn thủ công, mục đích/người đọc/ngôn ngữ VI/EN. Kết quả có nhãn theo nguồn/đề xuất/cần xác nhận, chỉnh và sao chép Markdown/JSON; phản hồi có nút copy riêng. Không tự đăng bình luận, tạo subtask, đọc code/link hoặc thực thi kế hoạch.

Tái sử dụng dialog xác nhận, route/generator web-extension và model defaults hiện có, thêm ba task ID trong schema v1, không thêm permission hoặc lưu nguồn/kết quả dài hạn. Parser kiểm tra cấu trúc/nguồn và một số chi tiết bịa; không chứng minh diễn giải đúng. Prompt không coi trạng thái/yêu cầu là bằng chứng hoàn thành/test đạt. Chi tiết contract/file ở [AI Workspaces](docs/AI_WORKSPACES.md).

Kiểm tra: `./node_modules/.bin/tsc --noEmit`; `node --test tests/aiTicketWork.test.ts tests/aiTextWorkspace.test.ts tests/aiTaskDefaults.test.ts tests/aiSummary.test.ts tests/aiHandover.test.ts tests/aiHardening.test.ts tests/aiProviderRuntime.test.mjs tests/ticketWorkRuntime.test.mjs` đạt. Có test shared/web mock và SSR VI/EN, chưa có xác minh tương tác browser. Vite đã chạy nhưng Chromium cài sẵn không khởi động do thiếu `libnspr4.so`; Playwright không có ở đường harness. Chưa xem trực quan, gọi provider/Jira thật hoặc build. Giữ nguyên thay đổi người dùng ngoài phạm vi, bao gồm các sửa AI/Weekly/Ticket chưa commit.

### Nâng cấp Kế hoạch tuần — 2026-12-21

Đã triển khai phạm vi Của tôi/Theo nhóm, Tuần này/Tuần tới, bảng 7 ngày với thiếu/vượt giờ theo từng người, danh sách allocation và lối mở Worklog theo ngày. Đọc giờ Jira cá nhân theo yêu cầu qua API tuần hiện có, tách nháp và kế hoạch, giữ `–` khi chưa tải/lỗi. Thêm gợi ý chọn ticket/xem trước/áp dụng cục bộ, giữ allocation cũ, tính phần remaining chưa được phân bổ và tôn trọng hôm nay/start/due. Xếp tay cũng kiểm tra start/due. Không tự thay remaining, assignee, worklog hoặc ghi Jira.

Đã bổ sung xác thực cache, nguồn/thời điểm/JQL catalog, hiển thị nhiều lý do rủi ro và kiểm tra snapshot plan/catalog trước lưu. Tái sử dụng scheduler Capacity với options tùy chọn, giữ hành vi mặc định cũ. Chưa triển khai mục tiêu log riêng, khóa/snapshot lịch sử, tự chuyển việc hoặc lịch theo giờ. Contract/giới hạn ở README và [Capacity Planner](docs/CAPACITY_PLANNER.md).

Kiểm tra: `./node_modules/.bin/tsc --noEmit` đạt; `node --test tests/weeklyPlanning.test.ts tests/weeklyPlanningData.test.ts tests/capacity.test.ts tests/capacitySelectors.test.ts tests/calendarData.test.ts` đạt 5/5 file. Diff check phần source/tài liệu liên quan và file mới đạt. Chưa kiểm tra trực quan do thiếu Playwright ở đường harness và Chromium/Chrome trên PATH; chưa xác minh Jira thật. Không build/reload extension; giữ nguyên thay đổi người dùng trong `.idea` và Zone.Identifier.

### Kết thúc ngày (Worklog) và Sao chép nhanh ticket — 2026-12-21

Làm trực tiếp trong working tree theo gợi ý #3 và #9, TDD từng lát dọc, không tạo issue GitHub và không commit. Seam kiểm thử tự chọn là các hàm thuần (người dùng giao tự phân tích): `ticketBranchName`/`ticketCommitMessage`/`ticketMarkdownLink` trong `src/ticketSnippets.ts`; `dayWrapUp` và `myDayPlan` trong `src/worklogWrapUp.ts`.

Kết thúc ngày: thẻ `WorklogWrapUp` trong thanh bên Worklog (`WorklogSidebar` nhận `extra`). Giờ đã ghi, nháp (không cộng vào đã ghi theo quy ước Timesheet), giờ chưa ghi so với capacity của thành viên; gợi ý việc đã xếp trong Capacity mà giờ đã ghi và nháp chưa phủ hết. Nút Ghi giờ dùng lại `create` của `main.tsx` (chữ ký nhận `Pick<Issue, 'key' | 'title'>`), mở trình sửa điền sẵn, không tự tạo bản ghi. Giờ chưa tải hiện `–` và không gợi ý. Không thay đổi schema localStorage, không ghi Jira, không đụng remaining. Giới hạn: không có tín hiệu "ticket đổi trạng thái/bình luận" vì ứng dụng không lưu lịch sử đó; gợi ý dựa trên kế hoạch Capacity.

Review CSS thẻ Kết thúc ngày (đã xem ảnh thật ở 400–1280px, sáng/tối, zoom 150%): thẻ trước đó không có lề trong vì `style.css` đặt `.workspace-card { padding: 0 }` và nạp sau file của thẻ; selector nay là `.workspace-card.worklog-wrapup` với lề `18px 21px` như thẻ Việc của tôi. Mã ticket nhỏ màu nhấn nằm trên tiêu đề như các thẻ lân cận; tiêu đề cắt hai dòng (đầy đủ trong tooltip); nút giờ không ngắt dòng; ba con số luôn thẳng hàng kể cả khi nhãn xuống dòng. Câu "mọi việc đã xếp đã ghi hoặc có nháp" nay hiện cả khi ngày còn giờ trống so với capacity.

Sao chép nhanh: `TicketCopyActions` dưới tiêu đề hộp ticket với mã, tên nhánh, thông điệp commit, link Markdown. Quy ước nhánh `feature/` hoặc `fix/` (Bug/Defect/Lỗi) là giả định mặc định, chưa cấu hình được.

Sửa theo `/code-review`: cảnh báo bộ đếm chỉ hiện khi bộ đếm đang chạy (trước đó hiện cả khi tạm dừng); gợi ý xếp theo số ticket (ABC-2 trước ABC-10); link Markdown thoát ký tự `\`; kế hoạch Capacity chỉ đọc lại khi dữ liệu đổi (`useMemo`); vùng thông báo sao chép nằm ngoài nút.

Kiểm tra: `./node_modules/.bin/tsc --noEmit` đạt; `node --test tests/*.test.ts` đạt 203/203 (thêm 7 test snippet, 11 test kết thúc ngày). Đã xem trên Chromium thật với API giả lập: thẻ ở VI sáng 1280px và EN tối 430px; số liệu 1h đã ghi, 7h chưa ghi, gợi ý 3h và 1h; Ghi giờ mở trình sửa điền "3h"; lỗi tải giờ hiện `–`; không có kế hoạch; clipboard thật nhận đúng bốn chuỗi; bộ đếm tạm dừng không cảnh báo, đang chạy thì cảnh báo. Chưa kiểm tra: Jira thật, bản nháp thật trong localStorage trên giao diện, zoom 75–150%. Chưa build nên chưa đo chunk entry (thêm khoảng 28 kB nguồn chưa nén ở sáu file mới); cần chú ý `scripts/chunkBudget.mjs` khi bạn build.

### Weekly Planning: dựng lại bố cục hàng đợi, sửa tick và trạng thái cũ — 2026-12-21

Bố cục: "Chuẩn bị tuần" nay ngay sau các ô KPI (trước bảng ngày), vì đó là việc chính của màn hình. Hai đoạn giải thích và dòng JQL gom vào mục thu gọn "Cách tính". Bảng 7 cột thay bằng danh sách phẳng theo thứ tự ưu tiên: mỗi dòng có checkbox, mã và tên ticket, trạng thái, hạn, còn lại, đã xếp, nhãn lý do và số giờ thiếu. Bộ lọc theo nhóm ("Cần chuẩn bị" mặc định, ẩn nhóm đã đủ giờ), nút "Chọn tất cả còn thiếu giờ" và "Bỏ chọn", thanh "Đã chọn: N" và nút xem trước dính ở cuối thẻ. Vùng hẹp (`@container workspace`) xếp dọc, không cuộn ngang. Ticket không xếp được (không có remaining hoặc không còn giờ chưa lên kế hoạch) vẫn tick được; bản xem trước liệt kê chúng kèm lý do. Đổi lựa chọn sẽ ẩn bản xem trước cũ.

Trạng thái cũ: đổi trạng thái ở hộp chi tiết chỉ cập nhật danh sách Công việc trong bộ nhớ, còn Weekly đọc bản chụp catalog trong localStorage. `patchCatalogIssue` (`src/capacityCatalog.ts`) ghi trạng thái và nhóm trạng thái mới vào bản chụp và phát sự kiện để Weekly đọc lại; catalog hỏng hoặc ghi lỗi thì giữ nguyên. Các trường khác chờ lần tải Capacity kế tiếp.

Lỗi mất lựa chọn (tìm ra nhờ `/code-review`, đã tái hiện): `WeeklyPrepare` bị mount lại mỗi lần Weekly làm mới, kể cả khi chính sự kiện cập nhật trạng thái phát ra, nên mọi ô tick và bản xem trước biến mất. Đã bỏ `version` khỏi key; lựa chọn được giữ qua làm mới và chỉ loại ticket đã rời hàng đợi. Bản xem trước gắn với lựa chọn và dữ liệu nguồn (plan, catalog, hôm nay) và tự ẩn khi một trong chúng đổi, thay vì để nút Áp dụng chỉ có thể báo lỗi. Xem trước và hàng đợi dùng chung một giá trị `today`. Ticket đã đủ giờ không còn nhãn quá hạn/đến hạn mà thuộc nhóm "đã đủ giờ". Ticket được chọn nhưng bị bộ lọc ẩn có ghi chú riêng. Thêm hover/focus/disabled cho chip và nút mới.

Bỏ qua có chủ ý: quá hạn tính theo `planningStart` (không theo hôm nay) để khớp phần thiếu giờ và gợi ý lịch khi xem tuần tới; chỉ `useTicketSession` chuyển trạng thái nên không có đường nào bỏ sót việc vá catalog; import `WeeklyDailyAssistant` sai style thuộc phần của phiên khác.

Kiểm tra: `./node_modules/.bin/tsc --noEmit` đạt; `node --test tests/*.test.ts` đạt 170/170. Đã xem trên Chromium thật với API giả lập có trạng thái: VI sáng 1280px và 1000px zoom 150%, zoom 75%, EN tối 430px, VI sáng 430px, không tràn ngang; tick, chọn tất cả còn thiếu, bỏ chọn, lọc, xem trước; lựa chọn giữ qua cập nhật catalog; bàn phím thật (Tab, Space, Enter mở hộp ticket, Escape đóng, viền focus 2px); đổi trạng thái Done qua hộp chi tiết thật thì API `move` được gọi một lần và ticket rời hàng đợi. Chưa kiểm tra: Jira thật, nhà cung cấp AI. Đã có từ trước: sau khi đóng hộp chi tiết, focus không quay về nút đã mở hộp.

### Weekly Planning: hàng đợi "Chuẩn bị tuần" (spec #3, issue #4–#6) — 2026-12-21

Đã làm trực tiếp trong working tree (không nhánh/worktree/commit, theo lựa chọn của người dùng vì nền còn nhiều thay đổi chưa commit). #4: `weeklyPrepQueue` xếp hạng ticket mở được giao, không phải ticket cha, theo quá hạn, đến hạn trong tuần, thiếu giờ, chưa estimate, kèm lý do; remaining không bị trừ giờ đã ghi. #5: `weeklyQueueStatus` tách các trạng thái thiếu kế hoạch/kế hoạch hỏng/chưa khớp roster/catalog thiếu/catalog hỏng/sẵn sàng, hàng đợi hiện thời điểm và nguồn catalog cùng cảnh báo giới hạn. #6: chọn ticket ngay trên hàng đợi (`WeeklyPrepare`) và dùng chung bản xem trước và áp dụng gợi ý hiện có; `WeeklySuggestions` không còn danh sách ứng viên riêng. Đổi nhãn `futurePlanned`, bỏ khóa `noCandidates` không còn dùng. File: `shared/weeklyPlanning.ts`, `src/WeeklyQueue.tsx`, `WeeklyPrepare.tsx`, `WeeklySuggestions.tsx`, `WeeklyPlanning.tsx`, `weekly-planning.css`, locales VI/EN, `tests/weeklyPlanning.test.ts`.

Quyết định (#7, 2026-12-21): người dùng đánh giá top 5 trên catalog thật, 4–5 ticket hữu ích; không làm AI giải thích, #8 và #9 đã đóng là không thực hiện. #4–#6 chưa được đóng vì chưa commit.

Kiểm tra: `./node_modules/.bin/tsc --noEmit` đạt; `node --test tests/*.test.ts` đạt 157/157, gồm test bất biến sức chứa với mọi tổ hợp chọn ticket. Chưa xem giao diện: Chromium của Playwright thiếu thư viện hệ thống (libnss3, libnspr4, libasound) và không kết nối được tới Chrome của Windows từ WSL; chưa kiểm tra VI/EN, sáng/tối, vùng hẹp, bàn phím. Chưa dùng Jira thật, không build.

### Sửa các điểm từ `/code-review` — 2026-12-21

(1) Che hostname: đuôi trùng TLD thật (`sh`, `rs`, `py`, `md`, `zip`) chỉ được bỏ qua khi token có đúng hai nhãn (`README.md`); `db.corp.rs` vẫn bị che. (2) Grounding bỏ qua các chuẩn trông như mã ticket (`UTF-8`, `SHA-256`, `ISO-8601`...), mã ticket bịa vẫn bị từ chối. (3) Sinh nội dung dùng một ngân sách tổng khoảng 100 s: chỉ thử lại khi lỗi tạm thời đến trong 20 s đầu, lần hai nhận phần thời gian còn lại. Vẫn chưa có nút hủy trong UI. (4) Nút **Xếp việc** bị vô hiệu và có hướng dẫn dùng Lịch phân bổ khi không còn ngày phù hợp (dùng chung `weeklyPlanDays` với form). (5) IPv6 không có chữ số và không bắt đầu bằng `::` (ví dụ `Dead::beef`) không còn bị che. Thêm: kiểm tra phủ định xét mọi dòng mà đoạn trích bao phủ. 5 test mới.

Kiểm tra: `./node_modules/.bin/tsc --noEmit` đạt; `node --test tests/*.test.ts` đạt 142/142. Chưa xem UI trong browser, chưa gọi provider/Jira thật, không build. Không kiểm chứng được ngân sách thời gian bằng test tự động (chỉ kiểm tra số lần thử lại).

### Sửa các điểm review Weekly Planning — 2026-12-21

Đã sửa: (1) KPI Giờ trống dùng tổng khoảng trống từng người theo ngày (`summary.gap`) thay vì `capacity - allocated`; (2) thiếu giờ và gợi ý dùng chung mốc `planningStart` (hôm nay trong tuần hiện tại), nên allocation đã qua không còn che phần cần lên kế hoạch; (3) `overdue` so với mốc này thay vì đầu tuần; (4) Xếp việc chỉ liệt kê ngày từ hôm nay, trong start/due và có giờ làm, kiểm tra thêm ở `addWeeklyAllocation(..., limits)`; (5) `applyWeeklySuggestions` nhận tuần thật nên kiểm tra tuần không còn vô hiệu; (6) bộ lọc ứng viên dùng chung `weeklyCandidates`; (7) tài khoản chưa khớp roster hiện `–`; (8) summary dùng `useMemo`. Thêm khóa `weekly:noValidDays` VI/EN và 5 test mới trong `tests/weeklyPlanning.test.ts`. File: `shared/weeklyPlanning.ts`, `src/WeeklyPlanning.tsx`, `WeeklyQuickPlan.tsx`, `WeeklySuggestions.tsx`, locales, test.

Kiểm tra: `./node_modules/.bin/tsc --noEmit` đạt; `node --test tests/*.test.ts` đạt 137/137. Chưa xem UI trong browser, chưa dùng Jira thật, không build. Còn mở: `week()` trong `shared/jira.ts` bỏ qua cờ `more` của tìm kiếm (tối đa 100 ticket), nên cột Đã ghi có thể thiếu nếu một tuần vượt giới hạn; chưa sửa vì dùng chung với Timesheet.

### Rà soát và củng cố AI Assistant — 2026-12-21

Sửa các vấn đề từ lượt review: (1) che hostname không còn làm hỏng tên tệp/lời gọi mã, thêm che email (`[EMAIL]`) và IPv6 không ngoặc; (2) timeout sinh nội dung 25 s → 90 s, thử lại một lần khi 429/5xx; (3) Gemini 2.5+ được cấp ngân sách token gấp 3 (tối đa 32.768) vì thinking tính vào giới hạn đầu ra; (4) trích dẫn bằng chứng của Bug Triage chấp nhận khác biệt khoảng trắng và trả về đúng đoạn gốc, thêm cụm từ không chắc chắn; (5) Summary và Bàn giao từ chối mã ticket/URL/phiên bản/ngày ISO không có trong nguồn được trích (nextActions và mục suggestion được miễn); (6) task ID lạ trong mặc định đã lưu bị bỏ qua thay vì làm mất hiệu lực toàn bộ. `fitSummarySources` chỉ được test dùng, ứng dụng không cắt đầu vào nên README vẫn đúng. File: `shared/aiContentPrivacy.ts`, `aiProviderProbe.ts`, `aiTextGeneration.ts`, `aiBugTriage.ts`, `bugEvidence.ts`, `aiSummary.ts`, `handoverDraft.ts`, `aiTaskDefaults.ts`, mới `shared/aiGrounding.ts`, `tests/aiHardening.test.ts`.

Kiểm tra: `./node_modules/.bin/tsc --noEmit` đạt; `node --test tests/*.test.ts` đạt 132/132. Chưa kiểm tra trực quan, chưa gọi provider hoặc Jira thật, không build. Giới hạn: kiểm tra grounding chỉ bắt chi tiết bịa đặt cụ thể, không xác minh nghĩa câu; nhận diện hostname một nhãn vẫn cần xem bản xem trước.

### Phân tích nâng cấp Kế hoạch tuần — 2026-12-21

Đã rà source Weekly/Capacity, Calendar, luồng worklog dùng chung và tài liệu Jira Cloud, ghi nhận trong [phân tích Weekly Planning](docs/WEEKLY_PLANNING_REVIEW_2026-12-21.md). Đề xuất ưu tiên kế hoạch cá nhân theo ngày, xác nhận remaining (worklog hiện dùng `adjustEstimate=leave`), kiểm tra khả thi trước due, phân biệt actual/nháp/plan và bổ sung vòng phản hồi. Đây là kế hoạch thảo luận, chưa triển khai hoặc xác nhận lịch làm việc/ticket cá nhân.

Kiểm tra: `./node_modules/.bin/tsc --noEmit` đạt; `node --test tests/weeklyPlanning.test.ts tests/capacity.test.ts tests/capacitySelectors.test.ts tests/calendarData.test.ts` đạt 4/4 file. Chưa đọc Jira thật hoặc kiểm tra trực quan do thiếu Playwright tại đường harness và browser trên PATH; không build hoặc sửa source. Giữ nguyên thay đổi người dùng, gồm whitespace có sẵn trong `.idea`.

Tài liệu bàn giao nhanh cho người phát triển và AI. README là hướng dẫn sử dụng; hãy cập nhật file này khi thay đổi trạng thái task, kiến trúc hoặc giới hạn đã biết.

**Tiếp tục trên ChatGPT web:** đọc [bàn giao AI Provider ngày 2026-12-21](docs/AI_PROVIDER_HANDOFF_2026-12-21.md). Source đợt 1 đã qua tsc/24 test; còn kiểm tra browser/layout AI Provider và dialog Tạo từ AI. Thay đổi hiện có chưa commit, gồm cả file mới; phiên web cần đúng snapshot source để tiếp tục. Lượt bàn giao chỉ thêm tài liệu và diff check, không chạy lại test.

Review ảnh tham khảo: [Capacity Planner và đối chiếu tính năng](docs/IMAGE_FEATURE_REVIEW.md). Ba màn hình đầu đã được yêu cầu triển khai; hướng dẫn và trạng thái thực tế ở [Capacity Planner](docs/CAPACITY_PLANNER.md).

## Mục đích

Jira Assistant là ứng dụng local-first để theo dõi worklog và cập nhật ticket trên Jira Cloud. Giao diện React có lịch, nháp worklog, báo cáo và chi tiết ticket. Ứng dụng chạy dưới dạng web cục bộ hoặc Chrome extension. Nháp nằm trong localStorage; máy chủ web giữ thông tin xác thực Jira trong bộ nhớ.

## Sơ đồ mã nguồn

- `src/main.tsx` - khung ứng dụng, điều hướng, màn hình công việc và worklog.
- `src/dashboard.css`, `src/WorkspaceSettings.tsx`, `src/uiPreferences.ts` - bố cục Dashboard, Settings, schema và lưu tùy chọn hiển thị; kế hoạch/tiêu chí nghiệm thu tại `docs/DASHBOARD_PLAN.md`.
- `src/Calendar.tsx`, `src/TimesheetReview.tsx`, `src/Report.tsx`, `src/ReportFeatures.tsx` - lịch, duyệt nháp, báo cáo và tùy chọn báo cáo.
- `src/jqlBuilder.ts`, `src/worklogTemplates.ts` - JQL builder/preset, tìm nhanh/sắp xếp JQL và mẫu ghi chú worklog lưu cục bộ. `src/IssueFilterControls.tsx`, `src/SavedFilters.tsx` - chọn nhiều/chọn người và bộ lọc đã lưu của màn Công việc.
- `src/TicketDetails.tsx`, `src/uiPrimitives.tsx` - chi tiết ticket, trường dữ liệu, workflow, bình luận và modal dùng chung.
- `src/model.ts`, `src/offline.ts` - API phía client, trạng thái cục bộ, CSV/offline và mô hình worklog.
- `shared/jira.ts`, `shared/tickets.ts` - thao tác Jira REST và xử lý trường/workflow/bình luận, dùng chung cho web và extension.
- `server/index.ts`, `server/client.ts`, `server/oauth.ts` - HTTP API cục bộ, kết nối Jira và OAuth.
- `src/browserJira.ts` - cầu nối phiên Jira/API của Chrome extension.
- `src/locales/{vi,en}` - chuỗi giao diện tiếng Việt và tiếng Anh; thêm chuỗi người dùng vào cả hai ngôn ngữ.
- `extension/` - manifest, mã khởi chạy và đóng gói extension.

## Đã hoàn thành

- [x] **Hotfix Review Comment và TicketDetails — 2026-12-21:** sửa key={ticket} đúng kiểu string; tách lỗi JSON/primary/source/language, nhận code fence JSON duy nhất, giữ nguyên bản correct, bỏ phần phụ không hợp lệ có thông báo, giữ identifier uppercase snake-case. 55 Node tests liên quan, locale và diff check đạt; chưa có raw response lần lỗi thực tế, chưa chạy tsc do thiếu compiler/dependency, chưa thử provider/browser/Jira thật, không build.

- [x] **Review Comment nâng cao — 2026-12-21:** tách riêng dialog comment khỏi Flag/Config, dùng shared review engine và AI Provider hiện có. Thêm mode/command, tone, context, ngôn ngữ, kết quả JSON có validation, findings/variants/translation, preview từng lần tinh chỉnh, Apply/Undo, không ghi đè draft đã đổi. Giữ host masking, chặn mẫu thông tin xác thực phổ biến và kiểm tra literal kỹ thuật; không đảm bảo bảo toàn toàn bộ ý nghĩa bằng code. 51 Node test liên quan, đồng nhất khóa VI/EN và diff check đạt; chưa chạy TypeScript toàn project do thiếu compiler/dependency, chưa xem UI trong browser, chưa kiểm tra AI/Jira thật và không build. Xem [Review Comment](docs/COMMENT_REVIEW_2026-12-20.md).

- [x] **AI Provider đợt 1 — 2026-12-21:** mặc định provider/model cho 8 tác vụ, lưu non-secret theo thiết bị/origin; nối vào dialog Flag/Config, Review Comment, Bug Triage và các workspace. Không tự fallback khi mặc định không khả dụng; kiểm tra model nền trước gửi dùng chung web/extension. Thêm nhãn trạng thái, check metadata gắn model/thời điểm và vô hiệu hóa khi chỉnh key/model hoặc nhận storage change. Transport/generation có lỗi timeout/mạng/HTTP/token/context/blocked/schema riêng. UI dùng stylesheet/theme hiện có, details cho mặc định và container responsive. `tsc --noEmit`, 24 test (gồm web/extension storage giả lập và render HTML SSR VI/EN), locale và scoped diff check đạt. Chưa kiểm tra trực quan vì thiếu Playwright/Chromium; chưa gọi provider/Jira thật, không build. Danh sách file/contract và giới hạn tại [AI Providers](docs/AI_PROVIDERS.md).

- [x] **Công cụ review AI Assistant còn lại:** thêm hàng đợi nhiều mã ticket theo lượt với xác nhận môi trường riêng, vùng so sánh SQL cũ/mới khi trùng key, lọc lịch sử theo key/ticket/tiêu đề và tải gói proposal JSON cùng file SQL riêng lẻ. TypeScript và diff check trên file task đạt. Chưa xem UI browser; gói tải là JSON portable, không phải ZIP.

- [x] **Nguồn dữ liệu key/value và thay đổi môi trường:** form Flag/Config ghi nguồn của tên key và Config value; modal xác nhận so sánh danh sách môi trường với trạng thái ban đầu, nêu rõ mục thêm/bỏ và trạng thái không đổi. Locale VI/EN, `tsc --noEmit`, diff check theo file task đạt. Chưa xem UI trực quan trong browser.

- [x] **Layout dialog Tạo từ AI — 2026-12-21:** tách ba trạng thái nội dung/xem trước/kết quả, không lặp editor; mở rộng dialog tối đa 640px và textarea, thêm bộ đếm ký tự, bố trí metadata thích ứng theo chiều rộng dialog. Thao tác chính dùng footer ngoài vùng cuộn; kết quả có mục xem nội dung đã gửi và nút sửa/tạo lại. Giữ API, giới hạn 4.000 ký tự, xác nhận từng lần gửi và luồng chọn môi trường/sinh SQL. `tsc --noEmit`, 3 test trong `aiConfigName.test.ts`/`aiCommentReview.test.ts`, khóa VI/EN và diff check phạm vi task đạt. Chưa xem render/screenshot vì không có Playwright/Chromium; chưa build hoặc gọi AI/Jira thật. Chi tiết tại [review](docs/ASSISTANT_ADJUSTMENTS_REVIEW_2026-12-20.md).

- [x] **Bổ sung review proposal AI Assistant:** hiển thị nguồn scope, môi trường đích và cảnh báo key trùng trong lịch sử; cho ghi chú quyết định vào lịch sử và tải từng file SQL. Dữ liệu note cũ vẫn đọc được. TypeScript và diff check trên file task đạt. Chưa kiểm tra trực quan/browser. Chưa triển khai chọn nhiều ticket trong lượt này.

- [x] **Ràng buộc môi trường Flag / Config:** bước xác nhận chỉ cho tạo đề xuất khi đã chọn `IW` hoặc `PSG`; hiển thị hướng dẫn nếu cả hai đều bỏ chọn. Cập nhật locale VI/EN và README. Chưa chạy test theo yêu cầu hiện hành.

- **Rà soát phân loại Bug bằng AI:** bổ sung kiểm tra ngữ cảnh phủ định, trích đoạn FS riêng cho option 7/8, xác nhận bằng chứng và ticket đích trước khi áp dụng. Có thể tải bình luận Jira theo yêu cầu, loại bình luận có giới hạn hiển thị và duyệt nội dung trước khi gửi. Gắn nhãn gợi ý cục bộ và AI. Chưa xác minh giao diện, Jira hoặc nhà cung cấp AI thật.


- [x] **Copy ngay trong nội dung:** thêm `CopyableText.tsx`, `useCopyFeedback.ts` và stylesheet dùng chung cho code, SQL/lệnh tạo file và input/textarea chỉ đọc. Click nội dung hoặc icon để copy; icon xác nhận sau khi clipboard thành công, tự trở lại sau 2 giây và hiển thị lỗi nếu thất bại. Áp dụng cho AI Assistant, Flag/Config, Review Comment, cấu hình provider và code trong nội dung Jira. Chuỗi VI/EN, TypeScript, kiểm tra render HTML phía server và diff check đạt. Chưa kiểm tra clipboard tương tác hoặc layout trực quan trong browser; không chạy build hoặc xác minh Jira thật.

- **Phân loại Bug bằng AI:** bổ sung lựa chọn gửi nội dung đã duyệt đến Gemini, Claude hoặc OpenAI theo cấu hình hiện có ở web và extension. AI đánh giá 11 quy tắc dùng chung, trả lý do và trích dẫn được kiểm tra với nội dung gửi. Quy tắc ưu tiên cao hơn chưa rõ sẽ chặn đề xuất; việc áp dụng trường và bình luận FS theo luồng hiện có vẫn cần người dùng thực hiện. Không truy cập tài liệu FS/Figma. Kiểm tra TypeScript, test Node và diff; chưa xác minh giao diện trong trình duyệt, nhà cung cấp hoặc Jira thật.

- [x] **Khắc phục tái diễn cảnh báo chunk 500 kB:** tái hiện entry 523,95 kB. Tách React runtime và hai locale qua Rolldown codeSplitting, entry còn 169,00 kB, chunk lớn nhất 218,21 kB. Web và extension build vào thư mục tạm đều đạt và hết cảnh báo. Thêm budget 450 kB cho từng JS chunk, build dừng sớm nếu vượt mức. TypeScript, 4 test budget (có build fixture thực), liên kết ES modules và manifest của cả hai mode, diff check đạt. Bảy màn hình vẫn giữ tải lười. Chưa chạy smoke UI browser hoặc reload extension/Jira thật.

- [x] **Bug Triage chỉ tải Bug:** gợi ý cục bộ và JQL gần đây/tìm tiêu đề/mã đều giới hạn issuetype Bug. Nhập mã Task/Story báo lỗi và không nạp vào panel phân tích. Flag/Config giữ phạm vi tìm riêng. TypeScript, test ticketSuggestions/bugTriage, locale VI/EN và diff check đạt. Chưa xác minh Jira thật.

- [x] **Review Bug Triage:** phát hiện P1 về phủ định tạo gợi ý chắc chắn và thiếu kiểm tra FS khi Root Cause không có trong transition, P2 về xác nhận cũ khi bằng chứng đổi, P3 về token màu. Đã tái hiện helper/logic với Node, 5 test hiện có đạt, diff check đạt. Chưa sửa source hoặc kiểm tra UI/Jira thật. Chi tiết tại [review](docs/BUG_TRIAGE_REVIEW_2026-12-20.md).

- [x] **Ô sửa mô tả bị co:** editor mô tả dùng toàn chiều rộng, cao tối thiểu 240px và giữ chiều cao phần đang xem khi mở. Focus giữ vị trí cuộn, textarea vẫn resize dọc được. TypeScript và diff check đạt. Chưa xác nhận trực quan bằng browser.

- [x] **Rà và sửa lại bố cục Ticket Detail:** CSS riêng định nghĩa container theo modal, nhãn/giá trị thẳng hàng, trạng thái luôn hiện trên mobile, editor mở toàn chiều rộng dòng và giá trị cấu trúc hiển thị dễ đọc. Bỏ khung lồng ở mô tả, gỡ nhãn lặp khi sửa, đưa nút gửi vào form bình luận trước lịch sử. TypeScript, 4 file test, diff check đạt. Vite chạy và trả HTTP 200 cho trang, module và CSS. Chrome Windows headless chưa mở được phiên kiểm tra, chưa xem screenshot hoặc xác minh Jira thật.

- [x] **Trường Jira và thông báo Ticket Detail:** mở các trường metadata cho phép set, thêm user lookup, labels, boolean, multi-select và editor JSON cho dữ liệu phức tạp. Description sửa tại vị trí mô tả, giữ ADF khi xem. Lưu dùng toast chung trong top layer của modal. Trạng thái Review Comment trống được loại khỏi layout. TypeScript, 3 file test Jira fields/permission/triage, locale và diff check đạt. Chưa xác minh UI/Jira thật.

- [x] **Edit đúng vị trí hiển thị của Ticket Detail:** Summary chỉnh ngay trong tiêu đề. Trạng thái hiện tại là dropdown ở đầu, chọn bước chuyển để cập nhật hoặc hiện trường bắt buộc. Bỏ sidebar form và trạng thái lặp, các trường metadata có editor tại giá trị duy nhất. Tái sử dụng metadata/quyền/API hiện có. TypeScript, test assigneeWrites/bugTriage và diff check đạt. Chưa xác minh browser/Jira thật.

- [x] **Sửa trường tại chỗ trong Ticket Detail:** click giá trị để sửa, dropdown lưu khi chọn, Enter/blur lưu và Escape hủy. Textarea dùng Ctrl/Cmd+Enter. Mỗi request fields chỉ gửi trường vừa sửa, có khóa đồng bộ chống submit trùng. Workflow đơn giản chạy khi chọn, workflow có trường bắt buộc giữ bước điền/xác nhận. TypeScript, test assigneeWrites/bugTriage và diff check đạt. Chưa kiểm tra browser/Jira thật.

- [x] **Ticket Detail một màn hình:** bỏ bốn tab, mô tả/bình luận ở cột chính, workflow/trường dữ liệu/thông tin ở cột phải. Mỗi form có ID và nút riêng, khóa khi đang lưu. Liên kết từ workflow tới bình luận cuộn/focus đúng vùng. TypeScript, test assigneeWrites/bugTriage và diff check đạt. Chưa xác minh UI/browser hoặc Jira thật.

- [x] **Rà tiếng Anh bằng AI:** Rà soát bình luận có chế độ Slack, lời xác nhận và bình luận Jira. Xem trước bản đã che hostname, xác nhận từng lần, so sánh và sao chép hoặc áp dụng vào draft; không tự đăng hay đổi quyền xem. Giữ checklist cục bộ. Luồng gọi text Gemini/Claude/OpenAI dùng chung với Flag/Config. TypeScript, 12 test Node, khóa VI/EN và diff check đạt. Chrome với API giả lập xác nhận đổi ngữ cảnh, Hủy không gửi, gửi bản đã che, áp dụng có chủ đích và sửa lại từ draft; đã xem ảnh 390/1200 px. Chưa thử từ extension đóng gói, với AI thật hoặc đăng lên Jira/Slack.

- [x] **Ticket Detail:** bố cục hai cột mô tả/thông tin, bình luận ngay trong tổng quan có nút đăng và phạm vi hiển thị hiện có. Nút trạng thái ở header mở workflow. CSS riêng hỗ trợ vùng hẹp/zoom. TypeScript và diff check đạt. Chưa kiểm tra trực quan hoặc Jira thật do thiếu browser.

- [x] **Xác nhận môi trường và hiển thị key:** tên AI và key SQL có khối monospace riêng. Luồng thường và AI xác nhận lại môi trường, nhắc IW/PSG chưa chọn, cho chỉnh trước khi sinh SQL; Hủy không đổi form. **Che hostname khi gửi AI:** bản xem trước và adapter gửi dùng `[HOST]` cho hostname nhận diện được, giữ cổng/đường dẫn; không đổi nội dung bản nháp. TypeScript, 22 test, khóa VI/EN và diff check đạt. Chrome giả lập xác nhận hủy, chặn lựa chọn rỗng, IW/PSG xuất hiện trong SQL và payload AI khớp bản đã che; đã xem ảnh ở 390/1200 px. Chưa build hoặc gọi AI/Jira thật.

- [x] **Đối chiếu lại naming Flag/Config với Nex Dev Assistant v0.3.0:** cập nhật prompt AI theo thứ tự chức năng nghiệp vụ rồi hành vi/cài đặt, không lặp scope hoặc đưa chi tiết triển khai vào key. Tên mới chuẩn hóa hậu tố Flag và thứ tự phiên bản Config; key đầy đủ được giữ nguyên, báo lỗi nếu scope hoặc loại mâu thuẫn và không mời AI đặt lại tên. Không đổi procedure mặc định, không tự đặt giá trị hoặc dò repo. TypeScript, 25 test, khóa VI/EN và diff check đạt. Cả SQL ON/OFF khớp nội dung file mẫu KAN-1 gốc khi dùng cùng procedure; Chrome giả lập xác nhận giữ nguyên key và khóa nút AI, đã xem ảnh 390 px. Chưa build extension, dùng provider/Jira thật hoặc chạy SQL.

- [x] **Tạo đề xuất ngay từ tên AI:** nút Dùng tên và tạo đề xuất truyền cùng bản nháp với tên vừa chọn vào luồng kiểm tra/sinh SQL hiện có, không cần bấm Đề xuất key lần nữa. Thiếu dữ liệu thì giữ tên và hiện lỗi tại trường; không gọi AI lần hai, không ghi Jira hay chạy SQL. TypeScript, 9 test, khóa VI/EN và diff check đạt. Chrome với API giả lập xác nhận Flag tạo hai bản SQL ngay và Config thiếu giá trị không sinh SQL nhưng giữ tên; đã xem ảnh kết quả 390 px. Chưa build extension hoặc gọi Jira/provider thật.

- [x] **Điền sẵn nội dung Tạo từ AI:** dùng tiêu đề/mô tả đã có của ticket đang chọn, ưu tiên nội dung nhập tay trong Điều chỉnh tùy chọn, giới hạn 4.000 ký tự. Không tự tải thêm Jira và không ghi đè phần người dùng đã sửa hoặc xem trước. Vẫn phải xác nhận bản xem trước mới gửi. TypeScript, 9 test liên quan, khóa VI/EN và diff check đạt. Chrome với API giả lập xác nhận điền sẵn, không ghi đè khi mô tả đến muộn và chỉ gửi nội dung đã xác nhận; đã xem ảnh ở 390 px. Chưa build extension hoặc dùng Jira/provider thật.

- [x] **Tạo từ AI trong Flag / Config:** thêm nút cạnh Đề xuất key và cấu hình. Hộp thoại bắt đầu với nội dung trống, dùng provider đã cấu hình, xem trước nội dung, đích, model và loại trước khi xác nhận từng lần. Chỉ trả về tên ngắn hợp lệ; Dùng tên này điền form, không tự sinh SQL hay truy cập Jira. Dùng chung adapter Gemini/Claude/OpenAI cho web và extension. TypeScript, 11 test Node, khóa VI/EN và diff check đạt. Chrome với API giả lập kiểm tra xem trước/Hủy không gửi, chỉ gửi một lần sau xác nhận và áp dụng riêng; đã xem ảnh 1200/390 px. Chưa build extension, chưa gọi provider hoặc Jira thật.

- [x] **Chọn model từ danh sách provider:** Gemini, Claude và Codex/OpenAI hỗ trợ tải một trang ID model bằng API key sau xác nhận riêng, không cần có model mặc định. Extension điền lựa chọn vào form để người dùng lưu; web chỉ dùng ID đã chọn cho lần kiểm tra, không thay đổi biến môi trường. Không gửi ticket, prompt hay cookie. TypeScript, 2 test provider giả lập, khóa VI/EN và kiểm tra diff đạt. Chrome với web API giả lập xác nhận Hủy không gọi, xác nhận chỉ gọi một lần, và model chọn đi vào yêu cầu kiểm tra; đã xem ảnh ở 1200 px và 390 px. Chưa nạp extension đóng gói hoặc gọi provider thật.

- [x] **Căn lại form Nhà cung cấp AI:** ba tab có icon riêng, tách khối cấu hình đã lưu khỏi trường nhập, gom nút thao tác và xếp một cột khi vùng modal hẹp. Thay dấu gạch dài bằng dấu trừ ASCII trong mã nguồn hiển thị và tài liệu; parser ticket vẫn nhận dấu cũ từ dữ liệu Jira, không đổi cách tính tổng. `tsc --noEmit`, 20 test liên quan, quét dấu gạch dài và kiểm tra diff đạt. Đã xem ảnh Chrome ở 1200 và 390 px với form extension dùng storage giả lập, không tràn ngang. Chưa nạp extension đóng gói hoặc gọi API thật.

- [x] **Xem và xác thực cấu hình AI Provider:** chuyển thông tin phạm vi quyền vào nút ⓘ cạnh tiêu đề modal. Mỗi tab xem model đã lưu và trạng thái API key, không hiện giá trị bí mật; extension chỉ giữ key trong phiên Chrome, model lưu cục bộ. Kiểm tra định dạng ID riêng theo provider và báo lỗi tại trường trước khi xin quyền/kết nối; máy chủ web cũng kiểm tra. Giữ xác nhận từng lần, không truy cập Jira hoặc đổi Flag / Config. TypeScript, test giả lập (đầu vào sai không gọi mạng), đối chiếu VI/EN và kiểm tra whitespace đạt. Browser chia sẻ không truy cập được; chưa xem trực quan hoặc build lại extension.

- [x] **Tab và xác nhận AI Provider:** hộp thoại web/extension chia ba tab Gemini, Claude, Codex và hỗ trợ phím mũi tên/Home/End. Kiểm tra mở phần xem trước đích và model; chỉ gửi sau khi người dùng xác nhận từng lần. API chỉ đọc metadata model, không gửi cookie, prompt hoặc dữ liệu Jira; không nối AI vào Jira hay chỉnh Flag / Config. Tài liệu ghi rõ giới hạn cho các tích hợp nội dung sau này. TypeScript, test provider giả lập, đối chiếu khóa VI/EN và diff check đạt; browser chia sẻ không truy cập được, chưa xem render hoặc kiểm tra API thật, không build extension.

- [x] **Sửa crash khi thiếu Chrome Storage:** hộp thoại AI Provider kiểm tra cả local/session trước khi đọc hoặc lưu; lỗi đồng bộ khi đọc cũng đi vào trạng thái lỗi UI. Nếu API không có, biểu mẫu bị khóa và hướng dẫn reload/đóng tab cũ; không đổi nơi lưu key. Manifest nguồn và bản đóng gói đang có đều khai báo `storage`. TypeScript, test provider giả lập, khóa VI/EN và diff check đạt; chưa tái hiện trong extension đang nạp hoặc build lại.

- [x] **Cài đặt AI ngay trong extension:** icon phích cắm nằm trên Cài đặt ở sidebar, trước Cài đặt ở màn hình chào. Gemini, Claude và Codex có form lưu model cục bộ và API key trong phiên Chrome, xóa key, kiểm tra metadata qua quyền host tùy chọn riêng cho từng provider. Dùng chung logic kiểm tra với backend web; không đổi Flag / Config hoặc gửi dữ liệu Jira. `tsc --noEmit`, test provider giả lập, đối chiếu manifest/VI–EN và kiểm tra whitespace đạt. Browser được chia sẻ không truy cập được; chưa xem render, thử quyền Chrome với extension đóng gói hay dùng key thật; không build extension.

- [x] **Cài đặt nhà cung cấp AI:** biểu tượng phích cắm cạnh Cài đặt trên sidebar và màn hình chào mở hộp thoại VI/EN. Backend web đọc cặp API key/model từ môi trường cho Gemini, Claude và Codex qua OpenAI API; kiểm tra metadata model mà không gửi prompt, ticket hoặc bí mật về trình duyệt. Extension hiển thị hướng dẫn dùng bản web. Không thay đổi Flag / Config, chưa tích hợp sinh nội dung. `tsc --noEmit`, `node --test tests/aiProviders.test.ts` (fetch giả lập) và `git diff --check` đạt. Chưa kiểm tra với API key thật hoặc giao diện trực quan do trang browser được chia sẻ không truy cập được; không build extension.

- [x] **Chọn loại Flag / Config cạnh Jira ticket:** selector hiển thị Feature Flag và Cấu hình, mặc định Feature Flag; bỏ loại tự suy và trường trùng trong Điều chỉnh tùy chọn. Đổi ticket giữ loại đã chọn và reset các điều chỉnh khác; đổi loại xóa value/valueType thủ công; lịch sử khôi phục loại đã lưu. Cập nhật hướng dẫn VI/EN và tài liệu. `tsc --noEmit`, 24 test Assistant, khóa VI/EN và `git diff --check` đạt. Chưa xem UI vì các trang browser được chia sẻ không truy cập được; không build hoặc xác minh Jira thật.

- [x] **Rà thông báo loại Flag / Config không rõ (trước khi thêm selector):** đã xác định trường hợp ticket thiếu dấu hiệu hoặc thông tin mâu thuẫn và chỉnh nội dung cảnh báo. Selector mới thay thế nhánh cảnh báo này; các khóa thông báo không còn được dùng. Review đã chạy `tsc --noEmit`, 17 test Assistant, đối chiếu khóa VI/EN và `git diff --check`; chưa xem UI/Jira thật hoặc build ở bước đó.

- [x] **Dịch tên màn hình Daily Review, Weekly Planning và AI Assistant:** khi chọn tiếng Việt, điều hướng và tiêu đề trang lần lượt hiện Rà soát ngày, Kế hoạch tuần và Trợ lý AI; hướng dẫn Rà soát bình luận dùng cùng nhãn tiếng Việt. Bản tiếng Anh không đổi. `tsc --noEmit`, đối chiếu khóa VI/EN và `git diff --check` đạt. Chưa kiểm tra trực quan do các trang browser được chia sẻ không truy cập được; không build extension hoặc xác minh Jira thật.

- [x] **Điều hướng hẹp:** khi `data-ui-narrow=true`, ẩn toàn bộ `dashboard-sidebar-head` thay vì chỉ ẩn logo và nút thu gọn; hàng điều hướng ngang vẫn hiển thị. Đã kiểm tra trạng thái CSS/render trên browser ở narrow và rộng; `git diff --check` đạt. Không build extension hoặc xác minh Jira thật.

- [x] **Làm rõ Tóm tắt theo tuần và bố cục Report:** thay đoạn văn dồn dòng bằng thẻ tuần/ticket, hiện phạm vi ngày thực tế, tổng giờ, số worklog và ghi chú; bản sao chép có cùng số liệu, không cộng nháp. Bộ lọc kỳ và form thiết lập dùng grid theo chiều rộng workspace. Rà tiếp đã sửa độ ưu tiên của các quy tắc cột responsive: trước đó vẫn sinh cột ẩn và ép input dù trang không tràn ngang. Bộ lọc nay có hàng ngày/ticket và hàng sprint/thao tác căn đáy; đã xem ảnh render với workspace 320/430/580/804 px, gồm trạng thái nút Đặt lại sprint. `tsc --noEmit`, locale VI/EN và `git diff --check` đạt. Không build extension hoặc xác minh Jira thật.

- [x] **Dropdown Ticket khi thêm phân bổ Capacity:** ô Ticket và thành viên chiếm chiều rộng form, mã ticket trong gợi ý không bị co thành các ký tự xuống dòng. `tsc --noEmit` và `git diff --check` đạt; đã mở dialog trên web với dữ liệu giả lập và kiểm tra gợi ý. Chưa build extension hoặc kiểm tra Jira thật.

- [x] **Chia Báo cáo thành ba tab:** Thời gian giữ KPI, phân bổ, bảng TanStack và CSV; Rà soát dùng cùng kỳ, có cảnh báo, đối chiếu Jira, audit và gói duyệt. Cảnh báo theo ngày mở Worklog của ngày đó. Tiến độ Jira có Sprint và Ticket tồn đọng với bộ lọc riêng; lối tắt chuyển focus tới công cụ Kế hoạch và thực tế có sẵn trong Capacity, không tự tải hay ghi Jira. KPI nháp lấy cùng tập dữ liệu với bảng Chi tiết; phân biệt giờ cá nhân trong kỳ với tổng của ticket. Dữ liệu lập kế hoạch không đổi. TypeScript, 18 test Capacity/Weekly Planning, khóa VI/EN, `git diff --check` và browser API giả lập đạt: điều hướng bàn phím, tách phạm vi sprint, giữ tìm kiếm/preset kỳ khi chuyển màn, xuất CSV theo kỳ, mở ngày và mở Capacity. Đã xem bố cục tối vùng hẹp; không build hoặc xác minh Jira thật.

- [x] **Gộp thông tin màn hình vào Hướng dẫn:** bỏ nút thông tin riêng ở header chung và trang chào; giữ Tổng quan, Các bước sử dụng và Lưu ý trong hộp thoại Hướng dẫn. TypeScript và `git diff --check` đạt; kiểm tra trên trình duyệt với trang chào và các màn Worklog, Timesheet, Report.
- [x] **Mục Cần xem lại trong Report:** chỉ hiện nhóm có phát hiện; mở để xem ngày, ticket, khoảng giờ, thời lượng, trạng thái, ghi chú hoặc ngày ghi nhận. So thiếu giờ theo mục tiêu ngày đã cấu hình, liệt kê cả các bản ghi liên quan khi chồng lấn và nhóm các worklog trùng ghi chú. Có nháp cục bộ trong phạm vi báo cáo, không ghi Jira. TypeScript, kiểm tra locale và diff đạt; kiểm tra trình duyệt với dữ liệu giả, gồm chồng lấn, giờ liền kề không chồng lấn, trùng ghi chú, nháp và bố cục tối hẹp. Không build hoặc xác minh Jira thật.

- [x] **Chi tiết worklog trong Report:** dùng TanStack Table trong màn hình Report tải lười; tìm theo mã/tiêu đề/ghi chú, lọc trạng thái, sắp xếp và phân trang 25 dòng. Tổng tách giờ ghi/nháp; CSV kết quả lấy mọi dòng khớp theo thứ tự sắp xếp, không đổi CSV theo kỳ hoặc các bảng khác. Khi kết nối, bảng chi tiết bổ sung nháp cục bộ đúng kỳ và đúng phạm vi lọc báo cáo. TypeScript và `git diff --check` đạt; browser API giả lập kiểm tra sắp xếp bằng bàn phím, phân trang, tìm/lọc, tổng, nội dung hai luồng CSV và cuộn ngang ở vùng hẹp. Không build, không xác minh trên Jira thật.

- [x] **Timesheet:** bảng hiển thị `-` cho giờ đã ghi khi tải tuần hoặc khi tải lỗi; tuần tải thành công nhưng trống hiển thị `0h`. Giờ nháp hiện tại đúng ô ticket/ngày và không cộng vào tổng đã ghi. Nút ở tiêu đề cột mở Worklog của ngày đó; cập nhật hướng dẫn VI/EN. Đã chạy `./node_modules/.bin/tsc --noEmit`, `node --test tests/worklogRecovery.test.ts` và `git diff --check`; kiểm tra trình duyệt với API giả lập cho tuần có dữ liệu, đang tải, lỗi, thử lại tuần trống, nút ngày bằng bàn phím và cuộn ngang ở vùng hẹp. Không build extension hoặc xác minh trên Jira thật.

- [x] **Rà Issues và thống nhất gợi ý Jira ticket:** tối đa 6 gợi ý theo mã/tiêu đề ở Issues, Calendar, Worklog, AI Assistant, Capacity, Report và nhập lịch. Gợi ý JQL độc lập, nút Tìm/Đặt lại của Issues được căn hàng và đặt lại hủy kết quả đang tải. TypeScript, test gợi ý/JQL/Calendar/Capacity/Assistant, locale và diff check đạt. Chưa kiểm tra trực quan hoặc Jira thật. Chi tiết tại [review Issues](docs/ISSUES_REVIEW_2026-12-20.md).

- [x] **Chiều cao Calendar:** timeline và Danh sách giãn theo vùng còn lại của dashboard. Dashboard vẫn cuộn được khi mở bộ lọc/cài đặt trên màn hình thấp. Chỉ thay CSS, diff check đạt. Chưa kiểm tra trực quan vì thiếu trình duyệt.

- [x] **Thu gọn bộ lọc Calendar:** đưa Bộ lọc và Cài đặt vào thanh thao tác. Biểu mẫu mở khi cần, giữ bộ lọc khi thu gọn và có nút xóa điều kiện. Cập nhật hướng dẫn VI/EN. TypeScript, test Calendar, khóa locale và diff check đạt. Chưa kiểm tra trực quan vì thiếu Playwright/Chromium.

- [x] **Rà CSS Calendar và hướng dẫn trong app:** gom CSS Calendar vào calendar.css, chuẩn hóa điều khiển và bố cục theo chiều rộng workspace, dùng chiều cao thực tế của header sticky để căn vùng cuộn khi focus. Modal Hướng dẫn sử dụng của Calendar và AI Assistant cập nhật VI/EN. TypeScript, đối chiếu locale và diff check đạt. Chưa kiểm tra bằng trình duyệt vì thiếu Playwright/Chromium.

- [x] **Nâng cấp Calendar:** tổng ngày/tuần với mục tiêu cấu hình, lọc worklog, lưu chế độ xem và giờ làm, danh sách theo ngày, thêm worklog, cảnh báo chồng giờ/khoảng trống và đối chiếu Capacity cá nhân. TypeScript, 3 file test, locale và diff check đạt. Chưa kiểm tra UI trực quan do thiếu công cụ browser, Jira thật hoặc build. Xem [review và triển khai](docs/CALENDAR_REVIEW_2026-12-20.md).

- [x] **Review nâng cấp Calendar:** ghi nhận nền timeline 1/5/7 ngày, chọn/kéo và review nháp; đề xuất tổng ngày/target thay 40h hardcode, filter, giờ làm/lưu view, agenda, overlap và đối chiếu Capacity. Kế hoạch/giới hạn qua đêm tại [review](docs/CALENDAR_REVIEW_2026-12-20.md). Chỉ đọc source/cập nhật tài liệu, `git diff --check` đạt; chưa triển khai, chưa test UI/Jira thật hoặc build.

- [x] **Sửa Review Comment:** bổ sung alias checklist, giữ kết quả/thông báo sau Apply và focus về editor ở cả hai host, preview tối thiểu 12rem có resize/căn hàng và một cột khi vùng chứa hẹp. Tách CommentReview và CopyText dùng chung; chuỗi VI/EN đầy đủ. TypeScript, 2 file test (7 case mới), locale và `git diff --check` đạt. Chưa kiểm tra browser/focus/screenshot hoặc Jira thật do thiếu Playwright/Chromium; không build. Chi tiết tại [review và triển khai](docs/COMMENT_REVIEW_2026-12-20.md).

- [x] **Review Comment:** review source ghi nhận 3 vấn đề P2: checklist bỏ sót Tested/QAT/STG/Next, Apply làm mất kết quả/focus mà không thông báo, preview dài bị giới hạn 80px và chưa đồng bộ hàng nhãn. Node assert tái hiện alias bị bỏ sót; test assistantChecks và `git diff --check` đạt. Chi tiết tại [review](docs/COMMENT_REVIEW_2026-12-20.md). Chưa sửa source, chưa kiểm tra UI/browser hoặc Jira thật.

- [x] **Căn hàng Proposal identity and key:** chuẩn hóa input/select 42px, typography/padding và hàng nhãn/control/lỗi; subgrid có fallback, giữ một cột khi vùng nội dung hẹp. Chỉ đổi markup/CSS trong AssistantConfigAdjustments và assistant-review.css. TypeScript và `git diff --check` đạt; chưa kiểm tra trực quan vì thiếu Playwright/Chromium, không chạy test nghiệp vụ/build.

- [x] **Sửa Optional adjustments:** hoàn thành 5 phát hiện review trong source: reset ticket/lịch sử, xóa value override khi đổi loại, preview Auto Config, Value type độc lập, chia nhóm form/reset/badge/lỗi tại trường và focus. Tách component và resolver, giữ storage schema/SQL generator. TypeScript, 4 file test Assistant (7 case regression mới), locale VI/EN và `git diff --check` đạt. Chưa xem UI/browser hoặc Jira thật do thiếu Playwright/Chromium. Chi tiết tại [review và triển khai](docs/ASSISTANT_ADJUSTMENTS_REVIEW_2026-12-20.md).

- [x] **Review Optional adjustments:** ghi nhận 2 vấn đề P1 (override/lịch sử đi theo ticket mới, giá trị Config ẩn vẫn áp dụng trong Auto) và 3 vấn đề P2 về Auto Config, Value type và feedback/layout form. Chi tiết và hướng sửa tại [review](docs/ASSISTANT_ADJUSTMENTS_REVIEW_2026-12-20.md). Node assert đã tái hiện hai trường hợp value/type; `git diff --check` đạt. Chưa sửa ứng dụng, chưa kiểm tra browser hoặc Jira thật.

- [x] **Flag/Config - gợi ý và spacing:** sửa loading bị bật khi query rỗng bằng trạng thái nghỉ riêng; khi ô trống tải tối đa 6 ticket được giao cho người hiện tại, chưa Done, theo `updated DESC`. Gợi ý gần đây nằm trong luồng form để không che nút; tách khoảng cách cài đặt/form/lịch sử và chuẩn hóa khoảng cách nút, mapping, layout hẹp. TypeScript, 3 file test Assistant, khóa locale VI/EN và `git diff --check` đạt. Chưa xem UI/screenshot vì thiếu Playwright/Chromium; chưa xác minh Jira thật, không build extension.

- [x] **Bug Root Cause:** bộ quy tắc cục bộ xét đúng thứ tự 11 mục và giữ nguyên nhóm tiếp nhận. Có thể mở từ AI Assistant hoặc bước Bug → Code Review có trường chọn đơn tương ứng. Chỉ điền form khi người dùng áp dụng. Hai loại cần FS hỗ trợ soạn bình luận và kiểm tra link đã đăng trước khi chuyển trạng thái.
- [x] **AI Assistant** cục bộ áp dụng quy tắc Flag/Config từ Nex Dev Assistant v0.3.0: sinh hai file ON/OFF cho flag hoặc một file cho config theo quy ước key, môi trường, ticket và tên file của extension cũ; sao chép SQL hoặc PowerShell, không tự chạy. Loại ticket không còn được suy ra khi `Type` mâu thuẫn với `Flag key`/`Config key`. Có lịch sử cục bộ tối đa 50 mục, nạp để sửa/tạo lại hoặc xóa; cài đặt procedure, môi trường và ánh xạ Dev Team → scope được lưu theo site/tài khoản. Gợi ý ticket tìm Jira theo summary hoặc mã đầy đủ, đồng thời hỗ trợ danh sách đã tải khi offline. `./node_modules/.bin/tsc --noEmit`, 3 file test AI Assistant và kiểm tra khóa locale VI/EN đạt. Review Comment không thay đổi luồng đăng hoặc quyền xem.

- [x] Tinh gọn trang chào chưa kết nối theo phản hồi: bỏ đoạn giới thiệu/phần lợi ích dài, mở rộng vùng nội dung từ 1230 lên 1500px, nới cột hero và rút gọn tiêu đề/mô tả song ngữ.
- [x] Ghi đè giới hạn `main` dùng chung (820px, padding/margin tự động) ngay trên `.welcome-shell`; trang chào dùng toàn chiều rộng khả dụng để tránh tiêu đề tiếng Việt vỡ thành từng từ.
- [x] Dựng lại màn hình chưa kết nối với hero/CTA chính, bản xem trước Worklog minh họa, ba lợi ích và tùy chọn giao diện ở header; modal kết nối chỉ mở khi bấm CTA hoặc tiếp tục OAuth callback.
- [x] Tinh gọn sidebar/header: bỏ brand caption; thu gọn ẩn nút collapse và bấm logo để mở rộng; chuyển Manual/3s/5s vào Settings; nút cờ chuyển VI/EN ngay; nút tài khoản Jira giữ icon cloud và hiện tên/site rõ hơn.
- [x] Header dùng asset cờ Việt Nam/Hoa Kỳ từ `public/assets/flag-vn.svg` và `public/assets/flag-us.svg` để thể hiện ngôn ngữ hiện hành; nút vẫn đổi ngôn ngữ bằng một lần bấm.
- [x] Rà lại Dashboard: nút thu/mở chỉ còn biểu tượng ở góc phải trên của sidebar; accessible name đổi theo hành động, chế độ được lưu và phục hồi sau reload. Sidebar hẹp tiếp tục dùng điều hướng ngang.
- [x] Khung Dashboard dùng chung web/extension: sidebar Chi tiết/Chỉ biểu tượng, header gọn, vùng nội dung rộng và điều hướng ngang khi viewport hiệu dụng hẹp.
- [x] Settings VI/EN: zoom 75–150%, mật độ, chiều rộng nội dung, theme/ngôn ngữ và giảm chuyển động; tùy chọn lưu riêng, có validation và đặt lại bố cục không xóa dữ liệu nghiệp vụ.
- [x] Bản dịch `en` dùng English (United States): chính tả/cách ghép từ kiểu Mỹ, `lang` trang là `en-US` để định dạng ngày và hỗ trợ công nghệ trợ năng nhận đúng biến thể.
- [x] Báo cáo nâng cao: forecast sprint theo estimate/worklog team và ngày sprint Jira; đối chiếu snapshot worklog chỉ đọc; bảng aging cho ticket quá hạn/cũ/bị chặn/chưa giao. Trang điều hướng lưu theo site/tài khoản và phục hồi sau reload.
- [x] Calendar chuẩn hóa tọa độ chọn/kéo theo kích thước hiển thị khi zoom và hủy thao tác kéo nếu zoom thay đổi; dialog giới hạn theo viewport sau zoom.
- [x] Capacity Planner: People, Heatmap, Schedule; giờ làm/ngày nghỉ từng người, bộ lọc chung, cảnh báo quá tải, fit, phân bổ nhiều ngày, kéo chuyển thẻ, Unplanned và mốc kế hoạch thủ công.
- [x] Đối chiếu giao diện Capacity với ảnh mẫu: People đổi từ thẻ hai cột sang hàng toàn chiều rộng, KPI gọn thành dải, responsive giữ bố cục dễ đọc.
- [x] Chuẩn hóa input, select, textarea và checkbox Capacity: kích thước/nhãn/căn lề nhất quán, màu theo theme, focus state rõ và lưới responsive.
- [x] Bỏ section heading dư ở Capacity; chuyển JQL và filter ticket ít dùng vào nhóm nâng cao thu gọn, giữ hàng filter chính gọn.
- [x] Thêm chevron xoay mở/đóng cho bộ lọc nâng cao, nới khoảng cách thanh view với header 5px, làm rõ dropdown Team/nhóm lọc cả thành viên chưa có ticket trong project hiện chọn.
- [x] Mặc định chọn team cục bộ của user Jira nếu accountId có trong roster; avatar Jira hiển thị theo từng thành viên Capacity, fallback chữ cái đầu khi không có ảnh.
- [x] Bỏ section heading khỏi các trang làm việc; chuyển thao tác trang lên topbar và mô tả ngắn vào popover icon info. Thêm toggle sáng/tối cạnh nút ngôn ngữ.
- [x] Thêm 5px khoảng đệm đầu nội dung Dashboard dưới header để tránh sát topbar sau khi bỏ section heading.
- [x] Capacity: lưu tối đa 50 bộ lọc theo site/tài khoản; gợi ý phân bổ theo capacity còn trống có preview/xác nhận; tìm Jira Groups và nhập roster active vào team cục bộ sau khi xem trước.
- [x] Tìm ticket: dựng JQL từ project, assignee, status, loại ticket và summary; xem trước, chạy và lưu tối đa 30 bộ lọc theo site/tài khoản.
- [x] Calendar dùng lưới ba cột cho chuyển chế độ xem, tách khỏi lưới bốn cột của điều hướng modal ticket; input/select bộ lọc JQL theo style control chung.
- [x] Kết quả Issues hiển thị project, assignee/avatar, nhãn, hạn và lần cập nhật, cùng thời lượng dự kiến/đã ghi/còn lại khi Jira có dữ liệu; CSV vẫn hoạt động với trường tùy chọn vắng mặt.
- [x] Toast có biến thể theo mức độ, tự đóng theo thời hạn khác nhau, giữ lỗi đến khi đóng, tạm dừng khi focus/hover, gộp lặp và xếp hàng có giới hạn; thông báo worklog có CTA Bảng giờ, hỗ trợ ARIA, song ngữ và safe area.
- [x] Worklog: chọn ghi chú gần đây theo project hoặc lưu/xóa mẫu có tên; mẫu chỉ điền vào editor và lưu cục bộ theo site/tài khoản.
- [x] Capacity: đối chiếu worklog thực tế với allocation theo người/ticket trong tuần (tối đa 100 issue); dữ liệu dự kiến vẫn tách khỏi worklog.
- [x] Capacity: cấu hình các status Jira được xem là Dev Delivered, áp dụng trên ba màn hình và lưu cùng bản sao kế hoạch.
- [x] Capacity: chia sẻ roster, giờ làm, nghỉ, mốc và mapping Dev Delivered qua issue property trên ticket neo; tải về có bước xem trước/áp dụng, publish có xác nhận và revision check.
- [x] Capacity API dùng chung web/extension: metadata Jira theo JQL, phân trang, accountId thành viên, lưu allocation bằng issue property với kiểm tra revision, xác nhận sync và xử lý lỗi từng ticket.
- [x] Lưu kế hoạch capacity theo site/tài khoản, cache metadata, xuất/nhập bản sao có validation, chặn ghi tab cũ và xác nhận thay dữ liệu.
- [x] Kiểm tra TypeScript, 8 test nghiệp vụ/API mock và luồng trình duyệt desktop/mobile cho Capacity Planner. Chưa build hoặc ghi lên Jira thật trong task này.
- [x] Modal có hàng tiêu đề cố định, phần nội dung cuộn riêng; chi tiết ticket co giãn trên màn hình hẹp.
- [x] Workflow Jira hỗ trợ trường bắt buộc dạng ngày, ngày giờ, số, văn bản, văn bản nhiều dòng và lựa chọn đơn khi metadata trả về dạng được hỗ trợ.
- [x] Chi tiết ticket giữ cấu trúc ADF cho mô tả/bình luận và render format Jira an toàn; modal rộng hơn, các vùng nội dung co giãn/cuộn để giảm chồng lấn.
- [x] Tinh gọn đầu modal ticket: header dùng key ngắn, summary hiển thị một lần, trạng thái/project/link Jira được gom thành hàng ngữ cảnh có wrap.
- [x] Bình luận mới có thể dùng quyền mặc định hoặc giới hạn theo nhóm Jira/vai trò dự án. Giao diện hiển thị giới hạn của bình luận cũ nếu Jira trả về metadata này.
- [x] Bình luận tải theo từng trang 20 mục, hiển thị số đã tải/tổng số và có nút tải tiếp.
- [x] Time reports dùng lưới responsive; bảng/biểu đồ dài cuộn trong khung riêng, thiết lập và công cụ phụ được thu gọn để giảm chiều dài trang.
- [x] Chuẩn hóa CSS trong **Thiết lập và công cụ báo cáo bổ sung**: nút/input/select có kích thước và focus state nhất quán, checkbox căn giữa theo nhãn; màu nền, viền và chữ dùng token theme sáng/tối.
- [x] README và file này mô tả hành vi hiện tại cùng các giới hạn.

- [x] Daily Review: chọn ngày/JQL team, xem ticket cập nhật gần đây, phân bổ Capacity của ngày và ghi chú họp cục bộ. Gỡ ràng buộc chỉ người được giao mới được ghi ticket/worklog/Capacity; quyền Jira và giới hạn tác giả worklog vẫn áp dụng.

Rà soát Capacity ngày 2026-12-19 ghi nhận các vấn đề về phạm vi KPI, filter/catalog, nguồn Unplanned, gợi ý xếp lịch và đồng bộ. Chi tiết và thứ tự xử lý tại [docs/CAPACITY_REVIEW_2026-12-19.md](docs/CAPACITY_REVIEW_2026-12-19.md). Đây là phân tích source, chưa sửa hành vi hoặc xác nhận với Jira thật.

- [x] Tách People, Work, Heatmap và Schedule thành bốn mục điều hướng chính, dùng chung state Capacity khi chuyển giữa các mục.
- [x] Gom People, Work, Heatmap và Schedule thành bốn tab trong cùng trang Capacity Plan, mỗi lần chỉ hiển thị một view. Sidebar còn một mục; các trang Capacity cũ đã lưu tự chuyển về Capacity Plan và trang Weekly Planning cũ chuyển sang chỉ số mới.
- [x] Kiểm tra thay đổi điều hướng: `npx tsc --noEmit` và `git diff --check` đạt; không chạy test/build. Chưa kiểm tra UI trên extension hoặc Jira thật.
- [x] Sửa UI Dev Team theo `UI-incorrect.png`: thay grid tự lấp cột bằng hàng co giãn; giới hạn độ rộng trường trên desktop, xếp dọc trên viewport hẹp; đưa hint xuống dưới để nút thẳng hàng với input. `npx tsc --noEmit`, `git diff --check` và parse locale VI/EN đạt; không chạy test/build, chưa xác minh trên extension/Jira thật.
- [x] Dev Team Jira: nhận diện Team field chuẩn theo schema bên cạnh custom field `Dev Team`, có thao tác tải lại lựa chọn từ Jira; Team field lọc bằng UUID/toán tử chính xác. Nguyên nhân: extension đã cho phép `/field` và `/search/jql`; dropdown chỉ là mẫu tối đa 500 ticket được giao, không phải directory đầy đủ. `npx tsc --noEmit`, `git diff --check` và parse locale capacity/ticket VI/EN đạt; không chạy test/build, chưa xác minh Jira thật.
- [x] Rà CSS Daily Review/Weekly Planning: đổi text phụ sang token `--text-muted` để đúng theme tối; chuẩn hóa margin/chiều rộng control; cho tiêu đề ticket dài xuống dòng; chuyển danh sách và form nhanh Weekly sang container query theo chiều rộng vùng nội dung; khôi phục padding 16px cho card (14px trên vùng hẹp) vì override toàn cục đã đặt padding về 0. Vite trả trang và CSS HTTP 200; `git diff --check` đạt. Chưa có Playwright/Chromium để xem screenshot; không chạy test hoặc build.
- [x] Rà soát Capacity: KPI tải toàn bộ theo người, view Theo ticket, trạng thái catalog/JQL và đồng bộ rõ trên thanh chính, JQL Planning gồm ticket chưa giao, gợi ý giữ assignee mặc định, đối chiếu thêm ticket chưa có allocation trong catalog. Xem contract và giới hạn ở `docs/CAPACITY_PLANNER.md`.

Rà soát riêng bộ lọc Capacity ngày 2026-12-19: các lớp JQL/Dev Team, ticket, người và tuần chưa có contract thống nhất giữa Work, Unplanned, đối chiếu và các KPI. Phát hiện, bằng chứng và thứ tự sửa tại [docs/CAPACITY_FILTER_REVIEW_2026-12-19.md](docs/CAPACITY_FILTER_REVIEW_2026-12-19.md). Lượt này chỉ phân tích source, không đổi hành vi.

- [x] Bộ lọc Capacity dùng chung phạm vi người/ticket cho Work, Unplanned, Schedule và đối chiếu; chọn rõ ticket chưa giao, trạng thái ba mức, lưu tuần trong preset, ghi nguồn/thời điểm catalog và cảnh báo khi chưa tải đầy đủ.

- [x] Hoàn thiện tiếp review Capacity: nhãn nhóm filter, preset Việc của tôi, cảnh báo nguồn chưa tải, tách ticket lên lịch trễ khỏi Unplanned và đặt Unplanned cạnh Schedule ở màn hình rộng.

- [x] Sửa Dev Team Capacity: tìm trên ticket được giao ở mọi trạng thái (tối đa 500), xử lý trường trùng tên, cho chọn field/team theo tên và không tự chọn khi kết quả mơ hồ hoặc bị cắt.

- [x] Weekly Planning: tổng hợp capacity/giờ phân bổ/rủi ro theo tuần và nhóm, danh sách ticket cần quyết định, xếp nhanh allocation trong sức chứa ngày, ghi chú họp cục bộ; dùng chung tuần/nhóm với Capacity và mở nhanh Work/Schedule. Không tạo worklog hoặc tự ghi Jira.
- [x] Hướng dẫn theo màn hình: nút **Hướng dẫn** mở modal Tổng quan/Các bước/Lưu ý cho 13 mục điều hướng và màn hình chào, kể cả bố cục hẹp. Nội dung Việt/Anh theo ngôn ngữ hiện tại, modal đóng bằng Escape và trả focus về nút mở.
- [x] Khắc phục năm phát hiện trong [rà soát tính năng 2026-12-19](docs/FEATURE_REVIEW_2026-12-19.md): nối UI tải/xem trước/áp dụng/phát hành shared calendar Capacity; Daily Review giữ allocation ngoài catalog và kiểm tra cache; Weekly Planning tách giờ phân bổ của nhóm khác; JQL Daily Review xử lý `ORDER BY`. API shared calendar tiếp tục kiểm tra revision trước ghi. TypeScript, 10/10 file test Node, khóa VI/EN và `git diff --check` đạt; chưa build hoặc kiểm tra UI/Jira thật.

## Cần làm tiếp

- [ ] Kiểm tra UI sau khi người dùng build/reload extension: tải/áp dụng/phát hành shared calendar trên Jira thật, cache Capacity thiếu/hỏng trong Daily Review, Weekly Planning nhiều nhóm và JQL Daily Review có `ORDER BY`. Test Node dùng mock không xác nhận quyền hoặc dữ liệu Jira thật.

- [x] Cập nhật nhãn trong `tests/capacity-ui.mjs` theo giao diện hiện tại (`Capacity Plan`, `Load Jira scope`, `People & availability`); harness chạy lại từ 2026-12-23.

- [ ] Tiếp tục refactor theo [rà soát khả năng bảo trì 2026-12-19](docs/MAINTAINABILITY_REVIEW_2026-12-19.md). Đã tách primitive, component dùng chung, view/selector và các dialog Capacity, phần Worklog/Issues/Timesheet, Ticket Details và Weekly Planning; `components.tsx` còn re-export. Modal duyệt nháp/xác nhận xóa Worklog đã tách khỏi `main.tsx`. Còn filter và Jira/sync/xung đột Capacity; điều phối session/worklog/header; workflow Ticket Details; CSS và kiểm tra UI. Bước này TypeScript và `git diff --check` đạt; không chạy test hay build. Chưa kiểm tra UI hoặc Jira thật.

- [ ] Kiểm tra Weekly Planning trên Chrome/extension với catalog Jira thật, nhiều nhóm, tuần cũ và catalog bị giới hạn.

- [ ] Kiểm tra Dev Team trên Jira thật: field ID/schema, ticket đã Done, trường trùng tên, quyền xem và JQL sau khi chọn team.

- [ ] Xác định nguồn vai trò/kỹ năng của thành viên trước khi gợi ý phân công theo chuyên môn; hiện mới ưu tiên assignee. Xác minh JQL và quyền Jira nếu cần tìm worklog ngoài catalog đang tải.

- [ ] Kiểm tra trực quan các luồng bộ lọc Capacity trên extension và Jira thật, gồm filter lưu khác JQL, Dev Team tự nhận diện, ticket chưa giao, trạng thái Done, backup và đối chiếu >100 ticket.

- [ ] Xác minh trực quan Capacity mới với dữ liệu nhiều ticket/người trên extension; kiểm tra phạm vi KPI, bảng Theo ticket, bộ lọc lưu và preview gợi ý. Chưa thử Jira thật.

- Xác nhận trên Jira thật rằng workflow của project trả đúng tên trường **Bug Root Cause**, tên trạng thái đích và danh sách lựa chọn; xác nhận quyền bình luận và validator riêng của project. Không tự cấu hình Jira.
- **AI Assistant:** đã có provider và các luồng soạn thảo có xem trước/xác nhận. Còn cần kiểm tra UI, provider/Jira thật và bản extension đóng gói cho các luồng mới; xem [AI Workspaces](docs/AI_WORKSPACES.md).
- Ảnh Review Comment tham chiếu có ngữ cảnh bổ sung và sáu preset giọng văn để AI rà ngữ pháp, giọng điệu và độ rõ ràng. Đã có checklist/định dạng cục bộ và rà tiếng Anh bằng AI; chưa triển khai sáu preset giọng văn của ảnh tham chiếu.

- [ ] Gợi ý metadata Jira theo ngữ cảnh chưa triển khai; cần xác minh API, quyền và luồng web/extension trước khi bổ sung.

- [ ] Người dùng tự build/reload extension để nhận Dashboard mới và xác nhận trên hồ sơ Chrome/Jira thực tế. Các kiểm tra Dashboard phiên này chạy trên source qua Vite với API giả lập; chưa xác minh bản đóng gói extension hoặc kết nối Jira thật.
- [ ] Người dùng build/reload extension mới, khởi động lại backend nếu chạy web và xác nhận quyền issue property trên Jira thật. Kiểm tra với project thực tế có metadata/permission riêng.
- [ ] Reload extension và xác nhận cả 5 tính năng trên Chrome/Jira thật; riêng capacity cần thử permission đọc worklog và xem/sửa issue property trên ticket neo.
- [ ] Cân nhắc backend khóa giao dịch nếu cần đảm bảo ghi đồng thời nhiều người; Jira issue property hiện chỉ có kiểm tra revision trước/sau, không có compare-and-swap.
- [ ] Người dùng build/reload extension và kiểm tra trực quan Time reports trên Chrome ở màn hình rộng, tablet và điện thoại; đặc biệt kiểm tra bảng nhiều dòng và mục **Thiết lập và công cụ báo cáo bổ sung** sau chỉnh CSS.
- [ ] Kiểm tra toast trên desktop/mobile, theme sáng/tối và bàn phím/trình đọc màn hình; xác nhận pause/resume, queue ưu tiên, CTA Bảng giờ và safe area trên Calendar.
- [ ] Cấp `read:sprint:jira-software` cho Jira OAuth và xác nhận forecast với board/sprint thật; scope mới cần cấp quyền lại cho app OAuth đã duyệt trước đó. Xác nhận tải worklog team cần quyền đọc worklog và aging cần quyền Browse project.
- [ ] Kiểm tra trực quan modal trên Chrome ở màn hình hẹp và với ticket có nội dung dài.
- [ ] Kiểm tra workflow có trường nhiều dòng và bình luận giới hạn quyền trên một project Jira có quyền phù hợp. Build không xác minh metadata workflow hay quyền riêng của site.
- [ ] Cân nhắc tải danh sách nhóm/vai trò từ Jira để thay ô nhập tên tự do. Hiện Jira sẽ kiểm tra tên nhóm/vai trò khi gửi bình luận.
- [ ] Chỉ bổ sung loại trường workflow khác khi có nhu cầu thực tế, ví dụ multi-select, user picker, cascading select hoặc custom field riêng.

## Chưa hỗ trợ / ngoài phạm vi hiện tại

- Capacity không khóa giao dịch nhiều người trên Jira; phát hiện revision trước/sau ghi vẫn có khoảng race GET/PUT. Roster/calendar chia sẻ qua issue property cần người khác có quyền xem ticket neo; allocation vẫn lưu theo ticket riêng. Không tự đọc custom field QAT/UAT; mốc vẫn nhập thủ công. Xem contract chi tiết trong `docs/CAPACITY_PLANNER.md`.
- Ứng dụng không sao chép mọi trình sửa trường và màn hình workflow của Jira. Chỉ các dạng metadata nêu trên được xử lý; trường bắt buộc khác vẫn cần hoàn tất trong Jira.
- Tùy chọn giới hạn bình luận không tự tải danh sách nhóm/vai trò. Cần nhập đúng tên Jira và có quyền tương ứng.
- Lịch sử bình luận tải theo yêu cầu, mỗi lần 20 mục, để tránh tải toàn bộ lịch sử không giới hạn khi mở ticket.
- Nếu Jira không xác nhận lần tạo worklog và chưa tìm thấy dấu của bản nháp, ứng dụng không gửi lại lệnh tạo. Lần gửi lại cùng nháp chỉ kiểm tra Jira. Dấu gửi lưu theo hồ sơ trình duyệt và không còn nếu xóa dữ liệu site.

### Daily Review và quyền ghi ticket - 2026-12-19

- `node --test tests/assigneeWrites.test.ts tests/capacity.test.ts`: đạt 2/2 file test (11 test).
- `tsc --noEmit`: chưa chạy vì môi trường không có `node_modules` hoặc `tsc` toàn cục; không chạy build theo hướng dẫn repo.
- `git diff --check`: đạt. Chưa kiểm tra giao diện trên Chrome hoặc kết nối Jira thật.

### Capacity review và cải thiện luồng planning - 2026-12-19

- `node tests/capacity.test.ts`: đạt 11/11; `node --test tests/capacity.test.ts tests/assigneeWrites.test.ts`: đạt.
- `git diff --check`: đạt. Chưa chạy `tsc --noEmit` vì môi trường không có `node_modules` hoặc `tsc` toàn cục.
- Đã tách bốn màn hình Capacity thành mục điều hướng riêng; `node --test tests/capacity.test.ts` đạt và `git diff --check` đạt. Chưa build web/extension, chưa kiểm tra UI trên trình duyệt hoặc kết nối Jira thật. Người dùng tự build/reload extension.

### Bộ lọc Capacity thống nhất - 2026-12-19

- `node tests/capacity.test.ts`: 12/12 đạt, gồm trường hợp assignee, người đã nhận allocation và ticket chưa giao.
- `node tests/jqlBuilder.test.ts`: 2/2 đạt; khóa locale Capacity VI/EN đều có đầy đủ; `git diff --check`: đạt.
- Chưa chạy TypeScript vì môi trường không có `node_modules` hoặc `tsc` toàn cục; chưa build extension, kiểm tra UI hoặc Jira thật.

### Sửa tự nhận diện Dev Team - 2026-12-19

- `node tests/capacity.test.ts`: 13/13 đạt, gồm ticket đã Done, phân trang và trường trùng tên; `node tests/jqlBuilder.test.ts`: 2/2 đạt.
- `git diff --check`: đạt. Chưa có `node_modules`/`tsc` trong môi trường nên chưa type-check hoặc build; chưa thử trên Jira thật.

### Weekly Planning - 2026-12-19

- `node --test tests/weeklyPlanning.test.ts tests/capacity.test.ts tests/jqlBuilder.test.ts`: đạt; hai ca Weekly Planning gồm capacity, quá tải, thiếu phân bổ, lịch sau hạn và xếp nhanh trong sức chứa ngày.
- `./node_modules/.bin/tsc --noEmit` và `git diff --check`: đạt. Chưa kiểm tra Weekly Planning trên UI hoặc Jira thật; không chạy build extension theo quy ước repo.

### Hướng dẫn theo màn hình - 2026-12-19

- Giữ popover tóm tắt ở biểu tượng `i`; thêm biểu tượng tài liệu mở modal hướng dẫn có cấu trúc cho từng mục điều hướng và màn hình chào. Nội dung nằm trong `src/locales/{vi,en}/guide.json`.
- `./node_modules/.bin/tsc --noEmit`, đối chiếu khóa bản dịch và `git diff --check`: đạt. Chưa kiểm tra modal trên trình duyệt hoặc Jira thật; không chạy build extension theo quy ước repo.
- Sửa CSS bố cục hẹp đang ẩn cả `span` chứa nút `i`; giới hạn ẩn vào nhãn Workspace. Nút mở tài liệu có nhãn chữ và chiều rộng tự động để dễ thấy. TypeScript, đối chiếu khóa VI/EN và `git diff --check` đạt; chưa kiểm tra giao diện trực tiếp trên trình duyệt, chưa build extension.

### Tách tải màn hình - 2026-12-19

- Báo cáo, Capacity Planner, AI Assistant và chi tiết ticket được tải khi mở lần đầu qua `React.lazy`/`Suspense`; AI Assistant vẫn giữ trạng thái khi rời rồi quay lại tab sau lần mở đầu tiên. Mục đích là giảm kích thước chunk khởi động đang bị Vite cảnh báo trên bản build cũ (~613 KB).
- `./node_modules/.bin/tsc --noEmit` và `git diff --check`: đạt. Chưa chạy build web/extension theo quy ước repo nên chưa xác nhận kích thước chunk mới hoặc hết cảnh báo. Cảnh báo `MODULE_LEVEL_DIRECTIVE` xuất phát từ `lucide-react/dist/esm/Icon.mjs` trong dependencies; chưa thay đổi dependency hoặc xác nhận bằng build mới.
- Log người dùng cung cấp vẫn có cảnh báo chunk minify vượt 500 kB và `MODULE_LEVEL_DIRECTIVE` ở cả `Icon.mjs` lẫn `context.mjs` của `lucide-react`. Đoạn log chưa cho biết mode build, tên/kích thước chunk cụ thể hay exit code. Đã ghi cách phòng tái diễn và cách kiểm tra trong [AGENTS.md](AGENTS.md#bài-học-cần-giữ-learnings); không thay đổi mã nguồn, cấu hình build hay dependency trong lần ghi nhận này.

### Sửa cảnh báo build Vite/Rolldown - 2026-12-20

- Đo bundle trước sửa bằng Vite với `build.write: false`: entry của cả hai mode là 521,45 kB sau minify. Calendar, Daily Review và Weekly Planning nay dùng `React.lazy`/`Suspense` và tải JS/CSS khi mở màn hình, giảm entry còn 491,33 kB mà không nâng ngưỡng cảnh báo.
- [Cấu hình Vite](vite.config.mjs) bỏ `"use client"` trong mã đưa vào bundler, chỉ với hai module Lucide có cảnh báo và chỉ lúc build. Bản web và extension đều là app React phía client, không dùng React Server Components. Không sửa dependency, không lọc cảnh báo chung.
- `vite build --outDir <thư mục tạm> --emptyOutDir --manifest` ở mode mặc định và thêm `--mode extension`: đều đạt, không còn hai cảnh báo. `tsc --noEmit`, 9 test trong `calendarData`, `dailyReviewData`, `weeklyPlanning` và `git diff --check`: đạt. Bản web đã đóng gói được mở qua Vite Preview với API giả lập: ba chunk không tải lúc vào Worklog, tải khi mở từng màn hình; tải lại khi đang ở Weekly Planning vẫn vào đúng màn hình. Không đóng gói/reload Chrome extension hoặc xác minh với Jira thật.

## Kiểm tra đã chạy

- Calendar: ô **Tìm ticket hoặc ghi chú** dùng chung combobox gợi ý với AI Assistant, lấy tối đa 6 ticket từ worklog tuần đã tải theo trạng thái lọc. Chọn gợi ý lọc đúng mã; nhập từ khóa vẫn lọc mã, tiêu đề và ghi chú hoàn toàn cục bộ. TypeScript, `node --test tests/calendarData.test.ts` (4/4), khóa locale VI/EN và `git diff --check` đạt; Chrome với API giả lập xác nhận chọn bằng chuột/bàn phím, không khớp nhầm mã có cùng tiền tố, lọc ghi chú và xóa từ khóa. Đã xem giao diện ở 1440 px (EN/sáng) và 390 px (VI/tối, zoom 150%). Chưa build extension hoặc kiểm tra Jira thật.
- Bug Triage: chọn gợi ý sẽ tự tải chi tiết; nhập mã thủ công hoặc thử lại vẫn dùng **Tải ticket**. Ô **Quy tắc cần kiểm tra** có khoảng đệm và cỡ chữ đồng bộ với form. TypeScript và `git diff --check` đạt; Chrome với API giả lập xác nhận tải tự động khi chọn bằng chuột/bàn phím và tải thủ công. Đã xem ảnh focus/không tràn ở 1440 px (EN/sáng) và 390 px (VI/tối, zoom 150%). Chưa build extension hoặc kiểm tra Jira thật.
- Gợi ý ticket trong Bug Triage: dùng chung bộ chọn với Flag/Config để xem ticket gần đây và tìm theo tiêu đề hoặc mã; chọn gợi ý chỉ điền mã, vẫn cần bấm **Tải ticket**. `./node_modules/.bin/tsc --noEmit` và `git diff --check` đạt. Chrome với API giả lập xác nhận gợi ý gần đây, tìm theo tiêu đề, chọn bằng bàn phím, tải chi tiết và không ghi Jira; đã xem ảnh ở 1440 px (EN/sáng) và 390 px (VI/tối, zoom 150%). Chưa build extension hoặc kiểm tra Jira thật.
- Flag/Config: ưu tiên key hoặc tên khai báo trong ticket; bỏ fallback biến cả summary thành key. Chỉ suy ra cụm tên khi nhận diện được, giữ ngữ cảnh trong mô tả SQL và không sinh SQL khi tên mơ hồ. `tsc --noEmit`, chẩn đoán VS Code, `git diff --check` và 25 test Node đạt. Chrome headless ở 390 px với Jira giả lập xác nhận key ngắn cho cả flag/config, không sinh SQL khi tên không rõ, và vẫn tạo được khi người dùng điền tên. Chưa build extension hoặc kiểm tra Jira/DB thật.
- Bug Root Cause: `tsc --noEmit`, `git diff --check`, chẩn đoán VS Code và 28 test Node đạt; 5 test mới bao phủ 11 quy tắc, thứ tự, bằng chứng chưa đủ hoặc mâu thuẫn, nội dung ADF/tiếng Việt, ánh xạ trường và URL FS. Chrome headless với API Jira giả lập xác nhận lựa chọn chỉ được điền khi bấm áp dụng, ID Jira được gửi đúng, bình luận FS gửi riêng và không gửi lại khi thử lại bước chuyển; bước chuyển khác không đổi. AI Assistant được kiểm tra ở 390 px, tiếng Việt, nền tối và zoom 150%, không tràn ngang. Chưa build hoặc kiểm tra trên Jira thật.
- Dev Team và giới hạn cập nhật: bộ lọc Công việc tạo JQL theo trường Jira; Capacity tự chọn và áp dụng khi xác định một team từ danh sách ticket mở của tài khoản, không tự ghi hoặc nhập allocation. Luồng ghi dùng chung kiểm tra assignee hiện tại trước khi cập nhật trường, trạng thái, bình luận, worklog và Capacity property. Chrome giả lập ở 390 px đã kiểm tra tự lọc, xóa bộ lọc, JQL và modal chỉ đọc. Sau khi tích hợp với `main`, TypeScript, chẩn đoán VS Code, `git diff --check` và 35 test Node trong workspace đều đạt. Chưa build extension hoặc kiểm tra Jira thật; phép kiểm tra assignee và ghi là hai yêu cầu, không thay thế quyền cập nhật của Jira.
- Đã sửa bốn lỗi phát hiện khi rà soát: chống gửi trùng worklog bằng dấu trên Jira và lịch sử lần gửi cục bộ; cứu dữ liệu worklog còn đọc được và sao lưu dữ liệu hỏng trước lần lưu tiếp theo; bỏ phản hồi sprint cũ sau khi đặt lại; cho phép ảnh Jira từ các miền Atlassian quy định trong CSP bản web. `tsc --noEmit`, `git diff --check`, chẩn đoán các tệp TypeScript đã sửa và 23 test Node đạt (gồm 4 test hồi quy worklog). Chrome headless dùng Jira giả lập đã kiểm tra Dashboard khi dữ liệu hỏng, sao lưu dữ liệu, giữ nháp khi gửi trực tiếp từ Calendar, đối chiếu thay vì gửi lần hai sau reload và reset sprint khi phản hồi đến muộn. Đã kiểm tra header CSP trên máy chủ web cục bộ. Chưa build web/extension và chưa kiểm tra trên Jira thật; còn cần xác nhận Jira trả về dấu worklog khi đối chiếu và ảnh hồ sơ tải được với tài khoản thật.
- Flag/Config có luồng chọn ticket Jira rồi tạo đề xuất: đọc detail (tiêu đề, mô tả ADF, nhãn), suy ra theo rule cục bộ, giữ phần chỉnh tay tùy chọn. Không tự đặt scope/giá trị Config nếu thiếu dữ liệu, không ghi Jira/DB. TypeScript, `git diff --check` và 19 test Node đạt; Chrome headless 390 px với Jira giả lập xác nhận ticket hiện tại tự điền, sinh ON/OFF, sinh CONFIG giá trị 0 và không sinh SQL khi thiếu giá trị. Chưa build extension hoặc thử Jira thật.
- Rà soát dự án: Chrome headless đã mở cả tám mục điều hướng ở 1440 px/100% và 390 px/150% với API giả lập, không lỗi JS hoặc cuộn ngoài Dashboard. Bốn lỗi phát hiện khi rà soát đã sửa và kiểm tra ở lượt tiếp theo như ghi ở trên.

- AI Assistant: tăng khoảng cách giữa các nhóm nhập/nút thao tác, tách khối SQL và nút sao chép, xếp form một cột khi vùng nội dung hẹp. Chrome headless với Jira giả lập đã đo khoảng cách ở 1440 px/100% và 390 px/150% cho Flag/Config và Review Comment; không tràn ngang. `tsc --noEmit`, `git diff --check` và chẩn đoán CSS đạt. Chưa build extension hoặc thử Jira thật.

- Đã đọc luồng Flag/Config trong sidepanel và hai file SQL mẫu của Nex Dev Assistant v0.3.0. `tsc --noEmit`, `git diff --check` và 5 test Node đạt. Chrome headless qua Vite xác nhận kết quả ON/OFF khớp cả hai file mẫu khi chọn cùng procedure, sao chép lệnh tạo file, CONFIG giữ số 0, tiếng Việt ở 390 px và không phát sinh yêu cầu ghi Jira. Vẫn dùng đầu vào do người dùng xác nhận, không nối provider AI của extension cũ, không chạy SQL/PowerShell và chưa build extension.

- Đối chiếu ba ảnh mới trong [src/images](src/images/): Flag / Config là luồng sinh proposal theo rule, nhiều đích DEV-ENV/QAT-ENV/STG-ENV/IW/PSG. Đã thay màn diff; lấy mẫu key feature flag từ ảnh và để quy tắc Config/chữ ký procedure cho người dùng cung cấp, vì ảnh không cho thấy đầy đủ. Năm test Node, TypeScript và `git diff --check` đạt. Chrome headless qua Vite với dữ liệu giả lập đã kiểm tra hai loại, chọn đích, CALL tham số hóa, sao chép, mẫu thiếu tham số, Review Comment còn hoạt động và giao diện VI 390 px; không có yêu cầu ghi Jira. Chưa build extension hoặc thao tác Jira/DB thật.

- AI Assistant: TypeScript và `git diff --check` đạt; 17 test Node (5 test mới cho review, 12 test Capacity và tùy chọn giao diện) đạt. Chrome headless qua Vite với Jira giả lập đã kiểm tra diff, key trùng, môi trường chưa kiểm tra, sao chép, áp dụng định dạng bản nháp, giữ nhóm xem bình luận, không gửi yêu cầu ghi Jira, khôi phục tab sau reload, tiếng Việt và bố cục 390 px. Chưa build extension hoặc thử trên Jira thật.

- Rà bản `dist-extension` 1.4.0: còn CSS cho Flag/Config, môi trường, Review Comment và kết quả AI nhưng không tìm thấy luồng tương ứng trong bundle JavaScript hoặc mã nguồn. Mở bundle bằng Chrome headless qua HTTP giả lập, không cài extension: xác nhận các mục điều hướng và bốn mục trong chi tiết ticket, không có UI AI; không phát sinh lỗi JavaScript trong luồng kiểm tra. Chưa build hoặc kiểm tra trên Jira thật.

- Topbar Dashboard nằm ngoài vùng cuộn nội dung chính. Rà soát zoom lớn phát hiện `min-height: 100vh` từ CSS cũ làm cả Dashboard cao hơn viewport dù chiều cao đã bù zoom; đã bỏ giới hạn này riêng cho Dashboard và chỉnh nhóm số liệu, nút và ô tìm kiếm co theo màn hình hẹp. Giữ thanh cuộn mảnh khi nội dung thực sự dài, không ẩn cuộn toàn trang để che lỗi.
- Chrome headless qua Vite với API giả lập và xác nhận CSS zoom thực tế: bảy màn hình ở 1024 px/125%, 1440 px/145%, 390 px/150% và 320 px/150% không tràn khung trang; lăn chuột cuộn vùng nội dung, topbar giữ nguyên. TypeScript và `git diff --check` đạt; chưa build extension hoặc thử Jira thật.

- Header và hộp thoại tài khoản Jira dùng chung avatar của phiên đăng nhập, thay thế `jira-account-cloud` và dùng chữ viết tắt khi cần. Chrome headless qua Vite với ảnh/API giả lập kiểm tra ảnh hợp lệ, ảnh lỗi và thiếu ảnh ở cả hai vị trí: đạt. TypeScript và `git diff --check` đạt; chưa build hoặc xác minh ảnh từ Jira thật.

### Rà soát loading toàn ứng dụng

- Nội dung chính Dashboard không còn spinner, skeleton hoặc banner chờ. Icon đồng bộ trên header vẫn quay khi đồng bộ hoặc tìm ticket. Giữ trạng thái nút chờ để tránh gửi lặp; màn hình mở ứng dụng và modal riêng vẫn có chỉ báo tải. `tsc --noEmit` và `git diff --check` đạt; chưa kiểm tra trực quan trên Chrome hoặc build extension.

- Hiện tại đã bỏ toast loading toàn cục để tránh trùng với icon đồng bộ ở header. Giữ skeleton, trạng thái tải tại chỗ và toast thành công/cảnh báo/lỗi. `tsc --noEmit`, `git diff --check` và kiểm tra không còn tham chiếu đến toast loading đều đạt. Chưa build extension hoặc thử Jira thật.

- Thay hộp chờ khóa màn hình bằng toast có icon quay, tự ẩn khi các thao tác kết thúc. Toast không nhận click, không lấy focus và không khóa cuộn; skeleton và nút chống gửi lặp vẫn giữ nguyên. Toast tải nằm ở góc đối diện vùng toast thông thường trong Calendar để tránh che nhau.
- Chrome headless với API giả lập chậm xác nhận chuyển tab trong lúc đồng bộ, gõ tiếp trong lúc tìm, đóng modal ticket khi đang tải, không khóa cuộn và toast tự ẩn. TypeScript, `git diff --check` và chẩn đoán VS Code đạt; chưa build extension hoặc thử Jira thật.

- Loading của phiên, đồng bộ, tìm kiếm, modal ticket, báo cáo, Capacity và các thao tác biểu mẫu/nhập tệp đã nối có một hộp chờ giữa màn hình, dùng chung cho các tác vụ chồng nhau. Hộp chờ khóa chuột, bàn phím và cuộn nền trong lúc tải; skeleton cũ vẫn giữ chỗ phía sau. Stopwatch dùng nền, chữ và nút điều khiển riêng cho theme sáng/tối, không đổi trạng thái bộ đếm.
- Chrome headless với API giả lập chậm: hộp chờ ở giữa, icon quay, chặn click và Esc, modal ticket bên dưới vẫn mở đến khi tải xong; đổi theme trong Settings cập nhật nền và màu chữ Stopwatch. TypeScript và `git diff --check` đạt; chưa build extension hoặc thử Jira thật.

- Skeleton hiển thị ở lần đầu mở, Worklog, Công việc, Bảng giờ, Calendar, Time reports, lần tải Jira chưa có dữ liệu trong Capacity, hộp chọn và Chi tiết ticket. Báo cáo Sprint, đối chiếu và aging có trạng thái chờ riêng. Khi đã có dữ liệu, đồng bộ/tìm lại giữ nội dung và hiện chỉ báo nhỏ; xử lý form và nhập tệp có chỉ báo theo thao tác. Settings và các thao tác đồng bộ tức thì không thêm skeleton.
- Kiểm tra Chrome headless qua Vite với API giả lập phản hồi chậm ở sáu màn hình dữ liệu; xác nhận skeleton có kích thước hiển thị, có animation và biến mất khi tải xong. Kiểm tra thêm modal Chi tiết, tìm kiếm giữ kết quả cũ, picker, lỗi tải tuần và giảm chuyển động ở 390px: đạt. Chưa build extension hay thử kết nối Jira thật.

- Thay khung chờ chung bằng skeleton theo bố cục danh sách ticket, hộp chọn và modal Chi tiết ticket. Lần tải lại khi đã có nội dung vẫn giữ dữ liệu và chỉ hiện chỉ báo nhỏ; skeleton tĩnh khi bật giảm chuyển động. TypeScript, kiểm tra khoảng trắng Git và chẩn đoán VS Code đạt; chưa kiểm tra trực quan trên Chrome, build extension hoặc thử Jira thật.

- Chỉ báo tải dùng chung cho mở ứng dụng, tìm/chọn ticket, tải chi tiết và bình luận, báo cáo và Capacity. Ô Công việc giữ kết quả đang có khi tìm lại, chỉ hiện khung chờ khi chưa có dữ liệu và bỏ qua phản hồi tìm kiếm cũ. Hiệu ứng tôn trọng tùy chọn giảm chuyển động, dùng chuỗi VI/EN sẵn có. `tsc --noEmit` và `git diff --check` đạt; chưa kiểm tra trực quan trên Chrome, build extension hoặc dùng Jira thật.

- Popover thông tin trang Dashboard tự đóng khi rời vùng bằng chuột, chuyển focus, bấm ra ngoài, nhấn Esc hoặc đổi trang. Nút Info vẫn bật/tắt được bằng chuột, bàn phím hoặc chạm. `tsc --noEmit` và `git diff --check` đạt; chưa kiểm tra trực quan hoặc build extension.

- Ô Công việc và hộp chọn ticket có nhãn/hint VI/EN và tối đa sáu gợi ý từ danh sách ticket sẵn có, ưu tiên mã khớp chính xác. Dùng phím mũi tên để chọn, Enter để xác nhận và Esc để đóng. Khi nhập `jql:` trên Jira, gợi ý chuyển sang câu mẫu/bộ lọc đã lưu; chọn chỉ điền truy vấn, không tự chạy. JQL Builder có ví dụ cho project, status và loại ticket. Không thêm API hay quyền. `tsc --noEmit` và `git diff --check` đạt; chưa kiểm tra trên Chrome, build extension hay dùng Jira thật.

### Vùng cuộn modal

- Dùng chung kiểu thanh cuộn mảnh của Chi tiết ticket trên toàn giao diện web/extension, cho cả trang và vùng cuộn lồng nhau; không thay đổi vùng nào được cuộn. `git diff --check -- src/style.css` đạt, VS Code không báo lỗi CSS. Chưa kiểm tra trực quan hoặc build extension.

- Chi tiết ticket có footer riêng ngoài vùng cuộn. Nút bấm giờ, thêm giờ, lưu trường, đổi trạng thái và gửi bình luận hiển thị theo tab đang mở; các nút submit vẫn dùng form gốc và validation native. `tsc --noEmit`, `git diff --check` và VS Code diagnostics đạt; chưa kiểm tra trực quan trên Chrome, build hoặc thao tác Jira thật.

- Tinh chỉnh giao diện: thanh cuộn mảnh, chỉ chiếm chỗ khi cần; danh sách gợi ý trong picker đi theo bố cục modal thay vì bị cắt như overlay. Đồng bộ chevron và trạng thái hover/focus/disabled của select thường, giữ menu native và mũi tên native trong forced colors. Căn lại chevron của nút mở picker và bộ lọc Capacity.
- `tsc --noEmit`, kiểm tra khoảng trắng Git và chẩn đoán VS Code không báo lỗi. Chưa kiểm tra trực quan Chrome, chưa build hoặc dùng Jira thật.

- Thanh cuộn chỉ nằm trong phần nội dung của các modal có hàng nút cuối: kết nối Jira/OAuth/CSV, chỉnh sửa/xóa/duyệt worklog, phân bổ, thành viên, đồng bộ và gợi ý lịch Capacity. Header và footer nằm ngoài vùng cuộn. Footer của form vẫn nằm trong form để giữ hành vi submit và validation.
- `tsc --noEmit`, `git diff --check` và chẩn đoán VS Code cho mã nguồn liên quan đạt. Chưa xác minh trực quan trên Chrome, chưa build extension hoặc thử Jira thật.

- Nút tài khoản trên Dashboard hiển thị avatar từ hồ sơ Jira đang đăng nhập (web và extension); dùng chữ viết tắt nếu thiếu/không tải được ảnh, giữ icon cloud khi chưa kết nối. `tsc --noEmit` và `git diff --check` cho các file sửa đạt; chưa kiểm tra ảnh trên Jira thật hoặc build extension.

- Căn link Jira và biểu tượng theo dòng đầu của tiêu đề dài, kể cả tiêu đề CSV. `git diff --check -- src/style.css` đạt; chưa kiểm tra trực quan hoặc build extension.

- Danh sách ticket đặt mã/biểu tượng mở Jira và tiêu đề mở chi tiết cùng một hàng; tiêu đề dài xuống dòng trong phần còn lại. Đã kiểm tra `tsc --noEmit` và `git diff --check` cho hai file nguồn; chưa kiểm tra trực quan, build hoặc thao tác Jira.

### Giao diện toast

- Nút hành động nằm cạnh nội dung thay vì ở hàng dưới; nội dung dài tự xuống dòng bên cạnh nút. `tsc --noEmit` và `git diff --check` đạt; chưa kiểm tra trực quan hoặc build extension.

- Bố cục mới tách tiêu đề trạng thái VI/EN, nội dung và CTA; giữ vị trí và hành vi toast. Header Dashboard bám đầu khi cuộn cả trên màn hình hẹp. Header modal vẫn nằm ngoài vùng cuộn; footer cuối của modal/form bám đáy vùng nội dung. Không ghim các footer phụ bên trong từng mục của chi tiết ticket.
- TypeScript và `git diff --check` đạt sau lượt sửa mới. Chưa xác nhận trực quan toast và các vùng ghim trên Chrome; chưa build extension hay thử Jira thật.

- Đã đổi toast sang nền trung tính theo theme, với màu trạng thái ở biểu tượng và nút hành động nằm dưới nội dung. Số lần lặp và số thông báo chờ đi cùng nội dung để không chiếm cột riêng; nút đóng giữ ở góc trên. Giữ nguyên thời gian, hàng đợi, pause và vị trí riêng của Calendar.
- `tsc --noEmit` và `git diff --check` cho phần mã nguồn đạt. Chưa kiểm tra trực quan trên Chrome, chưa build/reload extension hoặc thao tác trên Jira thật.

### Nhập gói duyệt bảng giờ - 2026-12-15

- Đã hoàn tất ở mã nguồn: nút nhập JSON dùng nhãn VI/EN và thao tác được bằng bàn phím; có thể chọn lại cùng tệp. Nhập gói chưa duyệt xóa thông tin người duyệt, quyết định và ghi chú từ gói trước. Tệp sai định dạng báo lỗi và không thay thế gói đang mở.
- `tsc --noEmit` đạt; VS Code không báo lỗi trong `src/TimesheetReview.tsx`. Chưa kiểm tra trình chọn tệp trên Chrome, chưa build/reload extension và không đọc hay ghi Jira thật trong task này.

### Báo cáo nâng cao và lưu trang đang chọn - 2026-12-15

- Đã thêm sprint metadata qua Jira Software Agile REST API, forecast theo estimate còn lại và worklog team 7 ngày trên tối đa 100 issue; thêm đối chiếu worklog trong range theo baseline cục bộ và bảng aging project (50 kết quả/lần).
- Tab điều hướng được lưu trong localStorage theo site/tài khoản với validation index; reload khôi phục trang đã chọn.
- `node_modules/.bin/tsc.cmd --noEmit`: đạt; parse toàn bộ JSON VI/EN và xác nhận key báo cáo khớp: đạt; `git diff --check`: đạt.
- Chưa chạy build hoặc kiểm tra giao diện/Jira thật.
- Phụ thuộc quyền `read:sprint:jira-software` cùng quyền xem board hoặc một issue trong sprint; forecast không tính ngày lễ và không kết luận được nếu thiếu estimate/tốc độ worklog.

### Toast thông báo - 2026-12-15

- `node_modules/.bin/tsc.cmd --noEmit`: đạt.
- Parse `src/locales/vi/common.json` và `src/locales/en/common.json`: đạt.
- `git diff --check`: đạt; Git chỉ báo quy ước LF/CRLF sẵn có trong working copy.
- Chưa chạy test UI hoặc kiểm tra trực quan trên trình duyệt; chưa build extension. Người dùng tự build/reload extension.

### Calendar, bộ lọc JQL và danh sách Issues - 2026-12-15

- `node_modules/.bin/tsc.cmd --noEmit`: đạt.
- Parse `src/locales/vi/ticket.json` và `src/locales/en/ticket.json`: đạt.
- `git diff --check`: đạt; Git chỉ báo quy ước LF/CRLF sẵn có trong working copy.
- Chưa build extension theo quy ước repo; chưa kiểm tra UI trên trình duyệt hoặc gọi Jira thật.

### English (United States) - 2026-12-15

- Rà toàn bộ `src/locales/en`; các bản dịch đã dùng chính tả Mỹ. Chuẩn hóa một số cách viết (`Workweek`, `Nonworking`) và khai báo `en-US` cho locale trang để ngày tháng theo định dạng Mỹ.
- `node_modules/.bin/tsc.cmd --noEmit`: đạt; parse hai tệp JSON đã sửa: đạt; `git diff --check`: đạt.
- Chưa chạy build hoặc kiểm tra giao diện trình duyệt cho thay đổi locale này.

### CSS thiết lập và công cụ báo cáo bổ sung - 2026-12-15

- Chuẩn hóa nút, input/select, checkbox và focus state; sửa thẻ nhắc worklog dùng biến màu theo theme thay vì nền sáng cố định.
- `node_modules/.bin/tsc.cmd --noEmit`: đạt.
- `git diff --check`: đạt; Git có thể báo quy ước LF/CRLF sẵn có trong working copy.
- Chưa kiểm tra trực quan trên Chrome và chưa build extension; cần xem cả theme sáng/tối ở desktop, tablet và điện thoại.

### JQL, worklog templates và cộng tác Capacity - 2026-12-15

- `node_modules/.bin/tsc.cmd --noEmit`: đạt.
- Parse sáu tệp locale VI/EN đã sửa bằng `ConvertFrom-Json`: đạt.
- `git diff --check`: exit code 0; chỉ có cảnh báo LF/CRLF sẵn có trong working copy.
- Chưa chạy test unit/UI, trình duyệt, build web/extension hoặc thao tác Jira thật cho task này.
- Cần xác nhận Jira cho phép đọc worklog trên issue được phân bổ và quyền view/edit issue property trên ticket neo. Đối chiếu giới hạn 100 issue; shared calendar có giới hạn payload 32.000 byte.
- Người dùng tự build/reload extension theo quy ước repo. Source chưa được build trong task này.

### Header dùng chung và avatar Capacity - 2026-12-15

- `node_modules/.bin/tsc.cmd --noEmit`: đạt sau khi chuyển các thao tác trang lên topbar, thêm theme toggle/info popover và render avatar theo member.
- `git diff --check`: đạt; Git chỉ báo quy ước LF/CRLF sẵn có trong working copy.
- Chưa kiểm tra trực quan trên trình duyệt, Jira thật hoặc bản extension đóng gói; chưa build theo quy ước repo.

### Capacity: gợi ý lịch, bộ lọc lưu và nhập Jira Group - 2026-12-15

- `node_modules/.bin/tsc.cmd --noEmit`: đạt sau khi thêm thuật toán gợi ý theo capacity khả dụng, lưu bộ lọc và API đọc/import Jira Group.
- `git diff --check`: đạt; chỉ có cảnh báo quy ước LF/CRLF sẵn có.
- Parse JSON locale VI/EN: đạt.
- Chưa chạy test nghiệp vụ/UI, chưa kiểm tra trực quan hoặc với Jira thật. Jira Group yêu cầu quyền Browse users and groups; cần kiểm tra quyền site thực tế.
- Không build web/extension. Người dùng tự build theo hướng dẫn repo.

### Chi tiết ticket - 2026-12-15

- `node_modules/.bin/tsc.cmd --noEmit`: đạt.
- Chưa kiểm tra trực quan trong trình duyệt hoặc với payload Jira thật; chưa build web/extension. Kiểm tra ADF và layout ở môi trường Jira thực tế còn cần xác nhận.

### Màn hình chưa kết nối - 2026-12-15

- `node_modules/.bin/tsc.cmd --noEmit`: đạt.
- `git diff --check`: đạt, chỉ có cảnh báo quy ước LF/CRLF sẵn có trong working copy.
- Chưa kiểm tra trực quan bằng trình duyệt và chưa kết nối Jira thật. Build extension chưa chạy theo hướng dẫn repo.

### Dashboard - 2026-12-15

Ba session phân tích, triển khai và review độc lập đã trao đổi theo [kế hoạch Dashboard](docs/DASHBOARD_PLAN.md). Kiểm tra trên source, không chạy build hoặc ghi Jira thật:

Rà soát sidebar/header tiếp theo: `tsc --noEmit` và 12 test đạt. Playwright với API giả lập kiểm tra logo mở rộng sau collapse, nút collapse ẩn, nút cờ đổi VI/EN, tần suất đồng bộ lưu sau reload, modal tài khoản hiển thị tên/site ở 1440px/100%, 1024px/125% và 390px/150%: đạt. Chạy lại ma trận 5 chiều rộng × 3 mức zoom × 6 màn hình, Calendar chọn/kéo giờ và giới hạn modal: đạt. Chưa kiểm tra ghi hoặc ngắt kết nối trên Jira thật.

Rà soát tiếp theo: `tsc --noEmit` và 12 test đều đạt. Playwright xác nhận nút icon ở góc phải trên, không có văn bản hiển thị, thao tác Enter, lưu/khôi phục sau reload và điều hướng ngang ở viewport hẹp/zoom 150% đều đạt. Kiểm tra 1920px cho thấy sidebar icon vẫn tăng 152px vùng nội dung và thanh zoom kéo đúng 125%. Đã kiểm tra ảnh bố cục 1440px sau thay đổi. Chạy lại ma trận 5 chiều rộng × 3 mức zoom × 6 màn hình, Calendar chọn/kéo giờ và giới hạn modal: đạt với API giả lập.

- `node_modules/.bin/tsc.cmd --noEmit`: đạt.
- `node --test tests/uiPreferences.test.ts tests/capacity.test.ts`: 12/12 đạt, gồm 4 test schema/khôi phục tùy chọn và 8 test Capacity/API mock.
- Playwright qua Vite: 5 chiều rộng 320/390/768/1024/1440px × zoom 75/100/150% × sáu màn hình; Settings lưu sau reload; chọn/kéo Calendar 09:00–10:00 và giới hạn editor tại ba mức zoom: đạt, không có lỗi JavaScript trong các luồng kiểm tra.
- Reviewer dùng harness riêng: bốn dạng Settings hỏng, VI/EN/theme, zoom bằng bàn phím và reload, reset giữ nguyên JSON nháp/bộ đếm và cấu hình khác; modal Kết nối/Settings ở 390×844px/150%: đạt.
- Chạy lại luồng Capacity có dữ liệu giả lập: People/Heatmap/Schedule, sửa phân bổ nhiều ngày, xem trước/đồng bộ giả lập, ngày nghỉ, persistence và màn hình hẹp: đạt.
- Màn hình 1920px: nội dung Rộng 1700px với sidebar chi tiết; thu thành icon tăng thêm 152px; nội dung căn giữa giới hạn 1280px; dark mode: đạt.
- Review thao tác chuột đã phát hiện và sửa lỗi thanh zoom tự dịch chuyển trong lúc kéo. Reviewer kiểm tra lại chọn/kéo chính xác 125% tại 1920/1024/390px; track giữ nguyên khi kéo, hủy trở về 100%, cập nhật từ tab khác giữa thao tác được giữ sau khi thả: đạt. Root chạy lại kiểm tra kéo chính xác 125%, TypeScript, 12 test và ma trận sáu màn hình sau sửa: đạt.

Harness trình duyệt và ảnh kiểm tra nằm trong `.local/` (không commit). Kiểm tra qua mock không xác nhận quyền, dữ liệu hoặc thao tác Jira thật. Review độc lập đã hoàn tất, chưa phát hiện lỗi chặn bàn giao còn tồn tại; source sẵn sàng để người dùng build.

### Kiểm tra các task trước

Trong thư mục gốc trên Windows với Node.js 24:

```powershell
npm.cmd run build
npm.cmd run build:extension
```

`npm.cmd run build` chạy thành công ngày 2026-12-15 sau khi sửa bố cục Time reports. Cả hai lệnh build từng chạy thành công sau phần modal, workflow và bình luận. Build báo cảnh báo `use client` từ package `lucide-react` nhưng không thất bại. Theo yêu cầu, extension chưa được build lại sau thay đổi CSS mới; chạy `npm.cmd run build:extension` rồi Reload extension trong Chrome. Chưa kiểm tra trực quan trong extension hoặc kết nối thật với Jira.

## Cách cập nhật docs sau mỗi task

1. Sửa README nếu hành vi người dùng thay đổi.
2. Cập nhật mục **Đã hoàn thành**, **Cần làm tiếp** hoặc **Chưa hỗ trợ** ở đây; xóa task khỏi mục cũ khi trạng thái đổi.
3. Ghi lệnh kiểm tra và kết quả. Tách kiểm tra build/type-check khỏi kiểm tra thủ công cần Jira thật.
4. Khi có, dẫn tới file mã hoặc commit liên quan. Không đánh dấu hoàn thành chỉ vì task đã được lên kế hoạch.

### AI Assistant: các luồng chi tiết — 2026-12-21

Đã tích hợp form riêng cho tóm tắt/diễn biến, test case từ yêu cầu, mô tả thành JQL và bàn giao/release note. Tóm tắt chủ động tải ticket + 20 bình luận gần nhất, chọn/sửa nguồn bằng checkbox và giữ kết quả riêng. Test case có parser, sửa từng trường, đối chiếu mã AC và sao chép bảng Markdown/CSV. JQL làm rõ phạm vi/ngày/sort và chặn query còn mơ hồ. Bàn giao/release note có người đọc, nhiều nguồn nhập tay, ngữ cảnh và kết quả phân biệt thông tin theo nguồn/đề xuất/chưa rõ.

Mỗi lần gửi cần duyệt payload đã che hostname và xác nhận provider/model; web và extension dùng chung generator/parser. Không tự cắt đầu vào, chạy JQL, ghi Jira hoặc xuất bản. Chi tiết contract, file thay đổi và giới hạn: [AI Workspaces](docs/AI_WORKSPACES.md).

Kiểm tra: `./node_modules/.bin/tsc --noEmit` đạt; `node --test tests/aiTextWorkspace.test.ts tests/aiSummary.test.ts tests/requirementsTestCases.test.ts tests/handoverDraft.test.ts tests/aiHandover.test.ts tests/aiJqlDraft.test.ts tests/aiProviders.test.ts` đạt 7 file. Diff check trong source/docs và file mới đạt. Chưa kiểm tra trực quan do thiếu Playwright/Chromium; chưa gọi provider/Jira thật, build hoặc reload extension. Giữ nguyên thay đổi chưa commit và whitespace có sẵn ngoài phạm vi.

### Ticket detail: tách logic và panel chuyển trạng thái — 2026-12-21

Refactor `TicketDetails` (527 → ~170 dòng, chỉ còn bố cục): `src/useTicketSession.ts` giữ tải dữ liệu, bản nháp (chuyển trạng thái, bình luận, FS link), trạng thái bận/lỗi và một đường ghi duy nhất; `src/ticketWrite.ts` là logic thuần (giá trị gửi lên Jira, điều kiện chặn move, move gửi ngay); `src/TicketTransitionPanel.tsx` tách panel chuyển trạng thái và Bug Triage; `TicketComments` nhận một đối tượng `draft` thay vì 12 props. Không đổi API, localStorage hay hành vi Jira. UI: trạng thái lỗi tải hiện thông báo + Thử lại trong modal (`role="alert"`); panel chuyển trạng thái hiện lỗi ngay trong panel và có nút Hủy để bỏ move đang chọn (trước đó chỉ chọn lại trạng thái hiện tại).

Kiểm tra: `./node_modules/.bin/tsc --noEmit` đạt; `node --test tests/ticketWrite.test.ts tests/bugTriage.test.ts tests/ticketFields.test.ts` đạt 15/15 (5 test mới cho `ticketWrite`). Đã xem UI trong Chromium headless (Playwright cài ở `.local/tools`, thư viện hệ thống giải nén ở `.local/libs`, đều bị ignore) với API mock: desktop sáng/EN, vùng hẹp tối/VI, lỗi tải, lỗi chuyển trạng thái; kiểm tra payload đăng bình luận có visibility, move không cần trường gửi ngay, nút Hủy. Chưa kiểm tra zoom/density, bàn phím/focus, text rất dài, extension, Jira thật; không build. Hook `useTicketSession` và panel chưa có test render; chỉ phần logic thuần được test.

### Ticket detail: chỉnh sửa trường kiểu Jira và sửa dữ liệu hiển thị sai — 2026-12-21

Rà soát và sửa các lỗi hiển thị khi sửa trường: (1) Mô tả (ADF) trước đây mở ra JSON thô; nay sửa bằng văn bản thường (dòng trống = đoạn mới, xuống dòng = hardBreak) qua `src/adfText.ts`. Mô tả có định dạng (đậm, danh sách, code…) chỉ đọc kèm ghi chú và liên kết **Sửa trong Jira**, vì làm phẳng sẽ mất định dạng. Việc sửa JSON thô cho Mô tả không còn. (2) Trường Người dùng (Assignee…) trước đây mở ô tìm rỗng, không cho thấy giá trị hiện tại; nay hiện chip tên hiện tại và nút bỏ chọn. (3) `shared/tickets.ts`: giá trị option/multi-option hiện tại luôn nằm trong danh sách lựa chọn (tên đúng thay vì id), và object không có id không còn thành `"[object Object]"`. (4) Ngày, ngày giờ, boolean hiển thị theo ngôn ngữ (không còn `2026-12-20T07:00`, `true`).

Tương tác: Option/boolean là dropdown trực tiếp, đổi là lưu ngay (không cần mở ô rồi xác nhận); ngày chọn từ lịch lưu ngay, gõ tay thì lưu khi Enter/rời ô; Esc hủy; Multi-select là danh sách checkbox thay `<select multiple>`; sidebar có tiêu đề Details, giá trị căn lề thống nhất và biểu tượng bút chì khi hover. Không đổi API ghi hay localStorage.

Kiểm tra: `./node_modules/.bin/tsc --noEmit` đạt; `node --test tests/*.test.ts` toàn bộ đạt (thêm `adfText`, `ticketWrite`, ca mới cho `ticketFieldDisplay` và `ticketFields`). Đã xem trong Chromium headless với API mock: desktop sáng/EN, hẹp tối/VI, mô tả thường và có định dạng, chọn người dùng, checkbox, dropdown trực tiếp, payload ghi đúng. Mock không phản ánh giá trị sau khi lưu, nên chưa xác nhận vòng lưu-tải lại. Chưa kiểm tra bàn phím chi tiết, zoom/density, extension hay Jira thật.

### Ticket detail: gợi ý tên branch và commit (Git) — 2026-12-21

Thêm mục **Git** cuối cột thông tin của Ticket detail: tên branch, lệnh `git checkout -b` và nội dung commit sinh từ mã, loại và tiêu đề ticket (`src/gitNaming.ts` thuần, `src/TicketGitPanel.tsx`, prop `extra` của `TicketOverview`, khóa `ticket:git*` VI/EN). Bug dùng tiền tố `bugfix/`, loại khác `feature/`; tiêu đề bỏ dấu và cắt theo ranh giới từ; mã ticket sai định dạng thì không hiện gợi ý (tránh chèn ký tự vào lệnh shell). Dùng lại `CopyableCode`. Quy ước đặt tên là mặc định của tôi, chưa cấu hình được theo nhóm. Không chạy git, không ghi Jira, không đổi API, localStorage hay quyền extension. Chưa làm: xem commit/PR/branch từ Jira Development panel, gợi ý worklog từ git log local, soạn commit bằng AI.

Kiểm tra: `./node_modules/.bin/tsc --noEmit` đạt; `node --test tests/gitNaming.test.ts` đạt 7/7. Đã xem trong Chromium headless (API mock): EN sáng ở 1366px và VI tối ở 620px, tên dài xuống dòng không tràn. Chưa thử nút sao chép với clipboard thật, bàn phím, zoom, extension hay Jira thật.

### Git ngay trong Jira (content script của extension) — 2026-12-21

Theo lựa chọn của người dùng (cách 1, vẫn giữ mục Git trong app): extension đăng ký động content script `jira-git.js` cho site đã cấp quyền (`syncGitPanel` trong `src/browserJira.ts`, gọi khi kết nối thành công và gỡ khi ngắt kết nối) với `matches` `/browse/*`, `/jira/*`, `/issues/*`. Script (`extension/jiraGit.js`) lấy mã ticket từ URL (`/browse/KEY` hoặc `selectedIssue=KEY`), đọc `summary` và `issuetype` bằng GET cùng origin `/rest/api/3/issue/KEY?fields=summary,issuetype`, rồi hiện nút Git nổi (shadow DOM, không phụ thuộc DOM của Jira) với tên branch, lệnh checkout, commit và nút sao chép; theo dõi điều hướng SPA bằng polling URL mỗi giây. `src/gitNaming.ts` vẫn là nguồn quy tắc duy nhất, không sao chép: `extension/gitScript.mjs` bỏ kiểu TypeScript bằng `module.stripTypeScriptTypes` (Node 24, đang ở trạng thái experimental) rồi ghép với script thành một file cổ điển; `extension/package.mjs` ghi ra `dist-extension/jira-git.js`. Manifest thêm quyền `scripting`; host access vẫn là optional và không có `content_scripts` tĩnh. Chuỗi VI/EN ở `src/locales/*/extension.json` (theo ngôn ngữ trình duyệt qua `chrome.i18n`).

Kiểm tra: `./node_modules/.bin/tsc --noEmit` đạt; `node --test tests/*.test.ts tests/extensionGitScript.test.mjs` đạt (test mới: script ghép phân tích được như script cổ điển, không còn import/export, manifest giữ host access optional). Đã chạy script trong Chromium headless trên trang Jira giả lập (route mock `https://example.atlassian.net`): nút Git, mở/đóng bằng click và Escape, sao chép vào clipboard, chuyển issue qua `selectedIssue`, gỡ khi rời trang issue, dự phòng khi REST lỗi (không biết loại ticket nên dùng `feature/`), sáng/tối ở 1280px và 360px. Chưa chạy `npm run build:extension` (người dùng tự build) nên chưa xác minh `jira-git.js` trong dist, đăng ký bằng `chrome.scripting` trong Chrome thật, giao diện Jira Cloud thật (vị trí nút có thể đè widget khác), hay quyền host sau khi cập nhật extension.

Cập nhật sau khi đọc dữ liệu thật (2026-12-21, kết nối Atlassian chỉ đọc vào site của người dùng, project JAD): các tiêu đề thật thường bắt đầu bằng thẻ `[Dashboard]`, `[Automation Testing][B2B]` và kết thúc bằng `- Ref #JAD-9`, làm tên branch bị cắt mất phần nội dung. `gitTitle` trong `src/gitNaming.ts` nay bỏ thẻ `[...]` ở đầu và `Ref #KEY` ở cuối (tiêu đề chỉ gồm thẻ thì giữ nguyên), commit không còn kết thúc bằng dấu `-`/`,`/`:` sau khi cắt. Site này có loại ticket Feature/Bug/Epic/Task/Subtask, không có Story; ticket dạng lỗi nhưng gán loại Feature (ví dụ JAD-8) vẫn ra tiền tố `feature/` vì quy tắc chỉ dựa vào loại. Test `tests/gitNaming.test.ts` thêm ca thẻ/Ref/dấu thừa (10/10 cùng test extension).
Kiểm tra lúc đó: toàn bộ `node --test` đạt 227/227; `tsc --noEmit` còn lỗi ở `src/IssueSearchPage.tsx` (thuộc `IssueJqlFields` trong thay đổi Issue search/`jqlBuilder` đang dở của người dùng, không thuộc phần Git) nên chưa thể báo `tsc` sạch.
