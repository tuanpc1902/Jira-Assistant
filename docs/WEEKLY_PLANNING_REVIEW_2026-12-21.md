# Phân tích và kế hoạch nâng cấp Weekly Planning

Ngày: 2026-12-21. Phân tích ban đầu và lộ trình nâng cấp.

**Cập nhật triển khai cùng ngày:** đã bổ sung phạm vi cá nhân, bảng 7 ngày, đọc worklog cá nhân theo yêu cầu, tách nháp/thực tế/kế hoạch, kiểm tra cache và nhiều cảnh báo, gợi ý xem trước/áp dụng có ràng buộc ngày. Chi tiết hành vi ở README và mục bổ sung Weekly trong CAPACITY_PLANNER.md. Những phần còn lại của lộ trình (mục tiêu log riêng, lịch họp/slot giờ, snapshot, đối chiếu thực hiện allocation, khóa và tự chuyển việc) chưa triển khai. Phần hiện trạng bên dưới ghi nhận thời điểm phân tích trước thay đổi.

## Mục tiêu và mức độ xác minh

Nhu cầu được xác nhận: lên kế hoạch tuần tới, đảm bảo thời gian làm việc mỗi ngày, giảm thời gian trống, có căn cứ từ worklog và due date ticket. Nếu tính theo ngày hiện tại của phiên và tuần bắt đầu thứ Hai, tuần tới là 28/12/2026–03/01/2027; lịch nghỉ cuối năm phải được xác nhận.

Đã đối chiếu README, PROJECT_STATUS, contract Capacity, mã Weekly/Capacity, Calendar, đường đọc/ghi worklog dùng chung và tài liệu Jira Cloud chính thức. Chưa có kết nối Jira trong phiên này; chưa đọc ticket, lịch họp hoặc worklog thật của người dùng. Không thể kết luận người dùng đang thiếu việc, thiếu log, hay estimate sai. Mặc định 480 phút/ngày trong code không phải xác nhận lịch làm việc thực tế.

Thông tin cần xác nhận: giờ làm và mục tiêu log từng ngày; ngày nghỉ; họp/support có được log và log vào ticket nào; project và vai trò dev/review/test/support; độ tin cậy của remaining/due date; ticket mẫu và worklog 4–6 tuần. Chỉ thu thập nguồn cần thiết và giữ đúng quyền truy cập.

## Hiện trạng và khoảng thiếu

Luồng hiện tại: Jira → catalog/plan Capacity cục bộ → tổng hợp Weekly → thêm allocation cục bộ → đồng bộ issue property khi người dùng xác nhận ở Capacity. Worklog là luồng riêng. Weekly không gọi Jira hoặc tạo worklog.

| Nội dung | Hiện tại | Hệ quả cho mục tiêu cá nhân |
| --- | --- | --- |
| Phạm vi | Tuần và nhóm cục bộ | Chưa có chế độ tập trung vào tài khoản của tôi |
| Tải công việc | Đọc cache catalog/plan | Không biết ticket/due/remaining có còn mới |
| Giờ | Capacity, allocation và giờ còn lại tổng tuần | Không thấy ngày nào thiếu giờ hoặc tổng tuần đủ nhưng lệch ngày |
| Thực tế | Weekly chưa dùng worklog | Không phân biệt chưa log với chưa có việc làm |
| Xếp nhanh | Một người/ngày/số giờ, chặn vượt capacity | Không kiểm tra ngày bắt đầu, dependency hay hoàn thành trước due |
| Gợi ý Capacity | Dùng phần remaining chưa phân bổ; ưu tiên due sớm, giữ assignee mặc định | Có thể xếp sau due; không xét giờ họp, công việc bị chặn hoặc lịch theo khung giờ |
| Ghi chú | Theo site/tài khoản/tuần | Hữu ích cho họp nhưng chưa có kế hoạch ngày và vòng phản hồi |

Các điểm cần sửa hoặc làm rõ trước khi tự động hóa:

1. **Remaining có thể không giảm khi log:** `shared/jira.ts` gửi tạo/sửa/xóa worklog với `adjustEstimate=leave`; bridge extension chỉ cho các đường ghi tương ứng. Đây là hành vi có chủ ý cần giữ, nhưng nếu remaining không được cập nhật riêng thì kế hoạch sau có thể tiếp tục xếp số giờ cũ. Không tự thay sang trừ estimate trong task này.
2. **Ngày đến hạn chỉ dùng để ưu tiên/cảnh báo:** `suggestSchedule` không chặn các ngày sau due. `addWeeklyAllocation` chỉ kiểm tra sức chứa/ngày thuộc tuần, không nhận metadata due/start. Không được trình bày lịch có đủ giờ là lịch đảm bảo đúng hạn.
3. **Che khuất nhiều lý do:** JSX Weekly ưu tiên chưa estimate, thiếu giờ, trễ, quá hạn rồi chưa giao. Ticket thiếu giờ và quá hạn chỉ hiện lý do đầu. Nên hiển thị nhiều cảnh báo độc lập.
4. **Cache chưa được kiểm tra đầy đủ:** Weekly chỉ kiểm tra key/title/category rồi ép kiểu CapacityIssue. remaining thiếu có thể thành NaN và mất cảnh báo; due sai kiểu có thể lỗi khi sắp xếp. Tái sử dụng validator catalog thay vì tạo contract yếu hơn Capacity.
5. **Thiếu trạng thái dữ liệu:** plan hỏng bị trình bày như chưa có kế hoạch; catalog rỗng/hỏng có thể hiện không có việc cần quyết định. Cần tách thiếu, lỗi, cũ, giới hạn và thành công rỗng.
6. **Cập nhật nhiều tab:** Weekly nghe thay đổi plan/catalog nhưng không nghe catalog-meta, selected-week/group hoặc clear storage. Cảnh báo catalog giới hạn có thể cũ khi metadata đổi riêng. Làm rõ dùng chung lựa chọn khi điều hướng và đồng bộ trực tiếp giữa tab là hai yêu cầu khác nhau.
7. **Hai mốc thời gian:** KPI chỉ tính tuần; thiếu phân bổ tính mọi allocation từ đầu tuần trở đi. Đây phù hợp contract Work hiện tại, nhưng cần hiển thị rõ giờ trong tuần và giờ sau tuần để tránh hiểu nhầm là đã lấp lịch tuần này.

## Nguyên tắc dữ liệu Jira cần giữ

- Original estimate là dự kiến ban đầu; remaining là ước lượng còn lại hiện tại; worklog là thời gian đã ghi. Không mặc định remaining = original − spent. Jira cho phép điều chỉnh remaining riêng và giá trị này không luôn theo original sau khi đã log.
- Worklog của tôi lọc bằng author accountId và thời điểm started; tổng timespent trên ticket có thể bao gồm nhiều người và nhiều kỳ. Không dùng tổng ticket làm giờ cá nhân trong tuần.
- JQL tìm ticket ứng viên, không thay thế đọc worklog phân trang và lọc từng bản ghi. Dùng lại `week`/`report` trong `shared/jira.ts`; ghi nhận giới hạn tìm kiếm, quyền đọc và dữ liệu thiếu. Atlassian hiện nêu giới hạn tìm kiếm worklogDate trên ticket có hơn 1.000 worklog.
- Due date là ngày kỳ vọng hoàn thành, không phải số giờ cần làm hoặc thời điểm bắt đầu. Cần ngày có thể bắt đầu, dependency, thời gian review/test và quy ước hoàn thành của nhóm.
- Remaining của ticket nhiều người cùng làm không mặc nhiên là phần việc của tôi. Cần phần việc cá nhân được xác nhận, tránh xếp trùng parent/subtask hoặc phân bổ đã có của người khác.
- Story points không được tự quy đổi sang giờ khi chưa có quy ước được xác nhận.

## Mô hình phục vụ công việc hằng ngày

Tách ba đại lượng độc lập:

1. Mục tiêu thời gian phải ghi nhận trong ngày theo chính sách thực tế.
2. Sức chứa có thể nhận công việc ticket sau nghỉ, họp và các cam kết cố định.
3. Lượng công việc sẵn sàng làm và khả thi trước hạn.

Ví dụ minh họa, không phải lịch của người dùng: ngày làm 8h, họp 1h và dành 1h xử lý phát sinh thì còn 6h để cam kết ticket. Nếu họp được log, 1h đó đóng góp mục tiêu log nhưng vẫn chiếm thời gian lịch. Khoản dự phòng chỉ là capacity chưa cam kết, không phải worklog đã làm. Nếu cần đủ 8h dự kiến, có thể chọn thêm 1h công việc dự phòng có thật và đánh dấu có thể dời; không cộng cả dự phòng và công việc dự phòng hai lần.

Theo ngày nên hiển thị: mục tiêu; capacity; giờ đã log; nháp; phần kế hoạch còn phải thực hiện; họp/cam kết; chưa có việc; vượt tải; ticket rủi ro. Chưa tải/lỗi worklog phải hiện chưa rõ, không hiện 0h.

Không cộng nguyên allocation vào worklog sau khi đã làm: allocation 4h + worklog thực hiện 2h của chính allocation đó phải thể hiện 2h đã làm và phần còn lại được xác nhận, không trở thành 6h. Cần trạng thái hoặc liên kết đối chiếu; trùng ticket/ngày chỉ là gợi ý khớp, không chứng minh cùng công việc. Worklog không tự động trừ lại remaining Jira lần thứ hai.

Lịch theo ngày và lịch theo giờ là hai cấp khác nhau. Plan hiện chỉ có date/minutes, không thể chứng minh khoảng 14:00–15:00 trống hay bị trùng. Bản đầu tiên xử lý đủ giờ/ngày; chỉ hứa phát hiện khoảng trống theo giờ khi có slot bắt đầu/kết thúc và nguồn họp đáng tin cậy.

## Luồng đề xuất

### Chuẩn bị tuần

1. Chọn tuần, người lập kế hoạch, lịch nghỉ và mục tiêu từng ngày. Nhận biết thành viên Capacity có accountId trùng tài khoản hiện tại; nếu không khớp, yêu cầu mapping rõ.
2. Tải hoặc xác nhận snapshot Jira, hiển thị nguồn, truy vấn, thời điểm và độ đầy đủ.
3. Tập hợp việc đang được giao, việc chuyển tiếp, phần review/test/support được xác nhận và backlog dự phòng được phép làm. Không tự nhận việc của người khác để lấp giờ.
4. Đọc worklog cá nhân lịch sử theo kỳ riêng để biết phân bổ công việc và phát sinh. Ticket đã Done hoặc đã chuyển assignee vẫn có thể có worklog cá nhân cần tính.
5. Rà ticket thiếu remaining, remaining=0 nhưng chưa Done, thiếu due, đang blocked hoặc scope nhiều người. Cho nhập ước lượng cá nhân cục bộ có nguồn, ngày xác nhận và ghi đè rõ; không ghi Jira ngầm.
6. Xem trước gợi ý theo ngày với giải thích vì sao chọn việc, giờ nào thiếu và hạn nào không thể đáp ứng. Người dùng chỉnh, khóa các phần đã cam kết rồi áp dụng.

### Lập lịch

- Ràng buộc cứng: capacity ngày; ngày nghỉ; không xếp ngày đã qua khi lập lại lịch; giữ phần đã khóa; không đụng allocation ngoài phạm vi; không tự đổi assignee; chỉ xếp việc sẵn sàng.
- Ưu tiên có thể cấu hình: deadline và độ thiếu thời gian trước hạn, công việc đang dở, priority, mức cam kết và giảm chuyển ngữ cảnh. Ticket ít gấp có thể cần làm sớm nếu khối lượng lớn.
- Kiểm tra khả thi: so effort được xác nhận với capacity còn trống từ ngày có thể bắt đầu đến due, sau các cam kết hiện có. Khi nhiều ticket tranh cùng capacity, kiểm tra lại lịch tổng thể; phép kiểm tra từng ticket độc lập chỉ là cảnh báo sơ bộ.
- Tách lịch trước hạn và phần trễ dự kiến. Với ticket đã quá hạn, vẫn cho lập kế hoạch phục hồi nhưng luôn giữ nhãn quá hạn; không làm như lịch mới giải quyết được hạn cũ.
- Khi đủ việc chính, dùng việc dự phòng đã xác nhận để lấp ngày thiếu. Khi không đủ việc hoặc thiếu estimate, báo chính xác thiếu bao nhiêu và cần quyết định gì. Không kéo dài estimate để làm đẹp mức sử dụng.
- Với thuật toán heuristic, thông báo “chưa xếp được với phương án này”, không khẳng định vô nghiệm nếu chưa chứng minh. Cho thử phương án thay thế hoặc chỉnh thủ công.

### Trong tuần và kết tuần

- Đầu ngày: đọc lại trạng thái/due/remaining và chỉ đề xuất điều chỉnh phần tương lai chưa khóa.
- Kết ngày: đối chiếu kế hoạch với worklog, nhận diện đã làm chưa log, chưa làm và phát sinh; người dùng xác nhận việc chuyển ngày. Không suy ra năng suất thấp chỉ vì thiếu log.
- Chuyển allocation thành nội dung điền sẵn ở editor hiện có; kiểm tra giờ bắt đầu/thời lượng thực tế, lưu nháp hoặc gửi theo thao tác người dùng. Không tạo worklog tự động từ kế hoạch.
- Cuối tuần: giữ snapshot kế hoạch đã chốt và lịch sử thay đổi, so actual theo ticket/ngày; worklog chưa đầy đủ phải được gắn nhãn. Đề xuất điều chỉnh ước lượng chỉ khi nhóm công việc tương đồng và đủ mẫu.

## Lộ trình và điều kiện nghiệm thu

| Giai đoạn | Phạm vi | Điều kiện hoàn thành |
| --- | --- | --- |
| 0 — Chốt dữ liệu cá nhân | Lịch/target/log policy, project, ticket mẫu, quy ước remaining và due | Biết đủ giờ nghĩa là gì; xác định nguồn thật và phần còn thiếu |
| 1 — Bản phục vụ lập tuần tới | Chế độ Tôi, 7 ngày, thiếu/vượt từng ngày, độ mới dữ liệu, nhiều cảnh báo, validation cache; xếp tay dùng allocation hiện có | Tổng tuần khớp ngày; đúng ngày nghỉ; không nhầm log/nháp/plan; lỗi dữ liệu không thành 0 |
| 2 — Gợi ý có ràng buộc | Tái sử dụng và mở rộng scheduler chung, kiểm tra trước hạn/start/blocked, khóa phần đã chốt, công việc dự phòng | Không vượt capacity hoặc sửa phần khóa; hiện thiếu việc và phần trễ; áp dụng hai lần không sinh trùng ngoài ý muốn |
| 3 — Vòng phản hồi thực tế | Tích hợp worklog cá nhân, đối chiếu, chuyển việc, snapshot và editor worklog | Không cộng đôi allocation/actual; sửa/xóa worklog được phản ánh; không mất lịch sử khi lập lại |
| 4 — Lịch theo giờ và học từ lịch sử | Slot, giờ nghỉ/họp, dependency chi tiết, phân tích mẫu lịch sử | Không trùng giờ; phát hiện khoảng trống thật; dữ liệu thiếu được gắn độ tin cậy |

Đề nghị triển khai 1 trước, sau khi hoàn tất 0. Phần tối thiểu của 2 hữu ích ngay tiếp theo; không chờ AI hoặc tích hợp lịch bên ngoài để sử dụng. Không ước lượng ngày công triển khai khi chưa chốt nguồn Jira, schema và tiêu chí UI.

## Kiến trúc và kiểm thử cần thiết khi triển khai

- `WeeklyPlanning` điều phối; tách bảng ngày, danh sách công việc và preview. `shared/weeklyPlanning.ts` giữ selectors/quy tắc thuần; scheduler dùng chung Capacity, không nhân đôi business rules.
- Tái sử dụng `shared/jira.ts`, `shared/capacityJira.ts`, `capacityPersistence`, `calendarData`, editor Worklog. Web-extension cùng API/model, không tự mở rộng permission.
- Allocation hiện có tiếp tục là nguồn kế hoạch dự kiến. Mục tiêu, khóa, mapping actual và snapshot mới cần contract/version/migration được review riêng; không sửa ý nghĩa schema/key cũ ngầm. Snapshot/họp riêng tư không đưa vào issue property allocation.
- Phút nguyên nội bộ; giây Jira chỉ đổi ở biên; ngày kế hoạch theo date-only, worklog theo múi giờ và started. Cache theo site/account/range; đọc phân trang, giới hạn concurrency, hiển thị lỗi từng phần và trạng thái stale.
- Test nghiệp vụ: tuần đủ nhưng ngày thiếu; nghỉ/nửa ngày/cuối năm; estimate null/0; remaining giữ nguyên sau log; log người khác; ticket Done/đổi assignee có actual; parent/subtask; deadline bất khả thi; blocked; lịch có sẵn ngoài tuần; sửa/xóa worklog; nhiều tab/revision; apply hai lần; lỗi phân trang; không cộng đôi.
- Browser mock: xem thật desktop/vùng hẹp, VI/EN, light/dark, zoom, keyboard/focus, dữ liệu dài, loading/empty/error, preview và hủy. Sau đó mới xác minh đọc trên Jira thật. Mock không chứng minh quyền hoặc độ đầy đủ Jira.

## Nguồn đối chiếu

- [Atlassian: Log time on a work item](https://support.atlassian.com/jira-software-cloud/docs/log-time-on-an-issue/): estimate, worklog, quyền và điều chỉnh remaining.
- [Atlassian: Time remaining not updating after changing original estimate](https://support.atlassian.com/jira/kb/time-remaining-not-updating-after-changing-original-estimate-in-jira-cloud/): original và remaining không luôn đồng bộ sau khi log.
- [Jira REST API v3: Issue worklogs](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-worklogs/): phân trang, dữ liệu worklog và tham số điều chỉnh estimate.
- [Atlassian: Schedule a work item](https://support.atlassian.com/jira-software-cloud/docs/schedule-an-issue/): ý nghĩa due date và quyền lập hạn.
- [Atlassian: JQL fields](https://support.atlassian.com/jira-software-cloud/docs/jql-fields/): worklogAuthor/worklogDate và giới hạn tìm kiếm.

## Kiểm tra thực sự trong lượt phân tích

`./node_modules/.bin/tsc --noEmit` đạt. `node --test tests/weeklyPlanning.test.ts tests/capacity.test.ts tests/capacitySelectors.test.ts tests/calendarData.test.ts` đạt, runner báo 4/4 file thành công. Các test hiện có không xác nhận các luồng nâng cấp đang đề xuất.

Không sửa source, không build, không ghi Jira. Chưa kiểm tra trực quan: không tìm thấy harness dependency `.local/tools/node_modules/playwright-core/index.mjs` và không có chromium/google-chrome trên PATH. `git diff --check` toàn repo báo whitespace có sẵn trong `.idea`; giữ nguyên các thay đổi của người dùng. Kiểm tra tài liệu mới được ghi riêng trong báo cáo bàn giao.
