# Rà soát chi tiết bộ lọc Capacity — 2026-12-19

Phạm vi: đọc source và contract hiện tại của Capacity, JQL builder và Dev Team fields. Không thay đổi hành vi ứng dụng; chưa thử giao diện hoặc Jira thật. Kiểm tra đọc mã: `node tests/jqlBuilder.test.ts` đạt 2/2; `git diff --check` đạt. Mọi nhận định dưới đây là về source hiện tại.

## Bốn lớp phạm vi đang chồng nhau

| Lớp | Điều khiển | Thực sự ảnh hưởng |
| --- | --- | --- |
| Catalog Jira | JQL, Dev Team Jira, nút Tải từ Jira | Danh sách ticket `issues`, metadata, và remote allocation của ticket được tải. Tối đa 1.000 ticket. Đổi form chưa đổi catalog cho tới khi tải. |
| Ticket hiển thị | Project, fix version, parent, từ khóa, Chỉ Done, Dev Delivered | `matchesIssue` lọc ticket ở Work, thẻ Schedule, danh sách Unplanned và một phần đối chiếu. Không loại giờ khỏi KPI tải của người. |
| Người hiển thị | Team cục bộ, tìm người, Chỉ quá tải | People, Heatmap, hàng Schedule và mẫu số/tử số KPI theo người. Work hiện không áp dụng lớp này. |
| Thời gian | Tuần | Phân bổ/KPI theo tuần, nhưng Work tính giờ đã phân bổ từ đầu tuần trở đi; Unplanned cũng trừ phân bổ từ đầu tuần trở đi. |

`Dev Team` trên Jira là trường ticket dùng để tạo JQL; `Team` ở thanh chính là nhóm thành viên cục bộ. Chúng có cùng chữ “team” nhưng khác dữ liệu và tác động.

## Phát hiện ưu tiên

### P0 — Các màn hình không cùng phạm vi khi dùng một bộ lọc

- Chọn Team/tìm người/Chỉ quá tải sẽ đổi People, Heatmap và Schedule, nhưng Work vẫn liệt kê tất cả ticket trong catalog theo `matchesIssue`. `unplanned` lại dùng assignee để suy ra team, nên ticket của người khác bị ẩn nhưng **mọi ticket chưa giao** vẫn được giữ khi đã chọn team hoặc tìm người. Bằng chứng: `members` và `rows` trong `src/CapacityPlanner.tsx` khoảng dòng 415–426, Work khoảng 1364, Unplanned khoảng 469–475. Trong họp, cùng một bộ lọc có thể tạo ba danh sách khác nhau mà không có nhãn phạm vi.
- Đối chiếu worklog chọn tối đa 100 ticket từ `scopeRows` **trước khi lọc người**, rồi mới thêm ticket trong catalog. Nếu nhóm khác chiếm 100 vị trí đầu, nút đối chiếu vẫn tải nhưng bảng của team đang chọn có thể rất ít hoặc rỗng. Bằng chứng: `comparisonCandidates` khoảng dòng 407–411 so với `members` dòng 415 và `actualRows` dòng 437–445.

### P0 — Có thể hiểu nhầm dữ liệu cũ là dữ liệu của filter mới

- Chọn bộ lọc đã lưu đổi JQL và Dev Team trên form, nhưng không gọi `loadJira`; các bộ lọc client áp dụng ngay trên catalog cũ. Dòng “phạm vi chưa tải” đã có, nhưng nằm trong chuỗi trạng thái dài và không chặn xem kết quả. Bằng chứng: `applySavedFilter` khoảng 871–880, `loadJira` khoảng 565–607, trạng thái khoảng 996–999.
- Khi mở Capacity, tự phát hiện Dev Team chỉ gọi `catalogOnly: true`, thay danh sách ticket mà không tải remote allocations. Dòng trạng thái vẫn ghi catalog đã tải, không phân biệt “chỉ metadata” với “đã tải kế hoạch Jira”. Bằng chứng: khoảng dòng 248–258 và vòng đọc remote ở 585–590.
- Sau nhập backup, `issues` được thay nhưng `loadedQuery`/`loadedAt` vẫn giữ lần tải trước trong phiên. Dòng trạng thái có thể gắn JQL/thời điểm Jira cũ cho catalog vừa nhập. Bằng chứng: `applyImport` khoảng dòng 771–783.

### P1 — Một số điều khiển dễ tạo kết quả rỗng hoặc sai kỳ vọng

- **Chỉ ticket hoàn thành** chỉ lọc catalog đã tải. JQL Planning mặc định loại Done, nên bật checkbox này trước khi tải preset Review thường cho danh sách rỗng. Bằng chứng: `defaultJql` và `matchesIssue` dòng 397, preset Review khoảng 1096–1097.
- Nút **Đặt lại** chỉ xóa bộ lọc hiển thị; giữ JQL và Dev Team. Tên nút không nói rõ phạm vi reset. Bằng chứng: khoảng dòng 1171–1188.
- Danh sách option Project/version/parent lấy từ catalog hiện tại, nên giá trị trong bộ lọc đã lưu có thể không có trong select sau khi đổi JQL. Lúc đó select không thể hiện rõ giá trị đang lọc, nhưng `matchesIssue` vẫn dùng nó. Bằng chứng: `applySavedFilter` 876–879, option khoảng 1115–1145.
- `devTeamApplied` chi phối việc có ẩn allocation của ticket ngoài catalog hay không. Khi có Dev Team, chúng bị ẩn khỏi Schedule; khi bỏ Dev Team, allocation ngoài catalog có thể hiện lại dù Work chỉ có ticket trong catalog. Bằng chứng: `matchesIssue` dòng 393, `setDevTeamApplied` 600, Work 1364.

### P2 — Bộ lọc không lưu đủ ngữ cảnh cuộc họp

- Filter đã lưu không giữ tuần, không giữ chế độ xem, không giữ trạng thái catalog đã áp dụng. Điều này có thể là chủ ý, nhưng tên “bộ lọc” hiện bao gồm cả JQL server và filter client mà không báo bước tải lại.
- Trường JQL trong Advanced và Dev Team ở thanh chính đều ảnh hưởng cùng truy vấn; nút “Áp dụng lọc Dev Team” thực tế tải lại **toàn bộ** JQL và remote property, không chỉ áp Dev Team. `addDevTeamToJql` có test cho OR/ORDER BY nhưng không có test UI cho chuyển filter và scope chéo.

## Contract bộ lọc đề nghị

1. Chia rõ **Nguồn Jira** (JQL + Dev Team, nhấn Tải), **Người** (team cục bộ/tìm người/quá tải), **Ticket** (project/version/parent/status/từ khóa) và **Tuần**. Mỗi nhóm có số lượng kết quả và nút reset riêng.
2. Lưu `loadedQuery`, thời điểm, nguồn catalog (`Jira metadata`, `Jira đầy đủ`, `backup`, `cache`) và trạng thái giới hạn kết quả cùng catalog. Khi form nguồn khác bản đã tải, khóa hoặc làm mờ số liệu theo ticket cho đến khi tải lại, đồng thời để KPI tải toàn bộ vẫn xem được.
3. Tạo một hàm chọn `visibleMembers` và `visibleIssues` dùng chung cho Work, Unplanned, đối chiếu và Schedule; quy định rõ ticket chưa giao xuất hiện khi chọn team nào. Cho phép một chế độ “việc chưa giao của Dev Team Jira” tách khỏi bộ lọc người cục bộ.
4. Cho phép status `Tất cả / Chưa hoàn thành / Đã hoàn thành` trên catalog phù hợp; nếu catalog Planning không chứa Done, chuyển sang Done phải yêu cầu tải nguồn Review.
5. Đối chiếu lấy 100 ticket **sau** khi áp cùng phạm vi người/ticket; hiện rõ số ticket bị bỏ qua. Tách kết quả “không có worklog” và “không được đưa vào truy vấn”.
6. Thử các kịch bản UI: đổi bộ lọc lưu khác JQL, đổi team cục bộ khi có ticket chưa giao, bật Done trên catalog Planning, nhập backup sau khi tải Jira, thay Dev Team rồi bỏ lọc, và đối chiếu khi >100 ticket nhiều nhóm.

## Trạng thái sau triển khai

Đã sửa trong source cùng ngày: dùng phạm vi người/ticket chung cho Work, Unplanned, Schedule và đối chiếu; chọn rõ việc chưa giao khi lọc người; chọn status ba mức; thêm banner khi nguồn Jira chưa được tải đầy đủ; phân biệt nguồn catalog; reset riêng nguồn và bộ lọc hiển thị; lưu tuần trong filter; giữ option đã lưu khi catalog mới thiếu giá trị. Bảng phát hiện trên mô tả trạng thái **trước** khi sửa. KPI toàn bộ tải theo người vẫn tách khỏi bộ lọc ticket theo contract trong `docs/CAPACITY_PLANNER.md`. Chưa kiểm tra trên trình duyệt/Jira thật.
