# Các luồng soạn thảo AI — 2026-12-21

## Luồng chung

AI Assistant có năm mục cho bốn nhóm tính năng: Tóm tắt và diễn biến, Test case, JQL, Bàn giao và Release note. Mỗi mục có form riêng; kết quả giữ riêng đầu vào, không tự điền ngược vào nguồn. Dữ liệu nguồn và kết quả mới chỉ nằm trong state của phiên giao diện, không thêm quyền Jira. Mặc định provider/model theo tác vụ được lưu riêng trên thiết bị qua [AI Providers](AI_PROVIDERS.md); không lưu nguồn/kết quả vào cấu hình đó.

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
