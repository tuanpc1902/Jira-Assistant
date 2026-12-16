# Capacity Planner

**Dev Team (Jira):** khi mở Capacity, ứng dụng tìm trường Jira `Dev Team` và đọc tối đa 100 ticket đang mở được giao cho người đăng nhập. Nếu kết quả đầy đủ và các ticket có giá trị chỉ cho thấy một team, ứng dụng chọn team đó và tải danh mục ticket để lọc màn hình, không tự nhập phân bổ hoặc ghi Jira. Nếu không xác định được một team, chọn hoặc nhập team thủ công. Chọn **Áp dụng lọc Dev Team** để tải phạm vi mới; xóa giá trị rồi áp dụng để bỏ điều kiện. Có thể lưu lựa chọn cùng bộ lọc. Dropdown **Team** cạnh bộ lọc tuần vẫn là nhóm người trong roster cục bộ.

**Đồng bộ lên Jira:** chỉ được ghi allocation hoặc shared calendar property nếu ticket đích đang được giao cho người đăng nhập. Jira được kiểm tra lại trước khi ghi; tải dữ liệu và chỉnh sửa kế hoạch cục bộ không thay đổi.

Ngày cập nhật: 2026-12-15.

Màn Capacity bỏ heading/subtitle lặp với thanh tên view bên trong. Bộ lọc chính giữ tuần, dev team/nhóm, tìm người và quá tải; JQL cùng project/version/parent/từ khóa ticket/trạng thái nằm trong bộ lọc nâng cao có chevron mở/đóng. Có thể chọn thêm **Dev Delivered** sau khi cấu hình status Jira tương ứng trong **Thành viên & giờ làm**. Nếu tài khoản Jira hiện tại đã có trong roster và có group, filter mặc định chọn group của người đó. Avatar hiển thị trên từng người ở People, Heatmap, Schedule và danh sách thành viên; ảnh lấy từ Jira khi tải assignee, người chưa có avatar dùng chữ cái đầu. Team là trường nhóm trong roster cục bộ; có thể tìm Jira Group, xem trước và nhập thành team cục bộ. Có thể chia sẻ roster/capacity calendar với người khác bằng issue property trên một ticket neo. Các control dùng chung chiều cao, khoảng cách, màu nền/viền theo theme; ở tablet/mobile lưới chuyển sang ít cột.

## Cách bắt đầu

1. Mở tab **Kế hoạch nguồn lực / Capacity planner**.
2. Kết nối Jira, sửa JQL để giới hạn project/nhóm cần quản lý rồi chọn **Tải từ Jira**. Phạm vi mặc định là các ticket chưa hoàn thành có assignee; tối đa 1.000 ticket mỗi lần tải. Mỗi assignee được thêm thành viên theo accountId. Người chưa có ticket có thể được thêm trong **Thành viên & giờ làm**.
3. Đặt nhóm, giờ làm theo thứ và ngày nghỉ/ngoại lệ cho từng người. Mặc định là 8 giờ từ thứ Hai đến thứ Sáu. Nhóm là cách tổ chức cục bộ, không tự lấy từ Atlassian Teams.
4. Chọn tuần, thêm phân bổ và xem cùng dữ liệu ở People, Heatmap hoặc Schedule.
5. Chọn **Đồng bộ kế hoạch**, kiểm tra danh sách ticket rồi xác nhận. Chỉ các ticket được chọn được ghi lên Jira.
6. Xuất bản sao JSON định kỳ. Bản sao giữ cả thành viên, lịch nghỉ, mốc và metadata ticket; web và extension lưu trên hai origin riêng.
7. Nếu cần dùng chung roster, mở **Thành viên & giờ làm**, nhập mã ticket Jira để lưu calendar property rồi chọn **Tải lịch dùng chung** hoặc **Chia sẻ lịch hiện tại**. Tải về cần xác nhận trước khi áp dụng. Allocation vẫn được đồng bộ trên từng ticket như trước.

Không cần Jira để tạo thành viên, phân bổ bằng mã ticket, lịch nghỉ hoặc xem ba màn hình. Khi chưa kết nối, không có thao tác tải/ghi Jira.

## Tính năng nâng cao

- **Bộ lọc đã lưu:** mở bộ lọc nâng cao, đặt tên rồi lưu. Bộ lọc giữ team, người tìm, project, fix version, parent, query, quá tải, Done và JQL. Lưu theo site/tài khoản trên trình duyệt; tối đa 50 mục. Chọn lại để phục hồi, có thể cập nhật hoặc xóa.
- **Gợi ý xếp lịch:** mở **Chưa lên lịch** rồi chọn **Gợi ý xếp lịch**. Chọn khoảng ngày, xem trước các slot theo năng lực còn lại và xác nhận để thêm phân bổ cục bộ. Gợi ý tôn trọng giờ khả dụng, tải hiện có, team đang chọn và ưu tiên ticket gần hạn/assignee khi phù hợp. Không vượt capacity; phần chưa xếp đủ và ticket chưa có estimate được liệt kê. Không ghi Jira tự động.
- **Nhập Jira Group:** trong **Thành viên & giờ làm**, tìm group Jira, tải roster active, kiểm tra danh sách rồi nhập vào tên team cục bộ. Người đã có trong plan được cập nhật tên/avatar/team; giờ làm, nghỉ và phân bổ hiện có được giữ. Tối đa 1.000 người mỗi lần, phần xem trước tối đa 100. Jira chỉ được đọc; membership không thay đổi. Jira cần cấp global permission **Browse users and groups** cho tài khoản hiện tại. Xem [Jira Groups API](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-groups/).
- **Dev Delivered:** chọn một hay nhiều status hiện có trong metadata ticket đã tải. Bộ lọc **Chỉ Dev Delivered** chỉ giữ ticket có một status được chọn; không tự suy luận từ Jira status category hoặc custom field.
- **Kế hoạch và thực tế:** bấm nút trên thanh Capacity để tải worklog của tối đa 100 ticket có allocation trong tuần và bộ lọc hiện tại. Bảng tổng hợp giờ dự kiến và worklog thực tế theo accountId/ticket, kèm chênh lệch `thực tế - dự kiến`. Người thực hiện cần có trong roster đang lọc để hiện trong bảng. Đây là truy vấn đọc; không thay đổi Jira, allocation hay worklog. Nếu cần thêm ticket, thu hẹp bộ lọc rồi tải lại.

## Ba màn hình

### People

- Chọn tuần, lọc nhóm, tìm người và lọc người quá tải.
- KPI gồm giờ phân bổ, capacity, mức sử dụng có trọng số, số người quá tải, ticket chưa lên lịch và ticket có rủi ro.
- Thẻ từng người có tổng giờ, phần trăm, nhãn tải, giờ còn trống/vượt khả năng, mã ticket và các ô ngày.
- Một người có thể còn giờ trống trong tuần nhưng quá tải ở một ngày; khi đó vẫn có nhãn cảnh báo.
- Sửa thành viên để đặt nhóm, giờ theo thứ và ngoại lệ theo khoảng ngày, kể cả nghỉ nửa ngày.

### Heatmap

- Ma trận thành viên × 7 ngày; đổi đơn vị giữa phần trăm và giờ.
- Hàng cuối tính tổng giờ và tỷ lệ `tổng phân bổ / tổng capacity`, không lấy trung bình đơn giản của tỷ lệ từng người.
- Màu có chú giải và chữ: Available <50%, Balanced 50–<85%, At capacity 85–100%, Over allocated >100%.
- Ngày capacity = 0 hiển thị `-` nếu không có phân bổ; `∞` và cảnh báo nếu vẫn có giờ. Ngày nghỉ/giảm giờ có nhãn riêng; màu tải vẫn ưu tiên cảnh báo nếu quá tải.
- Bấm một ô để thêm phân bổ; hàng tiêu đề và cột người cố định trong vùng cuộn.

### Schedule

- Timeline theo người và ngày; có giờ theo ngày/tuần, thẻ ticket, note, trạng thái, hạn Jira và fix version.
- Thêm phân bổ ở ô ngày, bấm thẻ để sửa hoặc kéo thẻ sang người/ngày khác. Sửa qua modal là lựa chọn tương đương cho bàn phím/thiết bị không kéo thả.
- Chọn khoảng ngày để tạo nhiều phân bổ, số giờ nhập là **mỗi ngày**. Tùy chọn chỉ ngày làm việc bỏ qua các ngày capacity bằng 0.
- Đổi độ rộng ngày, về tuần hiện tại, xem mốc Release/QAT/UAT do người dùng đặt trong thiết lập.
- Unplanned liệt kê thời lượng remaining chưa được phân bổ từ đầu tuần đang xem trở đi; ticket không có remaining được ghi rõ chưa có estimate, không tự đoán thời lượng.
- Chọn **Mở chi tiết Jira** để cập nhật trường hoặc workflow qua màn hình ticket hiện có. Tải lại metadata planner sau khi sửa Jira.
- Bộ lọc project, parent/epic, fix version, mã/tiêu đề, category Done và Dev Delivered áp dụng chung cho ba màn hình. Parent là quan hệ cha Jira trả về; không tự suy diễn toàn bộ cây epic.

## Can this fit?

Nhập người, mã ticket, số giờ và khoảng ngày (tối đa 366 ngày). Phép tính trừ toàn bộ phân bổ hiện có của người đó, kể cả ticket đang bị ẩn bởi bộ lọc, rồi xếp từ ngày sớm nhất có giờ trống. Lịch nghỉ, nửa ngày và ngày cuối tuần được tính theo cấu hình người đó. Chỉ cho áp dụng khi đủ toàn bộ thời lượng; không âm thầm tạo kế hoạch thiếu giờ.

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
- Bộ lọc ticket chỉ ảnh hưởng số giờ hiển thị; giờ khả dụng vẫn theo người. Muốn xem toàn bộ tải thực tế, bỏ bộ lọc ticket. Fit luôn dùng toàn bộ kế hoạch.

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
- `src/CapacityPlanner.tsx`: state, persistence, ba màn hình và modal thao tác.
- `src/capacity.css`: layout responsive, sticky table và màu sáng/tối.
- `src/browserJira.ts`, `server/index.ts`: route `capacity` và danh sách endpoint được phép của extension.
- `src/locales/{vi,en}/capacity.json`: chuỗi giao diện.
- `tests/capacity.test.ts`: kiểm tra nghiệp vụ và giao thức Jira bằng mock.
- `tests/capacity-ui.mjs`: luồng trình duyệt dùng API mock, kéo chuyển, fit, persistence và chặn ghi tab cũ. Công cụ tùy chọn: cài `playwright-core` dưới `.local/tools`, cài browser Playwright tương ứng hoặc đặt `CAPACITY_BROWSER_PATH`. Chạy Vite dev trên cổng 4318 rồi `node tests/capacity-ui.mjs`.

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
