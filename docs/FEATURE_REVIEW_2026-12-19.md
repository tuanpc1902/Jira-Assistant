# Rà soát tính năng hiện tại — 2026-12-19

Phạm vi: đối chiếu README, PROJECT_STATUS, contract Capacity/Weekly Planning với các luồng Daily Review, Weekly Planning, Capacity Planner, Worklog, tìm ticket và chi tiết ticket sau đợt tách component. Đây là review mã nguồn; không sửa hành vi ứng dụng, không build, không ghi Jira và chưa kiểm tra giao diện hoặc Jira thật.

## Phát hiện cần xử lý

| Ưu tiên | Tính năng | Bằng chứng | Tác động và hướng sửa |
| --- | --- | --- | --- |
| P0 | Chia sẻ roster và lịch Capacity | `README.md` và `docs/CAPACITY_PLANNER.md` mô tả tải/đăng shared calendar. `src/CapacityPlanner.tsx` có `loadSharedCalendar`, `applySharedCalendar`, `publishSharedCalendar` nhưng không có chỗ gọi các hàm này trong JSX; `src/CapacitySettingsDialog.tsx` cũng không có điều khiển shared calendar. | Người dùng không thể tải hoặc phát hành roster/giờ làm/ngày nghỉ qua ticket neo từ giao diện dù tài liệu nói có. Nối lại phần chọn ticket neo, xem trước, áp dụng và xác nhận phát hành; giữ kiểm tra revision và quyền Jira. |
| P1 | Daily Review có thể bỏ sót việc dự kiến | `src/DailyReview.tsx` lấy key từ allocation trong ngày rồi chỉ hiển thị các ticket có trong catalog cục bộ (`plannedKeys` + `catalog.filter`, dòng 47–51). | Allocation vẫn tồn tại nhưng ticket rời catalog do đổi JQL, backup hoặc catalog giới hạn sẽ biến mất khỏi mục “Dự kiến hôm nay”. Dựng danh sách từ allocation; dùng metadata catalog khi có, hiển thị key và nhãn thiếu metadata khi không có. |
| P1 | Daily Review có thể lỗi khi cache Capacity hỏng | `readJson<T>` trong `src/DailyReview.tsx` chỉ ép kiểu; render gọi `.filter` trên `plan.allocations` và `catalog` (dòng 47–51), không dùng `validPlan`/validator catalog như Capacity Planner. | JSON hợp lệ nhưng sai cấu trúc, ví dụ `allocations` là số hoặc catalog là object, gây lỗi render toàn màn. Kiểm tra schema trước khi đọc và hiển thị trạng thái dữ liệu không hợp lệ. |
| P1 | Weekly Planning tính thiếu giờ khác phạm vi nhóm | `shared/weeklyPlanning.ts` lọc KPI `weekRows` theo `memberIds` của nhóm (dòng 5–9), nhưng `future` để tính planned/shortage lấy mọi allocation của ticket (dòng 13–16). | Khi chọn nhóm A, giờ do nhóm B nhận có thể xóa cảnh báo thiếu giờ của A dù KPI nhóm A vẫn bằng 0; danh sách “cần quyết định” không còn nhất quán với bộ lọc nhóm. Quy định rõ phân bổ chéo nhóm: hoặc lọc shortage theo nhóm, hoặc hiển thị giờ của nhóm khác như một cột riêng. Thêm test hai nhóm cùng ticket. |
| P2 | JQL Daily Review không nhận đủ JQL phổ biến | `src/DailyReview.tsx` ghép trực tiếp `(${appliedScope}) AND ... ORDER BY ...` (dòng 39–41). | JQL người dùng dán có `ORDER BY` hoặc mệnh đề sắp xếp không thể đặt trong ngoặc như một điều kiện. Tách mệnh đề sắp xếp khỏi phần điều kiện, hoặc chỉ nhận và kiểm tra rõ một biểu thức filter không có `ORDER BY`. |

## Phạm vi đã kiểm tra

- TypeScript `./node_modules/.bin/tsc --noEmit`: đạt.
- `node --test tests/*.test.ts`: 9/9 file test đạt. Test hiện có kiểm tra nghiệp vụ Capacity, Weekly Planning, JQL, worklog và quyền ghi bằng mock; không bao phủ các trường hợp phát hiện ở trên.
- Đã rà luồng Worklog, tìm ticket, Ticket Details và hướng dẫn theo màn hình; chưa ghi nhận lỗi có bằng chứng đủ mạnh trong phạm vi review này. Điều đó không xác nhận UI hoặc quyền Jira thật.
- Không chạy `npm run build` hay `npm run build:extension` theo quy ước repo. Chưa chạy test trình duyệt vì môi trường hiện không có Playwright/browser cho `tests/capacity-ui.mjs`.

Thứ tự sửa đề nghị: phục hồi UI chia sẻ Capacity; sửa nguồn/validation của Daily Review; làm rõ contract nhóm trong Weekly Planning; cuối cùng chuẩn hóa JQL Daily Review và kiểm tra giao diện desktop/cửa sổ hẹp với dữ liệu Jira giả lập.

## Triển khai sau rà soát

Đã xử lý cả năm phát hiện trong source:

- Settings Capacity có mục **Lịch capacity dùng chung**: nhập ticket neo, tải để xem trước số người/mốc, áp dụng bản tải về, và xác nhận riêng trước khi phát hành bản cục bộ. Tải ticket chưa có property chỉ báo trạng thái, không sửa plan cục bộ. Nút phát hành tạm khóa khi đang có bản tải về chưa áp dụng. Thông báo và lỗi hiện trong Settings. API vẫn kiểm tra revision trước ghi và đọc lại sau ghi; không tự đồng bộ allocation hoặc worklog.
- Daily Review dựng mục dự kiến trực tiếp từ allocation theo ngày, bổ sung metadata catalog khi có; thiếu metadata vẫn hiện mã ticket và người được phân bổ. Plan và catalog cục bộ được kiểm tra trước khi dùng; cache sai cấu trúc hiện cảnh báo thay vì làm lỗi render.
- Weekly Planning dùng allocation của nhóm đang chọn để tính phần đã phân bổ, phần thiếu và phân bổ trễ hạn; số giờ nhóm khác nhận hiện riêng. Khi chọn tất cả nhóm, số liệu vẫn tính toàn bộ.
- JQL Daily Review tách `ORDER BY` khỏi điều kiện nhập vào và luôn sắp 50 ticket theo `updated DESC`. Chuỗi `ORDER BY` bên trong dấu nháy không bị tách.

Đã chạy `./node_modules/.bin/tsc --noEmit`, `node --test tests/*.test.ts` (10/10 file test đạt), đối chiếu khóa `vi`/`en` cho Daily/Weekly/Capacity và `git diff --check`; test mới kiểm tra cache thiếu/hỏng, phạm vi hai nhóm, JQL có `ORDER BY`, và API shared calendar tải/ghi/xung đột bằng mock. Chưa chạy build/build extension theo quy ước repo; chưa xác nhận UI trên trình duyệt hoặc quyền Jira thật. Người dùng tự build và cập nhật extension.
