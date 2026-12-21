# Bàn giao AI Provider cho phiên ChatGPT web

Ngày bàn giao: 2026-12-21.

## Mục tiêu tiếp theo

Người dùng đã yêu cầu triển khai AI Provider đợt 1 và nhấn mạnh: **UI phải đẹp, không crash hoặc lệch layout**. Source đã triển khai và kiểm tra tự động; ưu tiên của phiên tiếp theo là kiểm tra browser thực tế, sửa vấn đề giao diện/runtime nếu có và ghi nhận bằng chứng. Không cần triển khai lại từ đầu hoặc tự mở rộng phạm vi.

Đọc `AGENTS.md`, `README.md`, `PROJECT_STATUS.md`, [AI Providers](AI_PROVIDERS.md), [AI Workspaces](AI_WORKSPACES.md) và [review dialog Tạo từ AI](ASSISTANT_ADJUSTMENTS_REVIEW_2026-12-20.md).

## Source đã hoàn thành

1. Mặc định provider/model cho 8 tác vụ: đặt tên Flag/Config, rà tiếng Anh, phân loại Bug, tóm tắt, test case, JQL, bàn giao và release note.
2. Lưu lựa chọn không chứa bí mật ở `ja-ai-task-defaults-v1`: localStorage cho web, chrome.storage.local cho extension. Không chuyển nơi lưu API key hiện có.
3. Nối lựa chọn tác vụ vào cả ba nhóm dialog gửi AI. Mặc định không khả dụng/hỏng phải yêu cầu chọn lại, không tự thay provider.
4. Kiểm tra model nền bằng `configuredModel` trước khi gửi; `model` là model tác vụ được duyệt. Caller cũ vẫn hoạt động. Shared guard dùng cho web và extension.
5. Trạng thái chưa đọc được cấu hình/thiếu cấu hình/đã lưu/đang chỉnh; kết quả kiểm tra metadata gắn model và thời điểm. Sửa model/key hoặc Chrome storage đổi làm mất hiệu lực check cũ. Kiểm tra này chưa chứng minh sinh nội dung được.
6. Lỗi timeout, gián đoạn, mạng, HTTP, phản hồi bị cắt/chặn/chưa hoàn tất/sai cấu trúc được phân biệt. Không áp dụng kết quả dở dang hoặc tự gửi lại.
7. UI có stylesheet riêng theo theme, dialog tối đa 720px theo viewport logic, mục mặc định tác vụ mở rộng, các hàng hai cột chuyển một cột khi container hẹp.

Dialog **Tạo từ AI** đã được chỉnh ở lượt trước: ba bước Nội dung → Xem trước → Kết quả; footer ngoài vùng cuộn; textarea lớn và bộ đếm; xem lại nội dung đã gửi và sửa/tạo lại. Cũng chưa có xác minh browser cho layout này.

## Các file cần tập trung

- `src/AiProviderSettings.tsx`, `src/ExtensionAiProviderSettings.tsx`: cấu hình, check metadata, trạng thái, xử lý async.
- `src/AiTaskDefaults.tsx`, `src/AiProviderStatus.tsx`, `src/ai-provider.css`: form mặc định và trình bày trạng thái.
- `src/aiProviderClient.ts`, `shared/aiTaskDefaults.ts`: đọc/lưu, lựa chọn provider/model và guard cấu hình.
- `src/AssistantAiNameDialog.tsx`, `src/AiTextWorkspace.tsx`, `src/AiBugTriageDialog.tsx`: áp dụng mặc định, xem trước, xác nhận gửi.
- `shared/aiProviderProbe.ts`, `shared/aiTextGeneration.ts`, `shared/aiTextWorkspace.ts`, `server/aiProviders.ts`, `server/index.ts`: transport, chẩn đoán và API.
- `src/locales/{vi,en}/aiProvider.json`: nhãn mới.
- Danh sách đầy đủ và contract trong [AI Providers](AI_PROVIDERS.md).

## Kiểm tra đã chạy ở lượt triển khai

```bash
./node_modules/.bin/tsc --noEmit
node --test tests/aiTaskDefaults.test.ts tests/aiProviderErrors.test.ts tests/aiProviderRuntime.test.mjs tests/aiProviders.test.ts tests/aiTextWorkspace.test.ts tests/aiConfigName.test.ts tests/aiCommentReview.test.ts tests/aiBugTriage.test.ts
```

- TypeScript: đạt.
- 24 test: đạt, bao gồm dữ liệu lưu hỏng, provider mất khả dụng, model tác vụ/model nền khác nhau, baseline đổi, lỗi provider và phản hồi không hoàn chỉnh.
- Runtime smoke: Vite SSR + React render HTML bằng VI/EN, Chrome/storage/fetch giả lập; kiểm tra đọc/lưu trên web/extension, thiếu storage, quota, không lưu thuộc tính bí mật và guard model nền.
- Khóa locale VI/EN, review diff và whitespace trong phạm vi, kể cả file mới: đạt.

**SSR không phải browser test, không đo spacing/overflow và không xác nhận tương tác bàn phím, quyền Chrome hoặc Jira/provider thật.**

## Phần chưa kiểm tra — ưu tiên phiên tiếp theo

- [ ] Kiểm tra công cụ/browser sẵn có. Lượt trước không có Playwright/Chromium; chưa cài thêm. Theo AGENTS.md, không tự cài nếu người dùng chưa yêu cầu.
- [ ] Mở trang render thật hoặc xem screenshot; không suy ra UI đạt chỉ từ CSS/typecheck/SSR.
- [ ] Desktop và vùng nội dung hẹp: gợi ý 1440px, 768px, 390px; VI/EN; light/dark; zoom 75%, 100%, 125%, 150%.
- [ ] AI Provider: ba tab, mở/đóng mặc định tác vụ, nhãn dài/model dài, căn hàng input/select, wrap nút, cuộn modal, lỗi tại trường và không cuộn ngang.
- [ ] Loading, thiếu provider/key, lỗi tải status/model list, storage không sẵn sàng và lỗi lưu: báo rõ, không crash, không ghi đè cấu hình đã lưu khi tải lỗi.
- [ ] Lưu/reload mặc định, đổi provider/model, bỏ chỉnh sửa; mặc định hỏng/provider mất key không tự chọn provider thay thế.
- [ ] Kiểm tra metadata rồi sửa model/key: check cũ và xác nhận cũ không còn hiệu lực; thử phản hồi chậm và storage đổi từ tab khác.
- [ ] Xem trước yêu cầu ở từng nhóm dialog: đúng provider/model tác vụ; Hủy/đóng không tự gửi; xác nhận từng lần, không gửi trùng hoặc tự retry.
- [ ] Dialog Tạo từ AI: kiểm tra ba bước, footer luôn truy cập được, nội dung dài và kết quả dài, trở lại sửa, loading/error/disabled và giữ dữ liệu nhập.
- [ ] Keyboard/focus: Tab, mũi tên/Home/End ở tab provider, Escape/đóng modal, nhãn control, focus rõ và copy.
- [ ] Sau mọi sửa TypeScript: chạy tsc và test liên quan, diff check gồm file mới; cập nhật trạng thái xác minh thực tế.

Có thể chạy Vite development, không phải build:

```bash
./node_modules/.bin/vite --host 127.0.0.1 --port 4318
```

Vite standalone không cung cấp backend AI của web. Dùng API mock để kiểm tra UI hoặc backend web cục bộ đã có. Không gửi key/dữ liệu Jira thật chỉ để kiểm tra layout. Harness `tests/capacity-ui.mjs` chỉ dành cho Capacity, không phải harness AI Provider.

## Ranh giới và trạng thái checkout

- Chưa gọi provider/Jira thật; chưa build web/extension, reload extension, commit hoặc push.
- Người dùng tự build/cập nhật extension. Không tự chạy build khi chưa có yêu cầu rõ.
- Có nhiều thay đổi chưa commit và file mới chưa được Git theo dõi. Kiểm tra git status trước khi sửa, giữ nguyên thay đổi của người dùng/các phiên khác. Đặc biệt không reset/clean hoặc sửa `.idea`, Flag/Config ngoài phạm vi hay file Zone.Identifier để dọn working tree.
- Nếu phiên web chỉ đọc repository từ remote, nó có thể chưa thấy source mới ở checkout này. Cần cung cấp snapshot source hiện tại cùng ghi chú này hoặc dùng kết nối có quyền đọc đúng workspace; tài liệu bàn giao không tự chuyển các thay đổi chưa commit sang web.
- Không tự thêm kiểm tra sinh nội dung thực tế, nhiều profile, theo dõi token/chi phí, provider nội bộ, streaming hoặc fallback. Các phần này chưa thuộc đợt 1.
- Đóng dialog hiện chỉ bỏ qua kết quả đến muộn, chưa hủy request end-to-end; không cam kết provider đã dừng xử lý/tính phí.

## Prompt có thể dùng cho phiên tiếp theo

> Tiếp tục từ docs/AI_PROVIDER_HANDOFF_2026-12-21.md trong snapshot source hiện tại. Đọc AGENTS.md và các tài liệu được dẫn, kiểm tra git status, giữ nguyên mọi thay đổi chưa commit. AI Provider đợt 1 đã triển khai; tsc và 24 test đã đạt, nhưng UI chưa được kiểm tra trực quan. Ưu tiên mở app với API mock, xem render/screenshot ở desktop/hẹp, VI/EN, light/dark, zoom 75–150%; rà cả AI Provider và dialog Tạo từ AI. Sửa lỗi layout/runtime trong phạm vi, giữ cơ chế xem trước và xác nhận từng lần gửi. Không tự cài dependency/browser, build, commit/push hoặc ghi Jira thật. Phân biệt rõ source/test/SSR/browser/provider thật trong báo cáo cuối.

Lượt ghi chú bàn giao chỉ sửa tài liệu; không chạy lại tsc/test nghiệp vụ. Kết quả 24 test ở trên là kết quả của lượt triển khai ngay trước bàn giao.
