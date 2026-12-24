# Capacity Planner

Capacity Plan là một trang trong sidebar, gồm bốn tab nội bộ: People, Work, Heatmap và Schedule. Mỗi lần chỉ hiển thị một view; tuần, bộ lọc và dữ liệu kế hoạch được giữ khi chuyển tab.

## Bố cục hiện tại - 2026-12-23

Mục này mô tả giao diện đang dùng. Các mục có ngày cũ hơn bên dưới là nhật ký thay đổi; nếu khác nhau thì theo mục này.

1. **Thanh công cụ:** bốn view, đồng bộ, thành viên & giờ làm, kế hoạch và thực tế, xuất bản sao, thêm phân bổ.
2. **Thẻ phạm vi:** tuần, nhóm thành viên, tìm người, chỉ người quá tải; dưới là số người/ticket đang xem, số ticket chưa giao đang ẩn (có nút Hiện/Ẩn), nguồn dữ liệu và nút tải lại. Hai nút mở bảng **Bộ lọc ticket** (kèm bộ lọc đã lưu) và **Nguồn Jira** (Dự án, Team trên Jira, Trạng thái, Người được giao; JQL nằm trong mục nâng cao); mỗi lần chỉ mở một bảng.
3. **Chỉnh sửa chưa đồng bộ:** chỉ hiện sau khi tải Jira mà máy còn thay đổi chưa đồng bộ. Mục này ở ngay dưới thẻ phạm vi để thông báo nổi không che nút.
4. **KPI và Còn đủ chỗ không?**, bảng đối chiếu nếu đang mở (đóng được), rồi tới view, **Chưa lên lịch** và ghi chú lưu cục bộ.

- Catalog tải từ Jira hoặc nhập từ bản sao được giữ khi mở lại trang. Tự nhận diện Dev Team chỉ điền gợi ý, không thay catalog đó; muốn đổi phải bấm **Tải phạm vi Jira**. Dev Team của lần tải trước được trả về đúng ô riêng, nên đổi các ô khác không làm mất team.
- **Ô chọn ở Nguồn Jira** đều có tìm kiếm và danh sách gợi ý. Dự án và trạng thái đọc từ Jira khi mở bảng; người được giao gồm thành viên, người có trong catalog và kết quả tìm trên Jira. Trạng thái có hai nhóm *Chưa hoàn thành*, *Đã hoàn thành* và từng trạng thái cụ thể.
- JQL là giá trị duy nhất được lưu; ô chọn được đọc ngược từ JQL (`src/capacityScope.ts`). JQL có điều kiện khác thì ba ô Dự án, Trạng thái, Người được giao bị khóa và ghi "Theo JQL", không hiển thị sai.
- **Bộ lọc ticket** chỉ hiện ô có thể thu hẹp dữ liệu đang có. Ticket cha hiện kèm tiêu đề; catalog tải trước đây cần tải lại để có tiêu đề của ticket cha nằm ngoài catalog.
- Catalog và metadata (JQL, thời điểm) được lưu thành một cặp. Nếu trình duyệt hết chỗ, cặp cũ được giữ và ứng dụng báo lỗi lưu.
- **Dev Delivered** được đặt trong **Thành viên & giờ làm → Quy tắc Dev Delivered**. Bộ lọc tương ứng chỉ hiện khi có ít nhất một trạng thái.
- Bấm ô ngày ở People mở đúng người/ngày đó trong Schedule. Schedule chỉ tự cuộn tới hôm nay khi cột này chưa nằm trong khung.
- Thanh tải của People tô theo mức của cả tuần; nhãn "Quá tải n ngày" cho biết có ngày vượt dù cả tuần còn trống.
- Xóa, nhập bản sao và dùng bản Jira đều có hộp xác nhận nêu rõ mục bị ảnh hưởng và nút Hủy.

Cập nhật giao diện tab: 2026-12-19. Đã chạy `npx tsc --noEmit` và `git diff --check`; không chạy test hay build. Chưa kiểm tra trực quan trên extension hoặc kết nối Jira thật.

Rà UI theo `UI-incorrect.png`: cụm bộ lọc Dev Team không dùng lưới `auto-fit` nữa vì lưới này tạo nhiều cột hẹp và đẩy nút tải sang cột kế. Các trường hiện co giãn theo hàng, giới hạn chiều rộng trên desktop và xếp dọc trên màn hình hẹp. Dòng trợ giúp được đặt dưới hàng điều khiển để nút tải thẳng hàng với input. `npx tsc --noEmit`, `git diff --check` và parse locale VI/EN đạt; không chạy test/build. Chưa kiểm tra trực quan trên extension hoặc Jira thật.

**Dev Team (Jira):** có hai kiểu trường cần phân biệt. Custom field do công ty tạo có thể tên `Dev Team`; Team field chuẩn của Jira thường tên `Team` và có schema `com.atlassian.teams:rm-teams-custom-field-team`. Extension gọi Jira `GET /field` để nhận diện trường, rồi `POST /search/jql` để đọc ID/tên giá trị từ tối đa 500 ticket được giao cho tài khoản hiện tại, kể cả ticket đã hoàn thành. Nút **Tải lại danh sách** gọi lại hai nguồn này và danh sách dự án, trạng thái; nó không cập nhật trường Team trên ticket.

Danh sách gợi ý là các giá trị tìm thấy trên ticket của bạn, **không phải danh bạ đầy đủ của tổ chức**. Team chưa xuất hiện trên ticket được giao cho bạn sẽ không có trong danh sách; khi cần, thêm điều kiện đó vào **JQL nâng cao**. Người dùng chỉ chọn tên team; ứng dụng tự dùng đúng field ID và toán tử (`~` cho trường dạng text, còn lại `=`). Nếu nhiều trường có team, tên trường hiện cạnh tên team. Nếu có nhiều team, ứng dụng không tự đoán. Ô **Nhóm thành viên** cạnh bộ lọc tuần vẫn là nhóm người trong roster Capacity cục bộ, độc lập với Jira Team field. Từ 2026-12-24, khi tải với một Team đã chọn, người được giao chưa có nhóm nhận tên Team đó làm nhóm, nên ô Nhóm thành viên liệt kê được Team; nhóm đã đặt tay không bị đổi. Chưa có nhóm nào thì ô ghi rõ cách tạo. Ô **Tìm người** gợi ý tên trong roster (theo nhóm đang chọn).

Jira Team field là custom field một lựa chọn; REST trả object gồm ID và tên. JQL của trường chuẩn dùng Team ID/UUID. Muốn đồng bộ toàn bộ danh bạ team cần endpoint Teams riêng cùng thông tin organization/site phù hợp; Capacity hiện chỉ dùng Jira issue API và không giả định người dùng có quyền quản trị tổ chức. Tham khảo [Team field REST](https://developer.atlassian.com/platform/teams/components/team-field-in-jira-rest-api/) và [Teams public REST API](https://developer.atlassian.com/platform/teams/components/team-public-rest-api/).

**Đồng bộ lên Jira:** có thể ghi allocation hoặc shared calendar property trên ticket không được giao cho người đăng nhập. Jira quyết định quyền ghi; ứng dụng vẫn kiểm tra revision và đọc lại property sau khi ghi.

Ngày cập nhật nội dung nền: 2026-12-15; bổ sung phân tích Dev Team: 2026-12-19.

Capacity hiện là một trang trong sidebar với bốn tab nội bộ People, Work, Heatmap và Schedule. Chúng dùng chung kế hoạch, tuần và bộ lọc khi chuyển tab. Màn Capacity bỏ heading/subtitle lặp với thanh tên view bên trong. Bộ lọc chính giữ tuần, dev team/nhóm, tìm người và quá tải; JQL cùng project/version/parent/từ khóa ticket/trạng thái nằm trong bộ lọc nâng cao có chevron mở/đóng. Có thể chọn thêm **Dev Delivered** sau khi cấu hình status Jira tương ứng trong **Thành viên & giờ làm**. Nếu tài khoản Jira hiện tại đã có trong roster và có group, filter mặc định chọn group của người đó. Avatar hiển thị trên từng người ở People, Heatmap, Schedule và danh sách thành viên; ảnh lấy từ Jira khi tải assignee, người chưa có avatar dùng chữ cái đầu. Team là trường nhóm trong roster cục bộ; có thể tìm Jira Group, xem trước và nhập thành team cục bộ. Có thể chia sẻ roster/capacity calendar với người khác bằng issue property trên một ticket neo. Các control dùng chung chiều cao, khoảng cách, màu nền/viền theo theme; ở tablet/mobile lưới chuyển sang ít cột.

## Cách bắt đầu

1. Mở tab **Kế hoạch nguồn lực / Capacity planner**.
2. Kết nối Jira, mở **Nguồn Jira**, chọn dự án/team cần quản lý rồi bấm **Tải phạm vi Jira**. Phạm vi mặc định là các ticket chưa hoàn thành, kể cả chưa có assignee; tối đa 1.000 ticket mỗi lần tải. Mỗi assignee được thêm thành viên theo accountId. Người chưa có ticket có thể được thêm trong **Thành viên & giờ làm**.
3. Đặt nhóm, giờ làm theo thứ và ngày nghỉ/ngoại lệ cho từng người. Mặc định là 8 giờ từ thứ Hai đến thứ Sáu. Nhóm là cách tổ chức cục bộ. Nó không tự lấy từ Atlassian Teams; chỉ người chưa có nhóm mới nhận tên Team trên Jira đã dùng để tải.
4. Chọn tuần, thêm phân bổ và xem cùng dữ liệu ở People, Heatmap hoặc Schedule.
5. Chọn **Đồng bộ kế hoạch**, kiểm tra danh sách ticket rồi xác nhận. Chỉ các ticket được chọn được ghi lên Jira.
6. Xuất bản sao JSON định kỳ. Bản sao giữ cả thành viên, lịch nghỉ, mốc và metadata ticket; web và extension lưu trên hai origin riêng.
7. Nếu cần dùng chung roster, mở **Thành viên & giờ làm** rồi tìm mục **Lịch capacity dùng chung**. Nhập mã ticket Jira để lưu calendar property và chọn **Tải lịch dùng chung** hoặc **Chia sẻ lịch hiện tại**. Bản tải về có phần xem trước số người/mốc và nút áp dụng; phát hành cần xác nhận thông tin sẽ nằm trong issue property. Khi đang có bản tải về chưa áp dụng, cần áp dụng hoặc đổi ticket neo trước khi phát hành. Allocation vẫn được đồng bộ trên từng ticket như trước.

Không cần Jira để tạo thành viên, phân bổ bằng mã ticket, lịch nghỉ hoặc xem ba màn hình. Khi chưa kết nối, không có thao tác tải/ghi Jira.

## Tính năng nâng cao

- **Bộ lọc đã lưu:** mở **Bộ lọc ticket**, đặt tên rồi lưu. Bộ lọc giữ team, người tìm, project, fix version, parent, query, quá tải, Done và JQL. Lưu theo site/tài khoản trên trình duyệt; tối đa 50 mục. Chọn lại để phục hồi, có thể cập nhật hoặc xóa.
- **Gợi ý xếp lịch:** mở **Chưa lên lịch** rồi chọn **Gợi ý xếp lịch**. Chọn khoảng ngày, xem trước các slot theo năng lực còn lại và xác nhận để thêm phân bổ cục bộ. Gợi ý tôn trọng giờ khả dụng, tải hiện có, team đang chọn và ưu tiên ticket gần hạn/assignee khi phù hợp. Không vượt capacity; phần chưa xếp đủ và ticket chưa có estimate được liệt kê. Không ghi Jira tự động.
- **Nhập Jira Group:** trong **Thành viên & giờ làm**, tìm group Jira, tải roster active, kiểm tra danh sách rồi nhập vào tên team cục bộ. Người đã có trong plan được cập nhật tên/avatar/team; giờ làm, nghỉ và phân bổ hiện có được giữ. Tối đa 1.000 người mỗi lần, phần xem trước tối đa 100. Jira chỉ được đọc; membership không thay đổi. Jira cần cấp global permission **Browse users and groups** cho tài khoản hiện tại. Xem [Jira Groups API](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-groups/).
- **Dev Delivered:** chọn một hay nhiều status hiện có trong metadata ticket đã tải. Bộ lọc **Chỉ Dev Delivered** chỉ giữ ticket có một status được chọn; không tự suy luận từ Jira status category hoặc custom field.
- **Kế hoạch và thực tế:** mở trực tiếp trong Capacity hoặc qua **Báo cáo → Tiến độ Jira**. Lối tắt chỉ chuyển màn hình và giữ phạm vi Capacity đang lưu; bấm nút trên thanh Capacity để tải worklog của tối đa 100 ticket trong catalog/bộ lọc hiện tại, ưu tiên ticket có allocation trong tuần. Bảng tổng hợp giờ dự kiến và worklog thực tế theo accountId/ticket, kèm chênh lệch `thực tế - dự kiến`. Người thực hiện cần có trong roster đang lọc để hiện trong bảng. Đây là truy vấn đọc; không thay đổi Jira, allocation hay worklog. Nếu cần thêm ticket, thu hẹp bộ lọc rồi tải lại.

## Bốn màn hình

### People

- Chọn tuần, lọc nhóm, tìm người và lọc người quá tải.
- KPI gồm giờ phân bổ, capacity, mức sử dụng có trọng số, số người quá tải, ticket chưa lên lịch và ticket có rủi ro.
- Thẻ từng người có tổng giờ, phần trăm, nhãn tải, giờ còn trống/vượt khả năng, mã ticket và các ô ngày.
- Một người có thể còn giờ trống trong tuần nhưng quá tải ở một ngày; khi đó vẫn có nhãn cảnh báo.
- Sửa thành viên để đặt nhóm, giờ theo thứ và ngoại lệ theo khoảng ngày, kể cả nghỉ nửa ngày.

### Work / Theo ticket

- Xem ticket trong catalog Jira đã tải theo phạm vi JQL, gồm status, người được giao, remaining, giờ đã phân bổ từ đầu tuần đang chọn, phần thiếu, hạn và điểm cần xử lý. Có nút thêm phân bổ ở từng hàng.
- Preset Review có thể tải ticket Done; Work hiển thị cả các ticket này, còn danh sách Unplanned chỉ gồm ticket chưa Done.

### Heatmap

- Ma trận thành viên × 7 ngày; đổi đơn vị giữa phần trăm và giờ.
- Hàng cuối tính tổng giờ và tỷ lệ `tổng phân bổ / tổng capacity`, không lấy trung bình đơn giản của tỷ lệ từng người.
- Màu có chú giải và chữ: Available <50%, Balanced 50–<85%, At capacity 85–100%, Over allocated >100%.
- Ngày capacity = 0 hiển thị `-` nếu không có phân bổ; `∞` và cảnh báo nếu vẫn có giờ. Ngày nghỉ/giảm giờ có nhãn riêng; màu tải vẫn ưu tiên cảnh báo nếu quá tải.
- Bấm một ô để thêm phân bổ; hàng tiêu đề, hàng tổng và cột người cố định trong vùng cuộn.

### Schedule

- Timeline theo người và ngày; có giờ theo ngày/tuần, thẻ ticket, note, trạng thái, hạn Jira và fix version.
- Thêm phân bổ ở ô ngày, bấm thẻ để sửa hoặc kéo thẻ sang người/ngày khác. Sửa qua modal là lựa chọn tương đương cho bàn phím/thiết bị không kéo thả.
- Chọn khoảng ngày để tạo nhiều phân bổ, số giờ nhập là **mỗi ngày**. Tùy chọn chỉ ngày làm việc bỏ qua các ngày capacity bằng 0.
- Trong hộp thoại thêm phân bổ, tìm ticket bằng mã hoặc tiêu đề; danh sách gợi ý hiển thị đủ chiều rộng của form để đọc mã và tên ticket.
- Đổi độ rộng ngày, về tuần hiện tại, xem mốc Release/QAT/UAT do người dùng đặt trong thiết lập.
- Unplanned liệt kê thời lượng remaining chưa được phân bổ từ đầu tuần đang xem trở đi; ticket không có remaining được ghi rõ chưa có estimate, không tự đoán thời lượng.
- Chọn **Mở chi tiết Jira** để cập nhật trường hoặc workflow qua màn hình ticket hiện có. Tải lại metadata planner sau khi sửa Jira.
- Bộ lọc project, parent/epic, fix version, mã/tiêu đề, category Done và Dev Delivered áp dụng chung cho ba màn hình. Parent là quan hệ cha Jira trả về; không tự suy diễn toàn bộ cây epic.

### Schedule - chế độ Theo Jira (2026-12-24)

Công tắc **Kế hoạch / Theo Jira** ở thanh trên Schedule. **Kế hoạch** là bảng allocation như trên. **Theo Jira** đặt ticket theo trường Jira, chỉ để xem; không tạo, sửa allocation và không ghi Jira. Mỗi ticket là một thanh kéo qua các ngày nó chiếm; thanh chồng thời gian xếp thành nhiều làn.

- **Trường đọc thêm khi tải catalog:** trường số tên `Man days` (`Man-days`, `Mandays`, `Man day`) và trường ngày/giờ tên `Dev Due Date`, tìm theo tên như `Start date`. Hai trường là tùy chọn trong catalog (`manDays`, `devDue`); catalog cũ vẫn đọc được nhưng phải **Tải lại từ Jira** mới có dữ liệu.
- **Open, Dev To Do, In Progress** và mọi status thuộc nhóm To Do của Jira: bắt đầu ở Start date, kéo dài số ngày làm việc bằng Man days. Ngày làm việc theo lịch của người được giao (bỏ cuối tuần, ngày nghỉ); bắt đầu vào ngày nghỉ thì dời sang ngày làm tiếp theo. Mỗi man day tính 8h tải; phần lẻ (2.5) tính theo tỷ lệ ở ngày cuối.
- **Code Review và mọi status sau đó, kể cả Done:** nằm ở một cột ngày Dev Due Date, tải bằng remaining estimate (không có thì 0h). Dùng công tắc Dev Delivered hoặc bộ lọc trạng thái để ẩn ticket đã bàn giao.
- **Tải ngày/tuần** của chế độ này lấy từ các thanh trên, của mọi ticket được giao cho người đang hiển thị (kể cả ticket đang bị bộ lọc ẩn), so với giờ làm của người đó. Không cộng với allocation.
- Thanh có viền đứt ở mép trái/phải khi bắt đầu trước hoặc kéo dài sau tuần đang xem; chữ trên thanh bám theo cột tên khi cuộn ngang. Thanh phát triển kết thúc sau Dev Due Date (hoặc hạn Jira nếu không có) được tô đỏ và ghi **Kết thúc sau hạn**.
- Ticket thiếu trường cần cho giai đoạn của nó (Start date, Man days hoặc Dev Due Date) không bị đoán vị trí; chúng nằm trong danh sách **N ticket chưa đặt được trên lịch Jira** dưới bảng.
- Giới hạn: tên status và tên trường cố định theo quy ước trên, chưa có thiết lập riêng. Chỉ ticket của người có trong roster mới hiện. KPI, Heatmap, People, bộ lọc **Chỉ quá tải** và Can this fit? vẫn tính theo allocation. Bấm ô ngày từ People sẽ chuyển Schedule về chế độ Kế hoạch.

## Can this fit?

Nhập người, mã ticket, số giờ và khoảng ngày (tối đa 366 ngày). Ở đây và ở Gợi ý xếp lịch, ngày bắt đầu mặc định là hôm nay nếu đang xem tuần hiện tại, còn lại là thứ Hai của tuần đang xem. Phép tính trừ toàn bộ phân bổ hiện có của người đó, kể cả ticket đang bị ẩn bởi bộ lọc, rồi xếp từ ngày sớm nhất có giờ trống. Lịch nghỉ, nửa ngày và ngày cuối tuần được tính theo cấu hình người đó. Chỉ cho áp dụng khi đủ toàn bộ thời lượng; không âm thầm tạo kế hoạch thiếu giờ.

## Mô hình và công thức

- Tất cả thời lượng là số nguyên phút. Date là ngày ISO `YYYY-MM-DD`; phép cộng ngày dùng UTC cho date-only để không lệch vì DST. Ngày trong giao diện không tự chuyển múi giờ của người khác.
- `Member`: accountId hoặc ID cục bộ, tên, nhóm, 7 giá trị phút khả dụng (Chủ nhật trước), ngoại lệ theo ngày.
- `Allocation`: ID duy nhất, issue key, member ID, ngày, phút, note. Đây là thời gian dự kiến, không phải worklog đã thực hiện.
- `Milestone`: ID, loại, tên và ngày; nhập thủ công, không tự nhận diện field QAT/UAT riêng của project.
- `Plan`: version schema, revision cục bộ, thành viên, phân bổ, mốc, revision Jira theo ticket, danh sách ticket chưa đồng bộ, mapping Dev Delivered và ticket neo của shared calendar. Các trường mới là tùy chọn để đọc được backup cũ.
- `SharedCalendar`: revision, roster, mốc và danh sách status Dev Delivered; không chứa allocation hoặc note worklog.
- Capacity tuần = tổng capacity từng ngày; ngoại lệ thay thế giá trị ngày thường.
- Quá tải = bất kỳ ngày nào có phân bổ > capacity hoặc tổng tuần vượt capacity. Phần trăm không cắt ở 100%; chỉ chiều dài thanh được giới hạn.
- Ticket có rủi ro = có phân bổ muộn hơn due date hoặc nằm vào ngày quá tải trong phạm vi đang xem. Không phải dự báo dựa trên workflow riêng của công ty.
- Bộ lọc ticket ẩn hàng/thẻ ticket, còn KPI/People/Heatmap và tổng giờ theo ngày ở Schedule tính toàn bộ phân bổ của người đang hiển thị. Dòng phụ KPI cho biết giờ thuộc ticket đang lọc. Fit luôn dùng toàn bộ kế hoạch.

## Lưu trữ và đồng bộ

- localStorage: `ja-capacity-v1:<site>:<accountId>`; catalog ticket dùng hậu tố `:catalog`. Không thay đổi worklog hoặc timer hiện tại.
- Khi tab khác thay đổi kế hoạch, chặn ghi từ bản cũ và yêu cầu tải lại bản cục bộ.
- Backup có version, site, plan, issues. Nhập khác site hoặc sai schema bị từ chối; nhập hợp lệ cần xác nhận thay kế hoạch. Các ticket bị thay/xóa được đánh dấu cần đồng bộ, bao gồm gửi danh sách rỗng để xóa phân bổ cũ trên Jira.
- Mỗi ticket dùng Jira issue property `jira-assistant.capacity.v1`: `{ version: 1, revision, allocations }`. Việc sửa phân bổ chỉ đánh dấu dirty; không tự ghi lên Jira.
- Shared calendar dùng property `jira-assistant.capacity-calendar.v1` trên ticket neo đã nhập. Property chứa tên/accountId, team, giờ theo tuần, ngoại lệ/ngày nghỉ, mốc và status Dev Delivered. Người có quyền xem ticket neo có thể đọc nội dung này; không đặt ghi chú riêng tư ở đây.
- Chia sẻ calendar là thao tác riêng, có bước xem trước/xác nhận, kiểm tra revision trước ghi và đọc lại sau ghi. Khi tải về, người dùng xác nhận trước khi áp dụng. Thành viên cũ không có trong bản tải vẫn được giữ nếu còn allocation cục bộ để tránh allocation mồ côi.
- Property calendar có giới hạn 32.000 byte và được kiểm tra schema. Jira issue-property API không cung cấp compare-and-swap; hai người xuất bản đồng thời vẫn có thể race giữa GET và PUT. Cơ chế revision phát hiện thay đổi trước/sau ghi, không phải khóa giao dịch.
- Trước ghi, đọc property hiện tại và so revision đã tải; nếu khác thì báo xung đột. Sau ghi, đọc lại để xác nhận. Lỗi một ticket không xóa kết quả thành công của ticket khác.
- Khi xung đột, tải lại Jira; các thay đổi dirty vẫn được giữ. Mục so sánh có số phân bổ cục bộ/Jira và nút dùng bản Jira, cần xác nhận trước khi thay.
- Property tối đa 500 phân bổ/ticket và giới hạn payload 32.000 byte trước gửi. Jira yêu cầu quyền xem/sửa issue tương ứng. Người xem issue có thể đọc property; không lưu dữ liệu bí mật ở note.
- Thành viên/nhóm, giờ làm, ngày nghỉ, mốc và mapping Dev Delivered mặc định lưu cục bộ, có thể chia sẻ bằng backup hoặc shared calendar property; allocations theo ticket được sync property riêng. Đồng bộ không đổi assignee, ngày Jira, estimate, workflow hay tạo worklog.
- Đối chiếu worklog đọc worklog trên các issue đã chọn trong tuần hiện tại, tối đa 100 issue mỗi lần. Quyền đọc phụ thuộc permission Jira; chỉ accountId có trong roster/filter hiện tại được liệt kê. Ghi chú worklog không được tải vào bảng so sánh.
- Không tự tạo allocation từ estimate Jira, tránh biến tổng estimate thành một lịch được hiểu nhầm là đã được chấp nhận.

Tham khảo API: [Jira issue properties](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-properties/), [Jira enhanced search](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-search/).

## Các file chính

- `shared/capacity.ts`: schema, validation, phép tính tải và fit.
- `shared/capacityJira.ts`: tải metadata, đồng bộ allocation/calendar property và tổng hợp worklog thực tế.
- `src/CapacityPlanner.tsx`: điều phối state và các luồng Jira, đồng bộ, filter, settings.
- `src/capacitySelectors.ts`, `src/capacityPersistence.ts`: phạm vi dữ liệu, KPI/đối chiếu và kiểm tra dữ liệu cục bộ.
- `src/Capacity{People,Work,Heatmap,Schedule}View.tsx`, `src/CapacitySummary.tsx`, `src/CapacityTicketFilters.tsx`, `src/CapacitySourcePanel.tsx`, `src/CapacityComparison.tsx`, `src/CapacityUnplanned.tsx`, `src/CapacityFit.tsx`, `src/CapacityRoster.tsx`, `src/CapacitySettingsDialog.tsx`, `src/CapacitySharedCalendar.tsx`, `src/CapacityMemberDialog.tsx`, `src/CapacityAllocationDialog.tsx`, `src/CapacityAssistDialog.tsx`, `src/CapacitySyncDialog.tsx`: các view và thao tác riêng.
- `src/capacity.css`: layout responsive, sticky table và màu sáng/tối.
- `src/browserJira.ts`, `server/index.ts`: route `capacity` và danh sách endpoint được phép của extension.
- `src/locales/{vi,en}/capacity.json`: chuỗi giao diện.
- `tests/capacity.test.ts`: kiểm tra nghiệp vụ và giao thức Jira bằng mock.
- `tests/capacity-ui.mjs`: luồng trình duyệt dùng API mock, kéo chuyển, fit, persistence, chặn ghi tab cũ, giữ catalog đã tải, mapping Dev Delivered, xác nhận xóa/dùng bản Jira và vị trí đầu tuần của Schedule. Cài Chromium một lần bằng `npx playwright-core install chromium` hoặc đặt `CAPACITY_BROWSER_PATH`. Chạy Vite dev trên cổng 4318 rồi `node tests/capacity-ui.mjs`.

## Kiểm tra và phát hành

Đã chạy:

- `node --test tests/capacity.test.ts`: 8 kiểm tra nghiệp vụ/API mock thành công.
- `node_modules/.bin/tsc.cmd --noEmit`: kiểm tra kiểu dữ liệu thành công.
- Trình duyệt Chromium với API mock: tải Jira, People, Heatmap, Schedule, sửa/tạo nhiều ngày, xác nhận sync, thêm ngày nghỉ, xử lý drop, áp dụng fit, persistence và chặn/tải lại khi tab khác sửa. Kiểm tra không tràn ngang toàn trang ở 390px và chụp giao diện tối.
- Ảnh review nội bộ ở `.local/capacity-*.png` (không đưa vào Git).

Chưa xác nhận bằng site Jira thật và extension đã cài. Người dùng tự build/reload theo quy ước của project. Lệnh phát hành: `npm.cmd run build:extension`, sau đó Reload tại `chrome://extensions`. Web dùng `npm.cmd run build` và khởi động lại server vì có route API mới.

### Bổ sung JQL, worklog và chia sẻ Capacity - 2026-12-15

- `node_modules/.bin/tsc.cmd --noEmit`: đạt.
- Parse locale VI/EN cho worklog, ticket và capacity bằng `ConvertFrom-Json`: đạt.
- `git diff --check`: exit code 0; Git báo quy ước LF/CRLF trong working copy.
- Chưa chạy test unit/UI, browser, build hoặc Jira thật. Cần xác nhận quyền đọc worklog team trên site và view/edit property ticket neo. Extension chỉ cho phép đọc author worklog đầy đủ trong request đối chiếu; phía client trả về tổng giây theo accountId/ticket, không gửi ghi chú vào bảng.
- Allocation/capacity calendar có revision check nhưng Jira không cung cấp compare-and-swap; ghi đồng thời vẫn có race. User tự build/reload extension theo quy ước repo.

## Rà soát luồng planning - 2026-12-19

- Có thêm view **Theo ticket / Work** cho ticket trong catalog: remaining Jira, giờ đã phân bổ từ đầu tuần đang chọn, phần thiếu, hạn và cảnh báo phân bổ sau hạn. Có thể bắt đầu thêm phân bổ ngay từ hàng ticket. View này dựa trên catalog hiện đã tải, không tự tìm toàn bộ Jira.
- Phạm vi mặc định gồm ticket chưa Done kể cả ticket chưa giao. Đổi ô chọn chưa thay catalog; cần bấm **Tải phạm vi Jira**. Dòng trạng thái hiển thị phạm vi đã tải, số ticket, thời điểm tải và cảnh báo khi JQL trên form khác bản đã tải. Bộ lọc đã lưu cũng cần tải lại khi đổi phạm vi Jira.
- KPI giờ, mức sử dụng, quá tải và Heatmap/People giờ theo người dùng toàn bộ allocation của những người đang hiển thị, kể cả ticket bị ẩn bởi bộ lọc. Dòng phụ cho biết giờ thuộc ticket đang lọc. Schedule có thể chỉ hiện thẻ ticket phù hợp bộ lọc nhưng số giờ trong ô phản ánh toàn bộ tải.
- Nút đồng bộ và số ticket có thay đổi cục bộ nằm trên thanh chính. “Không có thay đổi chờ đồng bộ” chỉ mô tả trạng thái cục bộ, không xác nhận dữ liệu Jira nếu chưa tải/đọc từ Jira.
- Gợi ý xếp lịch mặc định giữ người được giao trên Jira; ticket chưa giao có thể được xếp cho người trong nhóm đang chọn. Có thể bật tùy chọn cho phép chuyển sang người khác. Khi assignee không có capacity trong khoảng chọn, gợi ý liệt kê phần chưa xếp đủ.
- Đối chiếu planned/actual gồm các ticket thuộc catalog đang lọc kể cả khi chưa có allocation, tối đa 100 ticket mỗi lần. Ưu tiên ticket có allocation trước; cảnh báo số ticket bị bỏ qua. Worklog trên ticket ngoài catalog, hoặc của người không có trong roster/filter, chưa nằm trong bảng.

Kiểm tra source task này: `node --test tests/capacity.test.ts tests/assigneeWrites.test.ts` đạt; `git diff --check` đạt. Chưa chạy TypeScript vì môi trường không có `node_modules`; chưa chạy build, thử trình duyệt hoặc Jira thật.

### Điều hướng Capacity - 2026-12-19

People, Work, Heatmap và Schedule là bốn mục trong điều hướng chính; không còn thanh tab nội bộ. Đổi giữa bốn mục giữ nguyên dữ liệu kế hoạch và bộ lọc trong phiên đang mở; trang đang chọn được khôi phục sau khi tải lại theo cơ chế Dashboard. Các hộp thoại cấu hình/dữ liệu vẫn nằm trong thành phần Capacity dùng chung.

### Bộ lọc Capacity - 2026-12-19

- **Nguồn Jira** gồm JQL và Dev Team Jira; chỉ đổi catalog khi chọn **Tải phạm vi Jira**. Dòng trạng thái cho biết nguồn cục bộ, backup, metadata Jira hay ticket+kế hoạch Jira, truy vấn đã tải, thời điểm và giới hạn. Khi form khác dữ liệu đã tải hoặc nguồn mới chỉ là metadata, banner yêu cầu tải đầy đủ. Tự phát hiện Dev Team chỉ tải metadata; không xác nhận allocation Jira.
- **Người** gồm team cục bộ, tìm người và chỉ quá tải. Work, Unplanned, Schedule và đối chiếu đều dùng cùng phạm vi người. Ticket có assignee thuộc phạm vi hoặc đã phân bổ cho người trong phạm vi được giữ. Khi đang lọc người, ticket chưa giao chỉ hiện nếu bật **Gồm ticket chưa giao của phạm vi Jira**, hoặc đã có phân bổ cho người trong phạm vi. Khi không lọc người, toàn bộ ticket của catalog được xem.
- **Ticket** gồm project, fix version, parent, từ khóa, Dev Delivered và trạng thái Tất cả/Chưa hoàn thành/Đã hoàn thành. Trạng thái chỉ lọc catalog đã tải; nếu chọn Done mà catalog không có ticket Done, ứng dụng hướng dẫn tải phạm vi Review. Các giá trị project/version/parent của filter đã lưu vẫn hiện trong ô chọn khi catalog mới không chứa giá trị đó.
- **Tuần** được lưu cùng bộ lọc đặt tên. Filter cũ không có tuần vẫn đọc được và giữ tuần hiện tại khi áp dụng. Nút **Xóa bộ lọc hiển thị** chỉ xóa bộ lọc người/ticket; nút **Đặt lại nguồn Jira** chỉ điền lại JQL mặc định và xóa Dev Team trên form, cần tải lại để áp dụng.
- Đối chiếu lấy tối đa 100 ticket sau khi lọc người và ticket; cảnh báo số ticket ngoài giới hạn. KPI tải vẫn dùng toàn bộ phân bổ của người đang hiển thị để không che giấu quá tải.

Kiểm tra source: `node tests/capacity.test.ts` đạt 12/12; `node tests/jqlBuilder.test.ts` đạt 2/2; kiểm tra khóa locale VI/EN và `git diff --check` đạt. Chưa chạy TypeScript/build vì môi trường chưa có `node_modules`; chưa kiểm tra UI hoặc Jira thật.

### Hoàn thiện các mục review còn thiếu - 2026-12-19

- Bộ lọc hiển thị được gắn nhãn nhóm Thời gian và người, Nguồn Jira, Bộ lọc ticket; việc của tôi: chọn **Người được giao → Tôi**. Khi form nguồn chưa được tải đầy đủ, các phần phụ thuộc ticket có viền nét đứt và banner tải lại rõ ràng.
- Unplanned phân biệt ticket thiếu allocation và ticket có allocation sau hạn; một ticket có thể thuộc cả hai nhóm. Trên màn hình đủ rộng, Unplanned nằm cạnh Schedule để xem và sửa lịch trong buổi họp; thu gọn thì còn một dải dọc bên phải và Schedule lấy phần rộng còn lại. Trạng thái mở/đóng được giữ khi đổi view trong phiên, không lưu sau khi tải lại trang.
- Các đề xuất cần dữ liệu vai trò/kỹ năng và phát hiện worklog trên ticket ngoài catalog chưa được tự suy luận hoặc triển khai; cần contract nguồn dữ liệu và xác minh quyền/JQL Jira thật.

Kiểm tra: `node tests/capacity.test.ts` 12/12 đạt; `git diff --check` đạt. Chưa chạy build/type-check hoặc kiểm tra Chrome/Jira thật trong môi trường hiện tại.

### Sửa tự nhận diện Dev Team - 2026-12-19

Tự nhận diện tìm custom field tên `Dev Team` và Team field chuẩn qua schema Jira, đọc ticket được giao ở mọi trạng thái, phân trang tối đa 500 ticket. Khi có nhiều trường/team, ứng dụng không tự chọn giá trị mơ hồ. Thêm nút tải lại danh sách team từ Jira; tên hiển thị cạnh Team UUID để người dùng chọn. Đây vẫn là mẫu giá trị trên ticket được giao cho tài khoản, không phải toàn bộ team directory. Team field chuẩn yêu cầu UUID và chỉ cho phép khớp chính xác; custom field text vẫn có thể dùng `~`.

Kiểm tra: `node tests/capacity.test.ts` và `node tests/jqlBuilder.test.ts` đạt; chưa xác minh với Jira thật, không build extension.

### Weekly Planning - 2026-12-19

Màn Weekly Planning là điểm chuẩn bị họp theo tuần, đọc cùng plan và catalog Capacity cục bộ. Có bộ lọc tuần/nhóm, KPI capacity/giờ đã phân bổ/giờ còn lại/người quá tải/ticket cần quyết định/ticket chờ đồng bộ. Danh sách quyết định kiểm tra ticket chưa Done trong nhóm: remaining không có, remaining chưa được phân bổ đủ, allocation sau due date, quá hạn hoặc chưa giao. Từ danh sách có thể xếp nhanh ticket cho thành viên/ngày/giờ trong tuần; thao tác kiểm tra sức chứa ngày, lưu allocation cục bộ và đánh dấu ticket chờ đồng bộ. Nút mở Theo ticket/Schedule dùng để chỉnh kế hoạch chi tiết trong Capacity. Màn này không tạo worklog hoặc tự ghi Jira. Tuần và nhóm được lưu cục bộ, dùng chung khi chuyển sang Capacity. Ghi chú họp lưu cục bộ theo site/tài khoản/tuần. Catalog có thể cũ hoặc bị giới hạn; nếu bị giới hạn sẽ có cảnh báo. Danh sách hiển thị tối đa 100 mục đầu, số tổng vẫn được tính từ catalog đã lưu.

Kiểm tra: `node --test tests/weeklyPlanning.test.ts tests/capacity.test.ts tests/jqlBuilder.test.ts`, `./node_modules/.bin/tsc --noEmit` và `git diff --check` đạt; hai ca Weekly Planning kiểm tra tổng hợp và xếp nhanh trong giới hạn giờ/ngày. Chưa kiểm tra giao diện hoặc Jira thật. Không chạy build extension theo quy ước repo.


### Weekly Planning: kế hoạch cá nhân theo ngày — 2026-12-21

- Có phạm vi Của tôi/Theo nhóm, lối tắt Tuần này/Tuần tới và bảng 7 ngày theo capacity thực tế của roster. Giờ chưa phân bổ/vượt tải tính từng người rồi cộng; quá tải của người khác không che giờ trống.
- Đọc worklog cá nhân theo tuần bằng API `week` hiện có khi người dùng yêu cầu. Giờ Jira, nháp và allocation tách riêng; chưa tải/lỗi hiện `–`. Chỉ số thiếu giờ đã ghi lấy capacity làm mốc so sánh, chưa phải chính sách mục tiêu log riêng.
- Gợi ý Weekly tái sử dụng `suggestSchedule` với ràng buộc ngày tùy chọn; không đổi hành vi mặc định của gợi ý Capacity. Chỉ xếp ticket được chọn, được giao cho tài khoản hiện tại, có remaining dương, không phải cha của ticket trong catalog. Người dùng xác nhận remaining và readiness qua việc chọn ticket.
- Giữ allocation hiện có; trừ phân bổ từ `max(hôm nay, đầu tuần)` trở đi của tất cả thành viên. Chặn thêm ngày đã qua, trước start hoặc sau due; phần chưa xếp được hiển thị trong preview. Đây là heuristic ưu tiên hạn gần, không phải chứng minh lịch tối ưu hoặc cam kết hoàn thành.
- Xếp tay trong Weekly cũng chặn ngoài start/due; kế hoạch phục hồi quá hạn vẫn có thể tạo ở Schedule. Lưu Weekly so sánh toàn bộ snapshot plan và catalog ngay trước khi ghi, giữ schema/key cũ và đánh dấu dirty như trước. Không thay đổi remaining/worklog/quyền Jira.
- Chưa có khóa allocation mới, lịch họp theo giờ, snapshot lịch sử, liên kết thực hiện allocation với worklog hoặc tự chuyển việc. Giữ kế hoạch cũ khi gợi ý là cách bảo toàn cam kết hiện tại trong bản này.

Kiểm tra: TypeScript và 5 file test Weekly/data/Capacity/selectors/Calendar đạt; chưa kiểm tra browser do thiếu Playwright/Chromium và chưa xác minh Jira thật. Không build.

### Weekly Planning: hàng đợi "Chuẩn bị tuần" — 2026-12-21

- Chế độ Của tôi có hàng đợi ticket đang mở được giao cho tài khoản hiện tại (không tính ticket cha và Done) từ bản chụp catalog, đặt ngay sau KPI. Luật cố định, không dùng AI: quá hạn, đến hạn trong tuần, còn giờ chưa lên kế hoạch, chưa có estimate; đồng hạng theo hạn rồi mã ticket. `weeklyPrepQueue` và `weeklyQueueStatus` trong `shared/weeklyPlanning.ts`.
- Mốc tính là `planningStart`: hôm nay nếu xem tuần hiện tại, thứ Hai nếu tuần khác. Phân bổ của mọi thành viên từ mốc này được trừ vào phần thiếu; remaining của Jira giữ nguyên, giờ đã ghi không bị trừ.
- Trạng thái thiếu kế hoạch, kế hoạch hỏng, chưa khớp roster, catalog thiếu hoặc hỏng có thông báo riêng. Thời điểm, nguồn catalog và cảnh báo giới hạn hiện trên danh sách.
- Tick ticket (từng dòng hoặc "Chọn tất cả còn thiếu giờ") rồi xem trước dùng lại `weeklySuggestions`/`applyWeeklySuggestions`; ticket không xếp được được liệt kê kèm lý do. Đổi lựa chọn ẩn bản xem trước cũ. Test bất biến: mọi tổ hợp ticket được chọn, sau khi áp dụng, không vượt giờ khả dụng.
- Đổi trạng thái ticket trong hộp chi tiết ghi trạng thái và nhóm trạng thái mới vào bản chụp catalog (`patchCatalogIssue` trong `src/capacityCatalog.ts`) và phát sự kiện để Weekly đọc lại; không đổi schema key `ja-capacity-v1:<site>:<user>:catalog`. Các trường khác của catalog chờ lần tải Capacity kế tiếp.
- Không ghi Jira, không tạo worklog. Phần AI giải thích đã được quyết định không làm (issue #7, #8, #9).

Kiểm tra: `tsc --noEmit` và `node --test tests/*.test.ts` đạt; đã xem trên Chromium với API giả lập (VI/EN, sáng/tối, 430–1280px, zoom 75/150%, bàn phím, đổi trạng thái qua hộp chi tiết). Chưa xác minh Jira thật.

### Chuẩn bị ngày làm việc và rà hạn

Phạm vi **Của tôi** có bản tổng hợp theo ngày cùng mô phỏng phần effort thiếu trước hạn. Mô phỏng giữ phân bổ đã có, xét lịch/ngày nghỉ và dùng quỹ giờ trống theo thứ tự hạn sớm trong tuần. Mỗi giờ trống chỉ được tính cho một ticket. Chỉ tính định lượng khi effort cá nhân và khoảng lịch có đủ căn cứ. Chọn việc dự phòng hoặc ticket rủi ro để đưa vào bản nháp AI. Chi tiết nguồn và giới hạn nằm trong [AI Workspaces](AI_WORKSPACES.md).
