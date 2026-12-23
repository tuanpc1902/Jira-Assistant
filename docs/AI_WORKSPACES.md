# Các luồng soạn thảo AI — 2026-12-21

## Luồng chung

Các luồng ban đầu có năm mục cho bốn nhóm tính năng: Tóm tắt và diễn biến, Test case, JQL, Bàn giao và Release note. Mỗi mục có form riêng; kết quả giữ riêng đầu vào, không tự điền ngược vào nguồn. Dữ liệu nguồn và kết quả mới chỉ nằm trong state của phiên giao diện, không thêm quyền Jira. Mặc định provider/model theo tác vụ được lưu riêng trên thiết bị qua [AI Providers](AI_PROVIDERS.md); không lưu nguồn/kết quả vào cấu hình đó.

1. Chọn hoặc nhập nguồn và các điều kiện của tác vụ.
2. Bấm xem trước để chọn provider/model và đọc chính xác payload sau khi che hostname. Nội dung này không chỉnh trong modal; đóng modal để sửa form nguồn.
3. Xem đích gửi và xác nhận riêng. Mỗi lần thử lại đều qua xác nhận mới. Không tự gửi khi tải ticket hoặc chuyển mục.
4. Kiểm tra cấu trúc phản hồi trước khi hiển thị. Chỉnh kết quả tại chỗ và sao chép khi cần. Đóng modal khi đang chạy sẽ bỏ qua phản hồi đến muộn.

Web gọi `/api/ai-provider/text-workspace`; extension dùng cùng shared generator và kiểm tra provider/model/quyền origin hiện có. Server từ chối nếu model đã khác bản được duyệt. UI chặn gửi lặp, không tự retry. Giới hạn tổng đầu vào 16.000 ký tự; không tự cắt. Phản hồi tối đa 40.000 ký tự, yêu cầu JSON đúng contract, giới hạn 8.192 output tokens. Nếu provider kết thúc do thiếu token hoặc trả sai schema, kết quả không được dùng.

Hostname masking chỉ là hỗ trợ, không loại bỏ mọi dữ liệu nhạy cảm. Người dùng phải rà payload; app không gửi thông tin đăng nhập Jira, không cấp công cụ Jira cho AI. Kiểm tra nguồn chỉ xác nhận ID/ngày có trong đầu vào, không chứng minh nội dung AI diễn giải đúng.

## Tóm tắt ticket và diễn biến

- Nhập mã ticket và chủ động tải detail cùng trang 20 bình luận gần nhất; loại bình luận có visibility hạn chế. Hiển thị số nguồn hiện có so với tổng Jira báo cáo.
- Checkbox cho từng nguồn; sửa nội dung riêng trước khi gửi hoặc thêm ghi chú thủ công. Giữ ID/ngày gốc để đối chiếu. Nguồn rỗng, ID trùng hoặc ngày sai bị từ chối.
- Kết quả: hiện trạng, timeline, quyết định, vướng mắc, việc tiếp theo và thông tin chưa rõ. Sửa từng phát biểu, xem lại nguồn đầy đủ và sao chép Markdown hoặc JSON đã chỉnh.
- Phát biểu phải dẫn nguồn tồn tại. Ngày của một mục timeline phải trùng ngày của nguồn được dẫn; hiển thị timeline theo thứ tự ngày tăng dần.
- Đây là diễn biến từ nguồn được chọn. Không tải changelog, bình luận cũ hơn trang đầu hoặc toàn bộ lịch sử chuyển trạng thái; không suy diễn mốc hoàn thành từ `updated` hay status hiện tại. Không có phát biểu ở một mục không đồng nghĩa thực tế không có dữ kiện đó.

## Sinh test case từ yêu cầu

- Nhập yêu cầu/AC, trích đoạn FS tùy chọn, phạm vi, nền tảng và cấp kiểm thử. Bắt đầu mỗi dòng AC bằng mã như `AC1`, `AC2`; không tự tải FS hoặc mở link.
- Mỗi case có ID duy nhất, tham chiếu yêu cầu, ưu tiên, điều kiện trước, bước, kết quả mong đợi và nhóm happy/error/boundary/regression. Tách giả định cần xác nhận với câu hỏi thiếu yêu cầu.
- Parser chặn ID case trùng, loại sai, trường thiết yếu rỗng, phản hồi quá lớn hoặc mã AC không có trong danh sách đã cung cấp. Không tạo expected behavior hoặc giới hạn số liệu chưa được nêu.
- Đối chiếu AC bằng mã chính xác, không coi `AC1` khớp `AC10`. Không có mã AC thì thông báo chưa thể đối chiếu tự động. Một case tham chiếu AC chưa chứng minh bao phủ đầy đủ về ngữ nghĩa.
- Chỉnh từng trường/câu hỏi/giả định. Bảng case xuất Markdown hoặc CSV để sao chép; CSV escape dấu nháy, xuống dòng và công thức spreadsheet. Hai định dạng này xuất bảng case; giả định và câu hỏi vẫn trình bày riêng trên màn hình. Chưa thực thi test nào.

## Mô tả tự nhiên thành JQL

- Nhập yêu cầu, project đã xác minh, team và trường/ID tương ứng, người phụ trách hoặc phạm vi chính tôi, giới hạn ngày/múi giờ, sắp xếp và metadata tùy chọn.
- Kết quả có cách hiểu từng điều kiện, phạm vi, giới hạn ngày, sắp xếp, câu hỏi cần làm rõ và custom field chưa xác minh.
- Nếu còn câu hỏi/field chưa xác minh thì không hiển thị query dùng được; sửa các trường đầu vào rồi tạo lại. Không mặc định team là assignee, không tự tìm ID custom field và không thêm sort ngầm.
- Sửa/sao chép JQL. Kiểm tra cục bộ chỉ dấu nháy/escape/ngoặc; không xác nhận ngữ pháp JQL, metadata, quyền hoặc kết quả trên Jira. Người dùng tự dán vào bộ lọc JQL và chủ động chạy. Chưa tích hợp nút chạy hoặc hội thoại nhiều lượt.

## Bàn giao và release note

- Hai mục riêng, dùng cùng form. Chọn QA/developer/end user; release mặc định end user, bàn giao mặc định QA.
- Thêm tối đa 20 nguồn trích đoạn, mỗi nguồn có ID ổn định. Nhập phiên bản, ngày, môi trường, cấu hình/migration, kiểm tra đã được báo cáo và rủi ro tùy chọn. Ngữ cảnh nhập tay được đưa thành nguồn `CONTEXT` khi có nội dung.
- Bàn giao yêu cầu phân biệt đã giao/còn lại, setup, checklist QA đề xuất, rủi ro và việc tiếp theo; owner chỉ khi nguồn nêu rõ. Release note phân biệt tính năng/sửa lỗi/vấn đề đã biết/cấu hình và thao tác người dùng. Prompt theo người đọc đã chọn; end user không nhận chi tiết triển khai nội bộ.
- Kết quả là các mục có phát biểu loại thông tin theo nguồn, đề xuất hoặc chưa rõ. Mỗi thông tin theo nguồn phải có ID hợp lệ. Không suy ra đã triển khai/test passed/phát hành chỉ từ yêu cầu hoặc trạng thái ticket.
- Sửa tiêu đề và nội dung từng mục, xem nguồn đối chiếu và sao chép Markdown có nguồn. Không có thao tác publish hoặc tải nhiều ticket từ Jira; nguồn được nhập tay.

## Các file thuộc phạm vi

- Tích hợp: `src/AssistantReview.tsx`, `src/AiTextWorkspace.tsx`, `shared/aiTextWorkspace.ts`, `server/aiProviders.ts`, `server/index.ts`, `src/assistant-review.css`.
- Tóm tắt: `src/SummaryWorkspace.tsx`, `src/SummaryResult.tsx`, `shared/aiSummary.ts`, `tests/aiSummary.test.ts`.
- Test case: `src/RequirementsTestCases.tsx`, `shared/requirementsTestCases.ts`, `tests/requirementsTestCases.test.ts`.
- JQL: `src/AiJqlWorkspace.tsx`, `src/AiJqlDraft.tsx`, `shared/aiJqlDraft.ts`, `tests/aiJqlDraft.test.ts`.
- Bàn giao: `src/AiHandoverWorkspace.tsx`, `shared/aiHandover.ts`, `shared/handoverDraft.ts`, `tests/aiHandover.test.ts`, `tests/handoverDraft.test.ts`.
- Locale: `src/locales/{vi,en}/{assistant,aiWorkspace,aiJql,testCases,handover}.json`.
- Test tích hợp shared/web: `tests/aiTextWorkspace.test.ts`; tài liệu: `README.md`, `PROJECT_STATUS.md`, `docs/AI_WORKSPACES.md`.

Giữ nguyên các thay đổi Flag/Config và `.idea` có sẵn trong working tree; không tính chúng là phần triển khai bốn nhóm này.

## Kiểm tra và giới hạn

- `./node_modules/.bin/tsc --noEmit`: đạt.
- `node --test tests/aiTextWorkspace.test.ts tests/aiSummary.test.ts tests/requirementsTestCases.test.ts tests/handoverDraft.test.ts tests/aiHandover.test.ts tests/aiJqlDraft.test.ts tests/aiProviders.test.ts`: 7 file đạt.
- Test mock kiểm tra shared transport/web adapter, provider/model, schema, tham chiếu nguồn/ngày/AC, dữ liệu mơ hồ, export và lỗi provider. Không xác minh thao tác consent trong browser hoặc tính đúng ngữ nghĩa của nội dung AI thật.
- Diff check phạm vi source/docs, bao gồm file mới: đạt. Không sửa whitespace có sẵn trong `.idea`.
- Chưa kiểm tra UI desktop/hẹp, VI/EN/light/dark/zoom, bàn phím/clipboard thực tế. Thiếu `.local/tools/node_modules/playwright-core/index.mjs` và Chromium ở các đường dẫn browser tiêu chuẩn đã kiểm tra; không tự cài.
- Chưa gọi provider/Jira thật, chưa build hoặc reload extension. Source đã tích hợp; cần kiểm tra UI và dịch vụ thật trước khi coi tính năng đã xác minh đầy đủ.


## Bộ công cụ xử lý ticket — 2026-12-21

Các tác vụ độc lập có nút mở trong AI Assistant:

| Task ID | Kết quả có cấu trúc |
| --- | --- |
| `ticket-analysis` | `requirements`, `questions`, `risks`: yêu cầu/AC, điểm thiếu/mâu thuẫn, câu hỏi và rủi ro |
| `ticket-plan` | `steps`, `dependencies`, `verification`: thứ tự thực hiện, điều kiện/phụ thuộc và checklist kiểm tra đề xuất |
| `ticket-reply` | `reply`, `questions`, `cautions`: nội dung phản hồi, câu hỏi và lưu ý trước gửi |
| `ticket-question` (thêm 2026-12-23) | `answer`, `gaps`: câu trả lời có dẫn nguồn và phần nguồn không nói tới |

**Hỏi đáp về ticket** dùng cùng nguồn, giới hạn và bước xác nhận với ba tác vụ trên, có thêm các quy tắc:

- Mọi ý trong `answer` phải dẫn nguồn, nếu không cả phản hồi bị từ chối. Nguồn không trả lời được thì `answer` rỗng. `gaps` được nhắc lại mã/tên có trong câu hỏi.
- Mỗi câu hỏi là một lần gửi độc lập; câu trả lời trước chỉ nằm trên màn hình, không gửi lại cho AI. Đổi ticket thì xóa.
- Kết quả chỉ xem và sao chép, không sửa tại chỗ; mỗi nguồn được dẫn mở ra xem nguyên văn đã gửi.

Áp dụng cho cả bốn tác vụ: nút tải bình luận cũ hơn (mỗi lần 20), và ô **Gửi kèm tên người viết bình luận**, mặc định tắt. Ticket có thể mở sẵn từ nút **Hỏi AI** trong hộp thoại ticket, từ **Chờ phản hồi** và từ bảng lệnh Ctrl+K (`AssistantRequest` trong `src/assistantTools.ts`). Mở sẵn chỉ đọc Jira, không gửi gì cho AI.

### Nguồn và thao tác

Dùng `AssistantTicketPicker` có tìm theo mã/tiêu đề, chỉ kích hoạt tìm khi công cụ đang được chọn. Người dùng bấm tải để đọc `detail` và trang đầu qua route `ticket` với action `comments` (20 bình luận mới nhất), dùng chung `summarySources` để loại bình luận có visibility hạn chế. Không tự đọc link FS/Confluence, attachment, code hoặc changelog. Nguồn rỗng cần được điền hoặc bỏ chọn; khi tải lại, nguồn cũ được xóa để lỗi đọc không dẫn tới dùng nhầm snapshot cũ. Phản hồi đọc đến muộn sau đổi nguồn/ticket bị bỏ qua.

Nguồn có ID ổn định, có thể chọn/bỏ chọn và chỉnh sửa; thêm tối đa 100 nguồn tổng cộng. Mục đích (tối đa 4.000 ký tự), người đọc team/QA/requester và ngôn ngữ VI/EN nằm trong payload được duyệt. Mục đích là chỉ dẫn tác vụ, không được coi là bằng chứng đã thực hiện công việc. Có thể nhập toàn bộ nguồn thủ công, không bắt buộc kết nối Jira.

Mọi thay đổi đầu vào bỏ kết quả cũ và đóng preview. Dialog chung giữ cơ chế xác nhận từng lần, quyền provider và kiểm tra model nền. Tổng payload không quá 16.000 ký tự; không tự rút gọn. UI không có thao tác ghi Jira. Đóng dialog bỏ qua kết quả đến muộn, chưa hủy request phía provider.

### Contract phản hồi

JSON có `sections`, đúng ba ID và thứ tự của tác vụ. Mỗi mục có `items` tối đa 50 phần tử; mỗi phần tử có `text` (1–8.000 ký tự), `kind` (`fact`, `proposal`, `question`) và `sources` là danh sách ID có trong nguồn, không trùng. Fact bắt buộc có nguồn. Proposal/question có thể không dẫn nguồn; nếu có nguồn, các chi tiết kiểm tra được phải nằm trong nguồn đã dẫn. Không có nguồn dẫn thì kiểm tra chi tiết trên toàn bộ nguồn được chọn. Parser giữ các trường đã biết khi trả draft.

Dùng kiểm tra grounding hiện có để từ chối một số mã ticket/URL/phiên bản/ngày ISO không có căn cứ; không phải kiểm chứng ngữ nghĩa hoặc phát hiện mọi lời khẳng định sai. Prompt phân biệt yêu cầu với kết quả đã làm, không tự suy ra test passed/đã deploy, không bịa file/API/bảng DB/ước lượng khi không có code/ngữ cảnh. Người dùng vẫn phải kiểm tra các giả định và tính đúng của phản hồi.

Kết quả hiển thị nhãn loại phát biểu, nguồn và nội dung sửa được. Sau sửa có thông báo chưa kiểm tra lại với nguồn. Sao chép Markdown giữ nhãn/ID; JSON giữ cấu trúc bản chỉnh sửa. Công cụ phản hồi có thêm sao chép riêng nội dung, không kèm nhãn/ID hoặc phần lưu ý; người dùng tự dán và kiểm tra trước khi đăng. Không tự điền vào editor ticket, tạo subtask hay áp dụng kế hoạch.

### Tích hợp và xác minh

- Mới: `shared/aiTicketWork.ts`, `src/TicketWorkWorkspace.tsx`, `src/TicketWorkResult.tsx`, `src/locales/{vi,en}/ticketWork.json`, `tests/aiTicketWork.test.ts`, `tests/ticketWorkRuntime.test.mjs`.
- Nối vào `shared/aiTextWorkspace.ts` và `shared/aiTaskDefaults.ts`, dùng nguyên route web `ai-provider/text-workspace` và shared generator extension; không thêm quyền, route hoặc key lưu trữ. Cấu hình defaults schema v1 đọc được các tác vụ cũ và ba ID mới.
- `AssistantReview` thêm ba nút và các workspace giữ state riêng theo task/site/account. `AiTextWorkspace` cũ chỉ thay type để phân biệt bộ công cụ mới; không thay hành vi các workspace cũ hoặc cách ẩn/hiện nút cũ đang có trong working tree.
- TypeScript; test nghiệp vụ/transport/defaults/grounding và render HTML SSR VI/EN đạt. SSR không xác nhận layout, focus, clipboard hoặc tương tác trình duyệt.
- Đã thử Vite localhost và Chromium cài sẵn: Vite chạy, Chromium không khởi động do thiếu `libnspr4.so`; cũng chưa có Playwright tại đường harness. Không tự cài thêm. Chưa xem UI thực tế, gọi provider/Jira thật hoặc build/reload extension.

## AI cho công việc hằng ngày

- **Chuẩn bị ngày làm việc** dùng allocation cá nhân, lịch làm, danh sách ticket và ngày được chọn. Tối đa ba ưu tiên trong kết quả AI phải dẫn nguồn việc đã xếp. Việc dự phòng chỉ có trong nội dung gửi khi người dùng chọn. Giờ trống là tổng phút chưa phân bổ trong ngày.
- **Rà nguy cơ trễ hạn** dùng kế hoạch và catalog cục bộ. Từ hôm nay hoặc đầu tuần được chọn, mô phỏng xếp phần effort còn lại theo thứ tự due date rồi mã ticket. Mỗi phút trống chỉ được dùng một lần. Chỉ xét ngày từ start đến due trong tuần đang xem. Phân bổ sau hạn không bù effort trước hạn. Thiếu remaining/due, hạn ngoài phạm vi, ticket chia effort hoặc lịch đã xếp vượt sức chứa có thể khiến phép đánh giá chưa xác định. Mô phỏng giữ toàn bộ allocation hiện có. Kết quả phụ thuộc độ mới của catalog và remaining do Jira cung cấp.
- **Cập nhật cuối ngày** gọi route tuần với khoảng một ngày và tùy chọn `withCoverage`. Response có `logs` và `limited` để phát hiện khi phân trang worklog dừng sớm. Các caller cũ tiếp tục nhận mảng. Độ đầy đủ vẫn phụ thuộc phạm vi tìm kiếm và quyền đọc Jira. Chưa tải hoặc lỗi hiển thị dấu gạch. Tải thành công rỗng hiển thị 0 giờ. Giờ log được gộp theo ticket. Giờ nháp hiện riêng và nằm ngoài payload. Xác nhận lại ghi chú sau khi sửa nội dung.
- Hộp thoại xác nhận, route sinh AI và cấu hình theo tác vụ dùng chung web/extension. Kết quả có tham chiếu nguồn, chỉnh tại chỗ và sao chép Markdown/JSON. Parser kiểm tra schema, ID nguồn và một số chi tiết cụ thể. Việc xác minh diễn giải và cam kết là bước duyệt của người dùng.

Workspace chấp nhận JSON thuần hoặc một khối code JSON Markdown. Với ba tác vụ theo ngày, mục bị bỏ qua hiển thị rỗng và thứ tự được chuẩn hóa theo giao diện. Mục lạ, mục trùng, cấu trúc lỗi và chi tiết không khớp nguồn vẫn bị từ chối.

## Đọc log ứng dụng

Mở **Trợ lý AI → Đọc log ứng dụng**, dán đoạn log và bối cảnh tùy chọn. Việc dán thay dữ liệu nhận diện được trực tiếp trong ô nhập. Ứng dụng xử lý lại cả hai trường khi chuẩn bị payload, khi mở hộp thoại xác nhận và trong generator dùng chung web/extension. Payload chỉ chứa log, bối cảnh và ngôn ngữ sau che. Log và kết quả nằm trong phiên của công cụ. Rời công cụ hoặc dùng nút xóa sẽ bỏ nội dung tại chỗ.

Bộ che nhận diện mật khẩu/token/API key có nhãn, một số dạng token thường gặp, header Authorization/Cookie, khối khóa riêng PEM, hostname, IP, email và một số trường cá nhân rõ tên. Giá trị nhạy cảm đặt ở dòng sau được che khi có thụt đầu dòng hoặc bắt đầu bằng dấu nháy, ngoặc khối hay ngoặc mảng. Bộ che giữ chẩn đoán sau đối tượng/mảng credential khi xác định được dấu đóng. Với credential chưa đóng hoặc nhúng khó tách, phạm vi che có thể rộng hơn. Số dòng được giữ để đối chiếu. Bộ che dựa trên mẫu và không nhận diện mọi bí mật hoặc dữ liệu nội bộ. Hãy rà bản xem trước trước khi xác nhận.

Task `application-log` dùng provider/model và route workspace hiện có. Giới hạn tổng payload sau che là 16.000 ký tự. Đầu ra phân tách dấu hiệu, giả thuyết, bước kiểm tra và thông tin còn thiếu. Dấu hiệu và giả thuyết phải trích số dòng còn nội dung quan sát được, còn giao diện lấy trích đoạn trực tiếp từ log đã che. Số dòng hợp lệ giúp đối chiếu, nhưng không xác nhận giả thuyết đúng.
