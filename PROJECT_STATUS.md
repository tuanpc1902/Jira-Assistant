# Trạng thái dự án

Cập nhật lần cuối: 2026-12-20

Tài liệu bàn giao nhanh cho người phát triển và AI. README là hướng dẫn sử dụng; hãy cập nhật file này khi thay đổi trạng thái task, kiến trúc hoặc giới hạn đã biết.

Review ảnh tham khảo: [Capacity Planner và đối chiếu tính năng](docs/IMAGE_FEATURE_REVIEW.md). Ba màn hình đầu đã được yêu cầu triển khai; hướng dẫn và trạng thái thực tế ở [Capacity Planner](docs/CAPACITY_PLANNER.md).

## Mục đích

Jira Assistant là ứng dụng local-first để theo dõi worklog và cập nhật ticket trên Jira Cloud. Giao diện React có lịch, nháp worklog, báo cáo và chi tiết ticket. Ứng dụng chạy dưới dạng web cục bộ hoặc Chrome extension. Nháp nằm trong localStorage; máy chủ web giữ thông tin xác thực Jira trong bộ nhớ.

## Sơ đồ mã nguồn

- `src/main.tsx` - khung ứng dụng, điều hướng, màn hình công việc và worklog.
- `src/dashboard.css`, `src/WorkspaceSettings.tsx`, `src/uiPreferences.ts` - bố cục Dashboard, Settings, schema và lưu tùy chọn hiển thị; kế hoạch/tiêu chí nghiệm thu tại `docs/DASHBOARD_PLAN.md`.
- `src/Calendar.tsx`, `src/TimesheetReview.tsx`, `src/Report.tsx`, `src/ReportFeatures.tsx` - lịch, duyệt nháp, báo cáo và tùy chọn báo cáo.
- `src/jqlBuilder.ts`, `src/worklogTemplates.ts` - JQL builder/preset và mẫu ghi chú worklog lưu cục bộ.
- `src/TicketDetails.tsx`, `src/components.tsx` - chi tiết ticket, trường dữ liệu, workflow, bình luận và modal dùng chung.
- `src/model.ts`, `src/offline.ts` - API phía client, trạng thái cục bộ, CSV/offline và mô hình worklog.
- `shared/jira.ts`, `shared/tickets.ts` - thao tác Jira REST và xử lý trường/workflow/bình luận, dùng chung cho web và extension.
- `server/index.ts`, `server/client.ts`, `server/oauth.ts` - HTTP API cục bộ, kết nối Jira và OAuth.
- `src/browserJira.ts` - cầu nối phiên Jira/API của Chrome extension.
- `src/locales/{vi,en}` - chuỗi giao diện tiếng Việt và tiếng Anh; thêm chuỗi người dùng vào cả hai ngôn ngữ.
- `extension/` - manifest, mã khởi chạy và đóng gói extension.

## Đã hoàn thành

- [x] **Sửa Review Comment:** bổ sung alias checklist, giữ kết quả/thông báo sau Apply và focus về editor ở cả hai host, preview tối thiểu 12rem có resize/căn hàng và một cột khi vùng chứa hẹp. Tách CommentReview và CopyText dùng chung; chuỗi VI/EN đầy đủ. TypeScript, 2 file test (7 case mới), locale và `git diff --check` đạt. Chưa kiểm tra browser/focus/screenshot hoặc Jira thật do thiếu Playwright/Chromium; không build. Chi tiết tại [review và triển khai](docs/COMMENT_REVIEW_2026-12-20.md).

- [x] **Review Comment:** review source ghi nhận 3 vấn đề P2: checklist bỏ sót Tested/QAT/STG/Next, Apply làm mất kết quả/focus mà không thông báo, preview dài bị giới hạn 80px và chưa đồng bộ hàng nhãn. Node assert tái hiện alias bị bỏ sót; test assistantChecks và `git diff --check` đạt. Chi tiết tại [review](docs/COMMENT_REVIEW_2026-12-20.md). Chưa sửa source, chưa kiểm tra UI/browser hoặc Jira thật.

- [x] **Căn hàng Proposal identity and key:** chuẩn hóa input/select 42px, typography/padding và hàng nhãn/control/lỗi; subgrid có fallback, giữ một cột khi vùng nội dung hẹp. Chỉ đổi markup/CSS trong AssistantConfigAdjustments và assistant-review.css. TypeScript và `git diff --check` đạt; chưa kiểm tra trực quan vì thiếu Playwright/Chromium, không chạy test nghiệp vụ/build.

- [x] **Sửa Optional adjustments:** hoàn thành 5 phát hiện review trong source: reset ticket/lịch sử, xóa value override khi đổi loại, preview Auto Config, Value type độc lập, chia nhóm form/reset/badge/lỗi tại trường và focus. Tách component và resolver, giữ storage schema/SQL generator. TypeScript, 4 file test Assistant (7 case regression mới), locale VI/EN và `git diff --check` đạt. Chưa xem UI/browser hoặc Jira thật do thiếu Playwright/Chromium. Chi tiết tại [review và triển khai](docs/ASSISTANT_ADJUSTMENTS_REVIEW_2026-12-20.md).

- [x] **Review Optional adjustments:** ghi nhận 2 vấn đề P1 (override/lịch sử đi theo ticket mới, giá trị Config ẩn vẫn áp dụng trong Auto) và 3 vấn đề P2 về Auto Config, Value type và feedback/layout form. Chi tiết và hướng sửa tại [review](docs/ASSISTANT_ADJUSTMENTS_REVIEW_2026-12-20.md). Node assert đã tái hiện hai trường hợp value/type; `git diff --check` đạt. Chưa sửa ứng dụng, chưa kiểm tra browser hoặc Jira thật.

- [x] **Flag/Config — gợi ý và spacing:** sửa loading bị bật khi query rỗng bằng trạng thái nghỉ riêng; khi ô trống tải tối đa 6 ticket được giao cho người hiện tại, chưa Done, theo `updated DESC`. Gợi ý gần đây nằm trong luồng form để không che nút; tách khoảng cách cài đặt/form/lịch sử và chuẩn hóa khoảng cách nút, mapping, layout hẹp. TypeScript, 3 file test Assistant, khóa locale VI/EN và `git diff --check` đạt. Chưa xem UI/screenshot vì thiếu Playwright/Chromium; chưa xác minh Jira thật, không build extension.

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
- [x] Hướng dẫn theo màn hình: biểu tượng `i` mở tóm tắt ngắn; nút tài liệu có nhãn **Hướng dẫn** mở modal Tổng quan/Các bước/Lưu ý cho 13 mục điều hướng và màn hình chào. Hai nút hiện ở bố cục hẹp. Nội dung Việt/Anh theo ngôn ngữ hiện tại, modal đóng bằng Escape và trả focus về nút mở.
- [x] Khắc phục năm phát hiện trong [rà soát tính năng 2026-12-19](docs/FEATURE_REVIEW_2026-12-19.md): nối UI tải/xem trước/áp dụng/phát hành shared calendar Capacity; Daily Review giữ allocation ngoài catalog và kiểm tra cache; Weekly Planning tách giờ phân bổ của nhóm khác; JQL Daily Review xử lý `ORDER BY`. API shared calendar tiếp tục kiểm tra revision trước ghi. TypeScript, 10/10 file test Node, khóa VI/EN và `git diff --check` đạt; chưa build hoặc kiểm tra UI/Jira thật.

## Cần làm tiếp

- [ ] Kiểm tra UI sau khi người dùng build/reload extension: tải/áp dụng/phát hành shared calendar trên Jira thật, cache Capacity thiếu/hỏng trong Daily Review, Weekly Planning nhiều nhóm và JQL Daily Review có `ORDER BY`. Test Node dùng mock không xác nhận quyền hoặc dữ liệu Jira thật.

- [ ] Tiếp tục refactor theo [rà soát khả năng bảo trì 2026-12-19](docs/MAINTAINABILITY_REVIEW_2026-12-19.md). Đã tách primitive, component dùng chung, view/selector và các dialog Capacity, phần Worklog/Issues/Timesheet, Ticket Details và Weekly Planning; `components.tsx` còn re-export. Modal duyệt nháp/xác nhận xóa Worklog đã tách khỏi `main.tsx`. Còn filter và Jira/sync/xung đột Capacity; điều phối session/worklog/header; workflow Ticket Details; CSS và kiểm tra UI. Bước này TypeScript và `git diff --check` đạt; không chạy test hay build. Chưa kiểm tra UI hoặc Jira thật.

- [ ] Kiểm tra Weekly Planning trên Chrome/extension với catalog Jira thật, nhiều nhóm, tuần cũ và catalog bị giới hạn.

- [ ] Kiểm tra Dev Team trên Jira thật: field ID/schema, ticket đã Done, trường trùng tên, quyền xem và JQL sau khi chọn team.

- [ ] Xác định nguồn vai trò/kỹ năng của thành viên trước khi gợi ý phân công theo chuyên môn; hiện mới ưu tiên assignee. Xác minh JQL và quyền Jira nếu cần tìm worklog ngoài catalog đang tải.

- [ ] Kiểm tra trực quan các luồng bộ lọc Capacity trên extension và Jira thật, gồm filter lưu khác JQL, Dev Team tự nhận diện, ticket chưa giao, trạng thái Done, backup và đối chiếu >100 ticket.

- [ ] Xác minh trực quan Capacity mới với dữ liệu nhiều ticket/người trên extension; kiểm tra phạm vi KPI, bảng Theo ticket, bộ lọc lưu và preview gợi ý. Chưa thử Jira thật.

- Xác nhận trên Jira thật rằng workflow của project trả đúng tên trường **Bug Root Cause**, tên trạng thái đích và danh sách lựa chọn; xác nhận quyền bình luận và validator riêng của project. Không tự cấu hình Jira.
- **AI Assistant:** bản cục bộ đã xong. Chưa nối mô hình AI; đây là phần riêng nếu sau này có nơi xử lý dữ liệu phù hợp và cần diễn giải theo ngữ cảnh hoặc viết lại bình luận.
- Ảnh Review Comment tham chiếu có ngữ cảnh bổ sung và sáu preset giọng văn để AI rà ngữ pháp, giọng điệu và độ rõ ràng. Bản hiện tại vẫn là checklist/định dạng cục bộ; chưa triển khai viết lại theo preset.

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

## Kiểm tra đã chạy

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
