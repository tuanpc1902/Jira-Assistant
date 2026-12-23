# Hướng dẫn làm việc trong repo

## Đọc trước khi sửa

- Đọc `README.md`, `PROJECT_STATUS.md` và tài liệu trong `docs/` liên quan đến task. Với Capacity, đọc `docs/CAPACITY_PLANNER.md` để giữ đúng contract và giới hạn đồng bộ.
- Kiểm tra `git status` trước khi sửa; giữ nguyên mọi thay đổi chưa commit của người dùng. Chỉ sửa file thuộc phạm vi task, không tự refactor phần khác, commit hoặc push.
- Với task phức tạp, xác định luồng dữ liệu, file liên quan, rủi ro và kế hoạch ngắn trước khi triển khai.

## Cấu trúc, architecture và quy ước code

- Project là React 19 + TypeScript 7 strict + Vite, chạy trên Node.js 24 trở lên. `tsconfig.json` dùng ES2023/ESNext, Bundler resolution, `noEmit`; Chrome extension dùng Manifest V3 và yêu cầu Chrome 116 trở lên.
- Đây là một app React dùng chung cho web cục bộ và extension. `src/main.tsx` giữ app shell, điều hướng và một số orchestration; trang, view và dialog nằm thành component riêng trong `src/`. Giữ component tập trung vào một trách nhiệm; tách handler/state hoặc presentation khi thay đổi trở nên khó theo dõi, không đặt giới hạn dòng cứng.
- Ranh giới dữ liệu/API: `src/model.ts` là API/model client; `src/offline.ts` quản lý CSV/offline; `src/browserJira.ts` là bridge Jira trong extension; `server/` xử lý HTTP, client và OAuth cho web; `shared/` là nghiệp vụ/API dùng chung web-extension. Đừng nhân đôi xử lý Jira hoặc business rules giữa các runtime.
- Một số shared code cần kiểm tra trước khi tạo mới: `src/uiPrimitives.tsx` (Modal, LoadingStatus, Kind, AccountAvatar); `src/IssuePicker.tsx`, `src/useIssueSearch.ts`; `src/WorkspaceSettings.tsx`, `src/uiPreferences.ts`; Capacity có `src/capacityUi.tsx`, `src/capacitySelectors.ts`, `src/capacityPersistence.ts`; Worklog có `src/worklogStorage.ts`, `src/worklogPolicy.ts`, `src/worklogAudit.ts`, `src/worklogTemplates.ts`; Daily/Weekly có `src/dailyReviewData.ts`, `shared/weeklyPlanning.ts`, `src/WeeklyNotes.tsx`, `src/WeeklyQuickPlan.tsx`.
- Theo naming hiện có: component và file màn hình dùng PascalCase; hook dùng `use...`; utility, selector và data helper dùng camelCase. Giữ style import, quote và format lân cận trong file đang sửa; không format hàng loạt.
- Không tự cài thêm thư viện. `vite.config.mjs` xử lý directive RSC trong hai module Lucide và tách React runtime/locale thành chunk riêng. `scripts/chunkBudget.mjs` dừng build khi chunk JavaScript vượt 450 kB sau minify. Khi chạm giới hạn, tách tính năng/dependency hoặc giảm nội dung bundle; không nâng ngưỡng hay bỏ kiểm tra để build qua. ESLint nằm riêng trong `tools/lint` vì cần TypeScript 6: cài bằng `npm run lint:install`, chạy bằng `npm run lint`. Không gộp vào `package.json` gốc khi `typescript-eslint` chưa hỗ trợ TypeScript 7. Không có Stylelint, Vitest/Jest hay script test trong `package.json`. Prettier là dev dependency nhưng không có cấu hình riêng hoặc script format; không coi Prettier là quy ước bắt buộc nếu chưa được yêu cầu.
- Khi task chỉ sửa UI, giữ nguyên business logic, API, localStorage schema/key, permission Jira và hành vi đồng bộ. Kế hoạch Capacity là dữ liệu dự kiến, tách khỏi worklog thực tế; contract và giới hạn ở `docs/CAPACITY_PLANNER.md` là nguồn chuẩn.
- Không ghi dữ liệu lên Jira thật khi task chỉ triển khai hoặc review mã nguồn.

## UI/UX

- Giữ giao diện nhất quán, chuyên nghiệp, dễ dùng. Kiểm tra spacing, typography, alignment, màu, thứ bậc thông tin và responsive trên vùng nội dung hẹp/rộng.
- CSS dùng custom properties/theme ở `src/styles/app.css` và project overrides trong `src/style.css`; entry import stylesheet nền trong `@layer sindri`. Các token thường dùng gồm `--bg`, `--surface`, `--surface-muted`, `--text`, `--text-muted`, `--border`, `--accent`, `--accent-strong`, `--accent-soft`, `--success`, `--danger`. Dùng stylesheet theo khu vực như `src/dashboard.css`, `src/capacity.css`, `src/daily-review.css`, `src/weekly-planning.css`; tránh override global tùy tiện hoặc thêm màu cố định khi đã có token.
- Dashboard dùng `container: workspace / inline-size` trên `.dashboard-main`. Ưu tiên `@container workspace` cho layout phụ thuộc chiều rộng vùng nội dung vì sidebar và zoom làm chiều rộng thực khác viewport; chỉ dùng media query khi cần phản ứng theo viewport/device.
- Không tự thay design system, font, brand hoặc theme. Thương hiệu hiện có là Sindri; nếu task bổ sung multi-brand, đặt khác biệt ở token/asset thay vì rải điều kiện và màu hardcode trong component. Kiểm tra light/dark và tùy chọn zoom 75–150%, density, content width, sidebar, reduced motion trong `src/uiPreferences.ts`/`src/WorkspaceSettings.tsx`.
- Chuỗi hiển thị dùng `tr('namespace:key')` trong `src/i18n.ts`; thêm/sửa khóa tương ứng ở cả `src/locales/vi` và `src/locales/en`. Kiểm tra text dài ở cả hai ngôn ngữ.
- Xử lý loading, empty, error, disabled, hover và focus state; giữ nhãn dễ hiểu, thao tác bàn phím và focus rõ. Kiểm tra overflow, modal, bảng, text dài, zoom và màn hình nhỏ; tôn trọng reduced motion.
- Khi có ảnh tham chiếu, đối chiếu bố cục, kích thước, khoảng cách và trạng thái với ảnh rồi điều chỉnh trong phạm vi task. Không coi việc đọc CSS hoặc test logic là đã kiểm tra trực quan.

## Kiểm tra UI và trình duyệt

- Repo có hai browser harness dùng chung cách cài: `tests/capacity-ui.mjs` (Capacity, desktop/mobile) và `tests/ticket-ui.mjs` (hộp thoại ticket, menu Trợ lý AI, lỗi tải màn hình, mất kết nối). Cả hai dùng Playwright tùy chọn, mock API và screenshot; `playwright-core` là dev dependency, còn Chromium phải cài riêng bằng `npx playwright-core install chromium` hoặc chỉ định qua `CAPACITY_BROWSER_PATH`. Ảnh được ghi vào `.local/` (đã ignore). Không có browser harness riêng cho Daily Review, Weekly Planning hoặc các màn khác.
- Khi môi trường đã có dependency/browser cần thiết, chạy Vite bằng `./node_modules/.bin/vite --host 127.0.0.1 --port 4318`, rồi `node tests/capacity-ui.mjs` cho thay đổi Capacity hoặc `node tests/ticket-ui.mjs` cho thay đổi ticket/app shell; xem `docs/CAPACITY_PLANNER.md` để biết phạm vi harness. Có thể dùng browser tool sẵn có để mở các màn khác. Không tự cài dependency hoặc browser nếu chưa được yêu cầu; nếu thiếu, báo chính xác dependency/công cụ nào đang thiếu và đề xuất điều kiện chạy.
- Khi có thể mở app, kiểm tra luồng bị ảnh hưởng ở desktop và vùng nội dung hẹp, VI/EN, light/dark, zoom/layout nếu liên quan, loading/empty/error/disabled, keyboard/focus, text dài và overflow; lưu screenshot nếu hữu ích. **Mở và xem thật trang đã render hoặc screenshot** trước khi tuyên bố đã kiểm tra trực quan. Không tuyên bố trực quan từ việc đọc CSS, typecheck hay test logic. API mock không xác nhận quyền, dữ liệu hoặc hành vi Jira thật.

## Hoàn thành task

- Chạy `./node_modules/.bin/tsc --noEmit` và `npm run lint` cho thay đổi TypeScript. Chỉ tắt một quy tắc tại dòng cụ thể và phải ghi lý do. Test nghiệp vụ dùng Node built-in runner, không có `npm test`; chạy `node --test tests/<file liên quan>.test.ts` hoặc các test liên quan. Với thay đổi chỉ tài liệu/CSS không cần chạy test nghiệp vụ trừ khi task yêu cầu hoặc có lý do cụ thể. Chạy kiểm tra phù hợp khác nếu task cần; không ghi đã chạy lint nếu chưa chạy thật.
- Review `git diff` và `git diff --check`, gồm cả file mới chưa được Git theo dõi. Đối chiếu thay đổi với yêu cầu và tránh xóa/sửa nhầm phần người dùng đang làm.
- Sau task có thay đổi hành vi hoặc trạng thái dự án, cập nhật docs liên quan và `PROJECT_STATUS.md`: hành vi đã đổi, phần hoàn thành/còn thiếu, lệnh kiểm tra thực sự đã chạy và giới hạn xác minh. Không đánh dấu kiểm tra Jira thật thành công chỉ từ mock, test hoặc build.
- Người dùng tự build và cập nhật extension. Không tự chạy `npm run build` hoặc `npm run build:extension` trừ khi người dùng yêu cầu rõ; báo khi source đã sẵn sàng. Có thể dùng `tsc --noEmit` và test liên quan.
- Trong báo cáo cuối, liệt kê file đã thay đổi, kết quả kiểm tra và phần chưa kiểm tra được; phân biệt kiểm tra source, test tự động, xem UI trong browser và xác minh Jira thật.

## Bài học cần giữ (Learnings)

- **Timesheet - chưa biết khác 0:** phân biệt đang tải, tải lỗi và tải thành công không có giờ đã ghi; hai trạng thái đầu hiện `-` cho giờ đã ghi và các tổng, chỉ trạng thái cuối mới hiện `0h`. Hiện giờ nháp trong đúng ô ticket/ngày với nhãn riêng; ví dụ `2h` đã ghi + `1h` nháp vẫn chỉ đóng góp `2h` vào tổng dòng, ngày và tuần. CSV vẫn giữ cả hai loại với cột trạng thái.
- **Timesheet - thao tác theo ngày:** giữ một nút có nhãn ngày đầy đủ ở tiêu đề mỗi cột để mở Worklog của ngày đó bằng chuột hoặc bàn phím; không lặp nút `-` ở từng ô khi đích chỉ phụ thuộc ngày. Khi sửa bảng, kiểm tra với dữ liệu giả lập: tuần tải lỗi rồi thử lại thành công nhưng trống, ô chỉ có nháp, ô có cả hai loại giờ, và cuộn ngang ở vùng hẹp.
- **Vite/Rolldown - cảnh báo chunk > 500 kB:** từ log build xác định mode, tên chunk, kích thước minify và chuỗi import kéo module vào chunk; không mặc định chunk cảnh báo là entry. Giữ ranh giới `React.lazy`/`Suspense` cho màn hình nặng không cần lúc khởi động, và kiểm tra static import trực tiếp hoặc qua re-export có vô tình đưa chúng về entry không. Chỉ cân nhắc `build.rolldownOptions.output.codeSplitting` khi đã đo và có lý do; không nâng `chunkSizeWarningLimit` để coi vấn đề đã được xử lý. Khi được yêu cầu build, đối chiếu kích thước và kiểm tra luồng mở màn hình tải lười ở mode đã đổi; typecheck không xác nhận kết quả đóng gói.
- **Tên tệp chỉ khác hoa/thường:** Windows và macOS không phân biệt hoa/thường, nên `./IssueBoard` có thể mở `issueBoard.ts` thay cho `IssueBoard.tsx` và build lỗi dù Linux/WSL vẫn đạt. Đặt tên helper khác hẳn component (ví dụ `issueBoardData.ts`); `tests/fileNames.test.ts` chặn trường hợp này.
- **Vite/Rolldown - `MODULE_LEVEL_DIRECTIVE`:** log ghi nhận `"use client"` trong `lucide-react/dist/esm/Icon.mjs` và `context.mjs`; đây là cảnh báo từ dependency, tách biệt với cảnh báo kích thước chunk. Phân biệt cảnh báo biên dịch với lỗi build hoặc lỗi runtime dựa trên exit code và kiểm tra thực tế; không sửa trực tiếp `node_modules` hay tắt cảnh báo để coi là đã sửa.

## Agent skills

### Issue tracker

Issues live in GitHub Issues for `tuanpc1902/Jira-Assistant` (via the `gh` CLI). See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-label vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
