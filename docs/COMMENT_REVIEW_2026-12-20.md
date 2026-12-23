# Review Comment - 2026-12-20

## Rà tiếng Anh trước khi gửi

Rà soát bình luận có thêm chế độ AI cho Slack, lời xác nhận và bình luận Jira. Dùng chung hộp thoại duyệt yêu cầu với Flag/Config: chọn provider, xem nội dung đã che hostname, xác nhận trước khi gửi. Chỉ gửi bản nháp và ngữ cảnh, không tải thêm Jira hay đăng ra ngoài. Kết quả hiển thị cạnh bản đã gửi; Sao chép hoặc Áp dụng là lựa chọn riêng, không thay đổi quyền xem bình luận. Kiểm tra cục bộ vẫn hoạt động không cần AI.

Phạm vi: `assistantChecks.ts`, `CommentReview` trong `AssistantReview.tsx`, `TicketComments.tsx`, stylesheet, locale và test. Chỉ review source, không sửa hành vi ứng dụng hoặc ghi Jira.

## Phát hiện

1. **P2 - Checklist bỏ sót từ ngữ phổ biến và môi trường của chính app.** `assistantChecks.ts:6–8` chỉ nhận test, verified, verification, evidence; không nhận tested/tests/testing. Environment thiếu QAT/STG/IW/PSG trong danh sách đích của Flag/Config; nextStep không nhận nhãn Next:. Câu `Tested on QAT.\nNext: deploy to STG.` trả false cả ba mục. Nên bổ sung alias có ranh giới từ, song ngữ và regression cases. Giữ mô tả nhận diện mention; không biến thành xác nhận kiểm thử thành công.
2. **P2 - Apply xóa kết quả mà không thông báo hoặc quản lý focus.** `AssistantReview.tsx:262,286` áp dụng suggestion làm draft khác reviewed; result chuyển null, toàn bộ preview và nút Apply bị unmount. Không có aria-live báo đã áp dụng hoặc callback/ref trả focus về editor, ở cả trang riêng và TicketComments. Cần giữ trạng thái applied rõ ràng và chuyển focus có chủ đích về editor hoặc một control ổn định; xác nhận thao tác bàn phím trong browser.
3. **P2 - Preview bình luận dài bị hạn chế và có nguy cơ lệch nhãn.** Hai textarea rows=4 tại `AssistantReview.tsx:276–283` chịu `src/style.css` height:80px, thiếu min-height riêng cho preview; desktop hai cột, label/control mỗi bên chạy grid độc lập (`assistant-review.css:95–99`). Nội dung tối đa 10.000 ký tự phải cuộn trong ô thấp, nhãn dài có thể đẩy lệch hàng control. Nên đặt chiều cao preview đủ đọc, tái sử dụng layout căn nhãn/control theo hàng và kiểm tra VI/EN ở vùng hẹp. Kích thước CSS được xác nhận từ source; chưa quan sát lỗi render bằng browser.

## Hành vi đang đúng

- Bản nháp thay đổi thì kết quả review cũ không tiếp tục hiển thị.
- Nút review/apply/copy có type=button, không tự submit form đăng comment.
- Format chỉ bỏ dòng trống đầu/cuối, giữ nội dung và thụt dòng Markdown; clipboard có xử lý lỗi.
- Review không ghi Jira hoặc sửa comment visibility. Checklist hiện nói rõ chỉ phát hiện mention.

## Kiểm tra và giới hạn

- Node assert gọi trực tiếp reviewComment đã tái hiện false cả ba mục cho Tested/QAT/Next/STG.
- `node --test tests/assistantChecks.test.ts`: 1 file đạt. Case comment hiện có chỉ kiểm tra UAT, tiếng Việt và Fixed.; không bao phủ alias tiếng Anh trên hoặc tương tác Apply/focus.
- `git diff --check`: đạt. Không thay source, không build, không ghi Jira.
- Chưa chạy ứng dụng/xem screenshot hoặc xác minh focus trong browser vì môi trường chưa có Playwright/Chromium. Không có kết luận đã kiểm tra trực quan/Jira thật.

## Đã triển khai sửa cả ba phát hiện

- Bổ sung test/tests/tested/testing/verify, các môi trường QAT/STG/SIT/IW/PSG, nhãn Next/Next steps/TODO/To-do. Giữ nhận diện mention với ranh giới từ; không xác minh tính đúng sai hoặc thay đổi nội dung tuyên bố.
- Tách `CommentReview.tsx` và `AssistantCopyText.tsx` dùng chung. Sau Apply, snapshot review chuyển sang bản nháp đã định dạng, checklist còn hiển thị, live region báo đã áp dụng và focus về editor của host (fallback nút review). Cả `AssistantReview.tsx` và `TicketComments.tsx` truyền editor ref. Sửa draft khác snapshot thì kết quả và thông báo cũ ẩn.
- Preview riêng có min-height 12rem, có thể resize; đồng bộ hàng label/textarea bằng subgrid với fallback cho browser cũ. Container query theo chính chiều rộng CommentReview chuyển preview thành một cột ở <=640px, kể cả khi nhúng trong chi tiết ticket.
- Chuỗi mới có ở cả VI/EN. Không thay đổi quyền hoặc luồng đăng comment lên Jira.

File ứng dụng: `src/assistantChecks.ts`, `src/CommentReview.tsx`, `src/AssistantCopyText.tsx`, `src/AssistantReview.tsx`, `src/TicketComments.tsx`, `src/assistant-review.css`, `src/locales/{vi,en}/assistant.json`. Test mới: `tests/commentReview.test.ts`. Tài liệu: README, PROJECT_STATUS và file review này.

Kiểm tra hoàn thành: `./node_modules/.bin/tsc --noEmit`, `node --test tests/commentReview.test.ts tests/assistantChecks.test.ts` (2 file đạt; 7 case mới về alias, ranh giới từ, mention phủ định, CRLF/Markdown và tính ổn định sau format), khóa locale VI/EN và `git diff --check` đạt. Đã review source/diff, gồm file mới. Không có Playwright/Chromium; chưa kiểm tra tương tác Apply/focus, layout hoặc screenshot bằng browser. Chưa thử Jira thật; không build extension.

## Nâng cấp Review Comment — 2026-12-21

Tính năng vẫn nằm trong app Jira-Assistant (web và Chrome extension), dùng chung AI Provider và mặc định của tác vụ `comment-review`, không thêm provider, quyền Chrome/Jira hay cơ chế tự đăng. Hộp thoại Review Comment tách khỏi Tạo tên Flag/Config; checklist cục bộ giữ nguyên.

### Hành vi

- Review mặc định dùng tiếng Anh đích và giải thích theo locale hiện tại. Có Grammar only, Rewrite, Translate, Shorten, Change tone, Explain only và Draft reply; tone và các lựa chọn mở rộng nằm trong Advanced writing settings. Context gồm Slack, confirmation, Jira, worklog, code review, QA, status update, support, incident, commit, email và general.
- Lệnh đầu dòng tùy chọn: `/review /fix /rewrite /en /vi /2lang /short /formal /natural /jira /commit /worklog /reply /explain`. Chỉ bỏ các lệnh đã nhận diện ở đầu văn bản; mode/context cuối cùng cùng loại được chọn, tone/ngôn ngữ song song. Xem lại cấu hình đã phân tích trong preview. Grammar only/Explain only không yêu cầu biến thể phong cách.
- Review Engine trong `shared/aiCommentReview.ts` chuẩn bị request, kiểm tra giới hạn 4.000 ký tự (không cắt âm thầm), phát hiện một số mẫu bí mật phổ biến, che hostname theo hàm bảo mật hiện hữu và xác thực JSON. Kết quả có recommended, tối đa hai phiên bản khác, findings theo category/severity, output language, translation theo lựa chọn, warnings và clarification questions. Bản dịch gắn với recommended, không phải mọi variant.
- Xem trước toàn bộ request đã che và chọn xác nhận từng lần. Tinh chỉnh gửi lại bản nháp đã duyệt, phiên bản đang chọn và chỉ dẫn người dùng; không tải dữ liệu Jira bổ sung. Không lưu lịch sử review dài hạn. Giữ kết quả trước khi refinement thất bại.
- Kết quả cũ không áp dụng được nếu draft đổi. Apply chỉ sửa bản nháp; Undo trả lại bản nháp trước Apply khi chưa có chỉnh sửa tiếp. Không tự ghi Jira/Slack. Kết quả ambiguous hoặc Explain only không cho Apply.
- Phần giải thích/cách viết và các kiểm tra bảo toàn trạng thái/ý nghĩa là chỉ dẫn cho AI; kiểm tra runtime xác thực schema, finding trích từ nguồn, ID variant, ngôn ngữ và một số literal kỹ thuật sau khi che. Không thể bảo đảm phát hiện mọi thay đổi ngữ nghĩa hay bí mật. Hostname vẫn được che theo chính sách đã có: có thể che cả chuỗi giống hostname, ví dụ một số tên file, nên kiểm tra và thay lại [HOST] trước khi đăng. Phần test không đánh giá chất lượng trả lời của model thật.

### Kiểm tra

- Node 24, 51 test nghiệp vụ review, provider, local checklist và regression liên quan đạt bằng `node --test tests/aiCommentReview.test.ts tests/commentReview.test.ts tests/assistantChecks.test.ts tests/aiProviders.test.ts tests/aiConfigName.test.ts tests/aiTaskDefaults.test.ts tests/aiTextWorkspace.test.ts tests/aiProviderErrors.test.ts tests/aiBugTriage.test.ts`.
- Kiểm tra khóa locale VI/EN và scoped `git diff --check`. Không chạy `tsc --noEmit` do workspace chỉ materialize source liên quan từ GitHub và thiếu node_modules/compiler; không cài thêm dependency. Chưa xác minh browser/extension đóng gói, AI provider thật hoặc Jira thật. Không build extension.

### Hotfix xác thực Review Comment và TicketDetails — 2026-12-21

- Payload Slack có identifier `STEP_CONFIGURE_NICKNAME` là hợp lệ. Validator trước đây từ chối toàn bộ phản hồi nếu JSON được bọc code fence, AI đánh giá `correct` nhưng tự thêm backtick, biến thể trùng lặp hoặc phần tùy chọn không hợp lệ. Không có response thô của lần lỗi thực tế nên chưa kết luận nhánh nào đã kích hoạt lỗi.
- Chấp nhận một code fence JSON bao quanh toàn bộ object, không trích JSON tùy ý từ prose. Chỉ chấp nhận một bản recommended hợp lệ; không cho Apply khi lỗi format, primary, ngôn ngữ hoặc mất identifier/fragment bắt buộc. Nếu status correct nhưng AI viết khác, giữ nguyên bản gốc, không áp dụng bản viết lại; không giữ bản dịch gắn với nội dung đã đổi nghĩa.
- Biến thể trùng/không hợp lệ, finding không trích từ nguồn, bản dịch thiếu/sai được bỏ riêng với cảnh báo VI/EN; kết quả chính hợp lệ vẫn có thể sử dụng. Bảo toàn chính xác identifier uppercase snake-case, chấp nhận Markdown escape underscore khi so sánh. Cảnh báo và mã lỗi riêng giúp phân biệt lỗi của AI khỏi input của người dùng. Không thay đổi consent, quyền Jira, tự đăng hay ghi log response thô.
- Sửa key của TicketComments: prop `ticket: string` nên dùng `key={ticket}`, không phải `ticket.key`.
- 55 Node tests liên quan đạt, gồm 4 regression mới và test response mô phỏng với chính payload Slack. Locale VI/EN và diff check đạt. Chưa chạy tsc vì workspace thiếu node_modules/compiler; chưa thử provider thật/Jira thật, browser hoặc build.
