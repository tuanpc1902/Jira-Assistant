# Rà soát khả năng bảo trì mã nguồn - 2026-12-19

Phạm vi: đọc mã React/TypeScript, tài liệu và test hiện có để lập kế hoạch chia trách nhiệm. Lượt này không sửa hành vi ứng dụng. Working tree đang có nhiều thay đổi chưa commit từ các task trước; mọi bước triển khai phải giữ nguyên chúng.

## Phát hiện

| Khu vực | Bằng chứng trong source | Vấn đề bảo trì |
| --- | --- | --- |
| `src/CapacityPlanner.tsx` | 2.513 dòng; một component từ dòng 162 đến gần cuối file, khoảng 71 vị trí state/effect/API/storage; JSX từ dòng 960 đến 2.488 | Cùng một nơi giữ kế hoạch, catalog, Dev Team, bộ lọc, đồng bộ Jira, backup, roster, gợi ý lịch, bốn view và nhiều modal. Sửa một luồng dễ ảnh hưởng phạm vi dữ liệu hoặc trạng thái của luồng khác. |
| `src/main.tsx` | 1.739 dòng; `Work` bắt đầu dòng 403, JSX bắt đầu khoảng dòng 905; khoảng 66 vị trí state/effect/API/storage | Khung Dashboard, điều hướng, tìm ticket, timer, nháp, gửi worklog, CSV và modal cùng nằm trong một component. Các invariant gửi lại worklog và giữ state qua chuyển tab khó kiểm tra riêng. |
| `src/TicketDetails.tsx` | 589 dòng; `TicketDetails` bắt đầu dòng 110 | Tải detail/options, sửa field, workflow, bình luận, FS link và bốn section UI chung một vòng đời. Thay đổi một form dễ tác động trạng thái form khác. |
| `src/components.tsx` | 844 dòng; chứa Modal, Connection, Picker, Editor, Stopwatch và các primitive khác | Đây là nhiều component riêng nhưng cùng file. `Editor` bắt đầu dòng 494 và gồm nhiều nhánh form/template; import primitive từ file này kéo theo phụ thuộc của các luồng khác. |
| `src/WeeklyPlanning.tsx` | 120 dòng nhưng nhiều JSX và handler trên một dòng; đọc/ghi localStorage, kiểm tra revision, ghi chú và render danh sách cùng component | Số dòng không phản ánh độ khó đọc. Contract lưu plan bị lặp với Capacity; UI và thao tác lưu khó đánh giá độc lập. |
| CSS | `src/style.css` 2.707 dòng, `src/dashboard.css` 1.005 dòng, `src/capacity.css` 937 dòng | Selector toàn cục và theo trang lẫn nhau; thay đổi responsive dễ làm ẩn điều khiển ở màn hình khác. |

`Report.tsx` (315 dòng), `Calendar.tsx` (301 dòng), `WorkspaceSettings.tsx` (300 dòng) và `AssistantReview.tsx` (260 dòng) cần theo dõi khi sửa tiếp, nhưng hiện chưa có lý do để tách trước các khu vực trên.

## Kế hoạch triển khai

1. **Khóa contract và chia phần ít rủi ro.** Ghi rõ các trạng thái phải giữ: nháp/timer qua chuyển trang, gửi worklog không trùng, quyền ghi do Jira quyết định, kế hoạch Capacity tách khỏi worklog, cùng tuần/nhóm/bộ lọc giữa bốn view, revision khi ghi localStorage và đồng bộ issue property. Chuyển Modal/LoadingStatus, Connection, Picker, Editor, Stopwatch ra các module theo chức năng; giữ API export tạm thời để đổi import từng bước. Tách `Editor` thành phần nhập giờ và chọn mẫu ghi chú. Không thay đổi hành vi.
2. **Tách lõi Capacity trước UI.** Đưa đọc/kiểm tra/lưu plan và catalog vào module/hook chuyên trách; giữ kiểm tra revision và khả năng phục hồi dữ liệu hỏng. Đưa selector thuần cho phạm vi người/ticket, KPI, Unplanned và đối chiếu ra khỏi JSX; cùng một selector phục vụ bốn view. Đưa các thao tác Jira, shared calendar, backup và roster vào các hàm theo luồng, không gom tất cả vào một hook mới. Sau đó tách `PeopleView`, `WorkView`, `HeatmapView`, `ScheduleView`, toolbar/filter và các dialog; parent chỉ phối hợp state dùng chung và chọn view. Giữ component Capacity gắn cùng vị trí khi đổi bốn mục để không mất state.
3. **Tách `Work` trong `main.tsx`.** Đưa sidebar/topbar, phần hướng dẫn và host modal thành component khung. Tách quản lý nháp/timer/gửi worklog khỏi tìm ticket/JQL. Tách màn Worklog, Công việc, Bảng giờ và lịch thành các component nhận dữ liệu và callback rõ kiểu; `Work` còn điều phối session, trang đang chọn và các luồng dùng chung. Giữ cơ chế chống gửi trùng, polling, storage event, CSV và lazy loading hiện tại.
4. **Tách Ticket Details.** Giữ một controller cho tải detail/options và mutation; chia bốn section field, workflow, bình luận và overview thành component riêng. Đưa tạo payload và kiểm tra FS link/Bug Root Cause vào hàm thuần có test nghiệp vụ. Các section không giữ bản sao trạng thái Jira riêng khi không cần.
5. **Chuẩn hóa các màn mới và CSS.** Dùng chung module đọc/lưu tuần, nhóm và plan đã kiểm tra cho Capacity/Weekly Planning; tách form xếp nhanh và ghi chú tuần khỏi phần tổng hợp. Format lại JSX dài. Sau khi ranh giới component ổn định, chuyển CSS theo màn hình; giữ token, reset và primitive ở stylesheet chung, kiểm tra selector responsive còn áp đúng.

Mỗi bước nên là một thay đổi nhỏ có thể review riêng. Tách theo dữ liệu và trách nhiệm, không chỉ nhằm đạt một giới hạn dòng cứng; tránh chuyển nguyên một component lớn thành một hook lớn hoặc truyền hàng chục prop xuyên nhiều tầng.

## Kiểm tra cho từng bước

- Trước và sau mỗi bước: `./node_modules/.bin/tsc --noEmit`, các test Node liên quan và `git diff --check`. Chỉ thêm test cho contract có nguy cơ thay đổi, như selector Capacity, revision/storage, gửi worklog, chuyển trạng thái Jira; không tạo test chỉ lặp lại markup.
- Khi triển khai UI: kiểm tra luồng chuyển bốn view Capacity, bộ lọc/JQL, modal và phiên nháp/timer trên trình duyệt ở desktop lẫn cửa sổ hẹp. Test mock hoặc build không xác nhận Jira thật.
- Không chạy `npm run build`/`npm run build:extension`, không ghi Jira, không commit/push; người dùng tự build và cập nhật extension theo quy ước repo.

## Trạng thái rà soát

Baseline trước refactor: `node --test tests/*.test.ts` đạt 8/8 file test; `./node_modules/.bin/tsc --noEmit` và `git diff --check` đạt. Chưa chạy test UI, build hoặc kiểm tra Jira thật trong lượt rà soát ban đầu.

## Tiến độ triển khai 2026-12-19

- Đã tách primitive UI, Connection, Issue Picker, Stopwatch và Worklog Editor khỏi `components.tsx`; file cũ còn làm re-export để giữ đường import tương thích. Tìm issue/JQL chuyển sang `useIssueSearch.ts` và `IssueSearchPage.tsx`; Timesheet, Worklog sidebar, Dashboard sidebar, dải tuần và danh sách Worklog theo ngày đã có component riêng. `main.tsx` còn 1.154 dòng và vẫn điều phối session, worklog, timer, header, modal và các trang.
- Capacity có `capacityPersistence.ts` cho validation đọc dữ liệu, `capacitySelectors.ts` cho phạm vi người/ticket, KPI và đối chiếu; bốn view, summary, Unplanned, form Fit, roster, settings, member, allocation, gợi ý xếp lịch và xác nhận đồng bộ đã tách. State zoom/nhóm thu gọn vẫn ở parent để giữ khi chuyển view. `CapacityPlanner.tsx` còn 1.068 dòng, gồm filter, Jira/catalog/sync và các modal xử lý xung đột; các luồng này cần tiếp tục tách theo trách nhiệm. Phần xử lý shared calendar đã tồn tại trong file trước refactor nhưng chưa có UI gọi.
- Ticket Details đã tách helper ADF/field, overview, field section và bình luận; controller còn workflow và mutation. Weekly Planning đã tách ghi chú và form xếp nhanh; logic so sánh revision vẫn giữ trước khi ghi plan. CSS chưa được chia lại; không nên chuyển stylesheet trước khi xác minh giao diện trên trình duyệt.
- Tiếp tục tách Worklog: modal duyệt nháp và xác nhận xóa hiện ở `WorklogReviewDialog.tsx`, `WorklogDeleteDialog.tsx`; `Work` vẫn sở hữu selection, gửi, sửa/xóa và chống gửi trùng. `main.tsx` còn 1.063 dòng. `CapacityPlanner.tsx` còn 1.076 dòng; filter, Jira/catalog/sync và xử lý xung đột vẫn là phần lớn cần chia tiếp.
- Refactor chưa thay đổi chuỗi giao diện; các chuỗi tính năng hiện tại vẫn có ở cả `vi` và `en`. Kế hoạch Capacity vẫn chỉ là dữ liệu dự kiến, không tự tạo worklog.

Kiểm tra sau các bước ban đầu: `./node_modules/.bin/tsc --noEmit`, `node --test tests/*.test.ts` (9/9 file test đạt) và `git diff --check` đạt. Sau lần tách modal Worklog tiếp theo, `./node_modules/.bin/tsc --noEmit` và `git diff --check` đạt; không chạy test theo phạm vi bước này. Chưa chạy build/build extension theo quy ước repo. Chưa kiểm tra trình duyệt hoặc Jira thật; các bước còn lại và kiểm tra UI cần được thực hiện trước khi đánh dấu hoàn tất toàn bộ kế hoạch.
