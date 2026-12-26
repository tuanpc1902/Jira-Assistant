# Rà soát Capacity Planner — 2026-12-19

Phạm vi: đọc `README.md`, `PROJECT_STATUS.md`, `docs/CAPACITY_PLANNER.md`, `src/CapacityPlanner.tsx`, `shared/capacity.ts`, `shared/capacityJira.ts` và CSS liên quan. Không thay đổi hành vi ứng dụng, không build extension, không thử Jira thật hoặc giao diện trình duyệt. Các nhận định về trải nghiệm cần xác nhận với người dùng trên dữ liệu thực.

## Kết luận

Capacity Planner có đủ các thao tác cơ bản nhưng luồng họp lập kế hoạch chưa liền mạch. Ba lớp phạm vi đang chồng lên nhau: JQL quyết định catalog Jira, Dev Team quyết định lần tải, còn bộ lọc trong trang chỉ ẩn hàng. KPI và cảnh báo được tính trên các hàng đã lọc nên rất dễ hiểu nhầm là toàn bộ tải của team. Nút đồng bộ nằm trong bộ lọc nâng cao và việc dùng chung kế hoạch phụ thuộc nhiều issue property riêng lẻ; người dùng khó biết bản nào đã được team chấp nhận.

## Phát hiện và ưu tiên

| Ưu tiên | Phát hiện | Bằng chứng | Tác động | Đề xuất |
| --- | --- | --- | --- | --- |
| P0 | KPI quá tải và rủi ro dùng `rows` sau khi lọc ticket/người, trong khi lịch thực của một người có thể còn phân bổ bị ẩn. | `src/CapacityPlanner.tsx`: `scopeRows`, `members`, `rows`, `overs`, `risks`, `totalBooked` (khoảng dòng 390–450). | Có thể hiển thị người còn chỗ dù toàn bộ kế hoạch đã quá tải. | Luôn tính chỉ số an toàn trên toàn bộ phân bổ của người; thêm số liệu “đang hiển thị” riêng và nhãn phạm vi. |
| P0 | Bộ lọc đã lưu thay JQL/Dev Team trên form nhưng không tải lại catalog. | `applySavedFilter` khoảng dòng 855–861 chỉ cập nhật state; `loadJira` khoảng dòng 549 mới gọi Jira. | Họp với filter mới nhưng danh sách ticket là dữ liệu của phạm vi trước. | Khi chọn filter, hiện trạng thái “chưa áp dụng” và nút tải rõ; hoặc tải lại sau khi xác nhận. Hiển thị thời điểm/phạm vi của catalog đã tải. |
| P1 | Nguồn ticket mặc định loại ticket chưa giao và Done; đây là đầu vào chính của Unplanned và gợi ý xếp lịch. | `defaultJql` dòng 80, `loadJira` dòng 549, `unplanned` khoảng dòng 453. | Việc chưa giao cho ai có thể biến mất khỏi buổi planning; ticket Done không có dữ liệu để review. | Preset JQL cho Planning, Review và My work; Planning gồm ticket chưa giao, có chỉ báo rõ với ticket không estimate. |
| P1 | Gợi ý xếp lịch có thể chia ticket cho bất kỳ thành viên trong nhóm đang lọc; assignee chỉ được ưu tiên nhẹ 0,12 trong phép xếp hạng. | `previewSchedule` khoảng dòng 863; `suggestSchedule` trong `shared/capacity.ts` khoảng dòng 242–283. | Gợi ý có vẻ hợp capacity nhưng sai vai trò/người phụ trách, đặc biệt khi team đa chuyên môn. | Chọn chế độ giữ assignee / chọn người được phép / đề xuất chuyển người; xem trước nguyên nhân và phần thiếu trước khi áp dụng. |
| P1 | “Unplanned” trừ mọi allocation từ đầu tuần trở đi khỏi remaining hiện tại, kể cả allocation sau hạn ticket. | `src/CapacityPlanner.tsx` khoảng dòng 453–470. | Ticket có đủ giờ trên giấy nhưng lịch hoàn thành sau hạn có thể không còn trong Unplanned; phải tìm ở cảnh báo rủi ro khác. | Tách “chưa phân bổ đủ” và “đã phân bổ nhưng trễ hạn”, gắn cùng ticket trong danh sách cần quyết định. |
| P1 | Đồng bộ kế hoạch bị giấu trong `<details className="cp-advanced">`, còn trạng thái dirty chỉ có số trên nút đó. | Khoảng dòng 1063–1112; `syncJira` khoảng dòng 690–728. | Dễ rời cuộc họp với kế hoạch mới chỉ nằm trên máy một người. | Đưa trạng thái local/đã chia sẻ/xung đột và thao tác xem trước đồng bộ lên thanh chính; phân biệt “đã lưu trên máy” với “đã phát hành”. |
| P2 | Đối chiếu thực tế chỉ chọn ticket có allocation trong tuần đang lọc và giới hạn 100 ticket; các worklog ngoài kế hoạch không xuất hiện. | `actualKeys` khoảng dòng 396; `loadActualComparison` khoảng dòng 596; bảng khoảng dòng 1202. | “Thực tế” có thể thiếu việc phát sinh, khiến variance trông tốt hơn thực tế. | Thêm tập “worklog không có allocation” khi quyền Jira cho phép; luôn hiển thị phạm vi và số ticket bị bỏ qua. |
| P2 | Có ba view People/Heatmap/Schedule nhưng không có hàng tổng hợp theo ticket để trả lời “ticket nào thiếu người/giờ”. | JSX khoảng dòng 1350–1820. | Buổi review phải dò từng người hoặc từng ô lịch. | Thêm bảng Work: ticket, owner, remaining, đã phân bổ, thiếu, hạn, rủi ro; liên kết sang Schedule. |

## Luồng nên hướng tới

1. Chọn **team và kỳ**; thấy ngay phạm vi Jira đã tải, thời điểm tải, số ticket và giới hạn kết quả.
2. Xem **việc cần quyết định**: chưa giao, chưa estimate, thiếu giờ trước hạn, quá tải, kế hoạch chưa đồng bộ.
3. Gán/sửa trên bảng ticket hoặc Schedule, kiểm tra capacity toàn bộ của người ngay lúc sửa.
4. Xem tóm tắt thay đổi, giải quyết xung đột, rồi phát hành kế hoạch; chỉ khi Jira xác nhận mới hiển thị “đã chia sẻ”.
5. Sau buổi họp, đối chiếu planned/actual và danh sách công việc phát sinh ngoài kế hoạch.

## Thứ tự triển khai đề nghị

1. Sửa tính đúng và rõ của KPI/phạm vi, trạng thái catalog/filter và trạng thái đồng bộ.
2. Sửa đầu vào Planning, tách các loại Unplanned/rủi ro và thêm view theo ticket.
3. Nâng thuật toán gợi ý theo vai trò/assignee, sau đó mở rộng đối chiếu actual.

## Kiểm tra của lượt rà soát

- Đọc source và tài liệu như phạm vi trên; `git status --short` để xác nhận không ghi đè thay đổi đang có.
- Chưa chạy test hoặc type-check trong lượt rà soát; các nhận định trên là phân tích mã nguồn, chưa được xác minh bằng Jira thật hoặc thử nghiệm người dùng.

## Sau triển khai cùng ngày

Đã sửa trong source: KPI/People/Heatmap/Schedule tính tải toàn bộ theo người đang xem; cảnh báo JQL chưa được tải; nút đồng bộ ở thanh chính; JQL Planning gồm ticket chưa giao và preset Review; view Theo ticket với phần thiếu/hạn và thao tác phân bổ; gợi ý mặc định giữ assignee; bảng đối chiếu thêm ticket trong catalog chưa có allocation. Dòng trạng thái cho biết thời điểm/phạm vi catalog và số ticket có thay đổi cục bộ.

Còn giới hạn: KPI vẫn phụ thuộc roster đang được chọn; catalog Jira có thể bị giới hạn 1.000 ticket; đối chiếu chỉ đọc tối đa 100 ticket mỗi lần và không phát hiện worklog ngoài catalog. Cần kiểm tra UI và quyền Jira thật sau khi người dùng build/reload extension. Trạng thái các phát hiện trong bảng trên là ảnh chụp **trước** triển khai; xem `docs/CAPACITY_PLANNER.md` để biết hành vi mới.

Kiểm tra sau triển khai: `node tests/capacity.test.ts` đạt 11/11, `node --test tests/capacity.test.ts tests/assigneeWrites.test.ts` đạt, `git diff --check` đạt. TypeScript, build và trình duyệt chưa chạy vì môi trường không có `node_modules`; build extension do người dùng thực hiện.

Sau lượt hoàn thiện tiếp: Unplanned hiện có danh sách riêng cho ticket lên lịch sau hạn và panel cạnh Schedule trên màn hình rộng. Các mục cần nguồn vai trò/kỹ năng hoặc phát hiện worklog ngoài catalog vẫn còn giới hạn như tài liệu Capacity.
