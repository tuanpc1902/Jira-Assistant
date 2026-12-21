# AI Providers — mặc định tác vụ, trạng thái và lỗi

Cập nhật: 2026-12-21. Phạm vi đợt này là mặc định theo tác vụ, trạng thái cấu hình/kiểm tra và chẩn đoán lỗi. Không thêm provider, hồ sơ kết nối, chuyển provider tự động hoặc kiểm tra sinh nội dung thật.

## Cách dùng

Mở AI Providers từ biểu tượng phích cắm. Các tab kết nối vẫn giữ model/API key và thao tác tải danh sách/kiểm tra metadata hiện có.

- Extension hiển thị cấu hình đã lưu hoặc thay đổi chưa lưu. Nhập model/key hoặc chọn model khác sẽ xóa kết quả kiểm tra cũ và phần xác nhận đang mở. Thay đổi Chrome storage từ tab khác cũng làm mất hiệu lực kết quả cũ. Check đến muộn sau khi cấu hình đổi không được đánh dấu thành công.
- Web đọc key/model nền từ biến môi trường; lựa chọn model ở danh sách vẫn chỉ phục vụ kiểm tra, có nhãn Model kiểm tra tạm. Tải lại cấu hình xóa kết quả kiểm tra cũ và đọc trạng thái mới. Không coi chưa đọc được cấu hình là đã xác định thiếu cấu hình.
- Kiểm tra metadata thành công hiển thị đúng model và thời điểm nhận kết quả, chỉ trong phiên mở hộp thoại. Nó không xác nhận quyền sinh nội dung, quota hoặc chất lượng kết quả.
- Mở **Mặc định theo tác vụ** để chọn provider/model cho Đặt tên Flag/Config, Rà bình luận, Phân loại Bug, Tóm tắt, Test case, JQL, Bàn giao, Release note, Phân tích yêu cầu, Kế hoạch thực hiện, Phản hồi theo ngữ cảnh, Ưu tiên hôm nay, Giải thích rủi ro và Cập nhật cuối ngày. Có lưu rõ ràng và nạp lại/bỏ chỉnh sửa; không tự lưu từng phím.
- Dùng cấu hình chung giữ cách chọn provider sẵn sàng đầu tiên trước đây. Khi đã chỉ định một mặc định mà provider không còn sẵn sàng hoặc dữ liệu lưu bị hỏng, dialog không tự thay provider; phải chủ động chọn lại hoặc sửa mặc định. ID đúng định dạng không chứng minh model tồn tại hoặc tài khoản có quyền sử dụng.
- Mỗi lần gửi vẫn phải xem lại đích/model/nội dung và xác nhận. Chọn mặc định hoặc lưu cấu hình không gửi nội dung Jira.

## Luồng dữ liệu và lưu trữ

`AiTaskDefaults` đọc danh sách provider sẵn sàng cùng lựa chọn trên thiết bị, kiểm tra và lưu qua `aiProviderClient`. Ba nhóm dialog gọi `configuredTaskChoices(task)`, sau đó giữ lựa chọn trong bản xem trước của lần gửi.

Key mới `ja-ai-task-defaults-v1` có cấu trúc `{version:1,tasks:{<task>:{id,model}}}`. Chỉ các task/provider đã định nghĩa và model hợp lệ được đọc/lưu; bỏ thuộc tính ngoài schema, không lưu API key, prompt, ticket hoặc kết quả AI vào key này. Cấu hình sai được báo và giữ nguyên dữ liệu gốc cho đến khi người dùng chủ động lưu lại.

- Web lưu lựa chọn tác vụ trong localStorage của origin hiện tại.
- Extension lưu lựa chọn tác vụ trong chrome.storage.local. Các key `ja-ai-provider:<provider>` cũ không thay đổi: local giữ model nền, session giữ API key.
- Lựa chọn áp dụng trên thiết bị/origin, không theo tài khoản Jira; web và extension có vùng lưu riêng.
- Provider chưa có cấu hình nền hợp lệ/key sẵn sàng không được dùng chỉ nhờ model tác vụ. Không lưu bí mật vào lựa chọn tác vụ hoặc lịch sử kiểm tra.

Choice gửi tới API thêm `configuredModel` tùy chọn: model nền lúc đọc cấu hình, khác với `model` là model tác vụ đã duyệt. Web/extension dùng cùng `aiChoiceModelError` để chặn baseline đã đổi và model sai định dạng. Web tiếp tục lấy key từ môi trường; extension đọc lại session key sau khi được cấp quyền host. Caller cũ không có configuredModel vẫn phải khớp model nền như trước.

Đây là kiểm tra thay đổi cấu hình model, không phải cơ chế xác thực key hoặc chứng minh key không đổi. Web không nhận sự kiện khi biến môi trường ngoài ứng dụng thay đổi; dùng Tải lại cấu hình để đọc lại và xóa check cũ.

## Chẩn đoán lỗi

Transport phân biệt timeout, gián đoạn, lỗi mạng, HTTP 400/422, 413, 401/403, 404, 429 và 5xx. Không đưa body lỗi hoặc thông tin nhạy cảm của provider vào UI. Mọi lần gửi lại đều do người dùng xem trước/xác nhận; không thêm auto retry.

Generation phân biệt kết thúc do token/context, từ chối/chặn, chưa hoàn tất và phản hồi sai định dạng. Kết quả JSON sai contract hoặc tham chiếu nguồn sai của workspace trả invalidResponse. Các trường hợp này không được áp dụng như kết quả hoàn chỉnh. Giữ giới hạn nội dung/output của từng tính năng.

Đóng dialog vẫn bỏ qua kết quả đến muộn; chưa thêm cơ chế hủy request end-to-end. Timeout/đóng dialog không chứng minh provider đã dừng xử lý hoặc không tính phí. Chưa thêm token/cost dashboard, streaming hoặc suy đoán quota.

Đối chiếu stop reason với tài liệu chính thức khi triển khai:

- [Gemini GenerateContent](https://aistudio.google.com/api-reference/generate-content)
- [Claude stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)
- [OpenAI incomplete output](https://developers.openai.com/api/docs/guides/reasoning?api-mode=responses)

## Giao diện

Stylesheet riêng `src/ai-provider.css` dùng theme token hiện tại, giới hạn dialog 720px theo viewport logic/zoom. Khối trạng thái có nhãn và văn bản, không chỉ dựa vào màu. Mặc định tác vụ nằm trong details để không kéo dài phần kết nối ngay khi mở. Các hàng dùng hai cột và chuyển một cột theo container 500px; input/select có min-width:0, chiều cao thống nhất và lỗi tại trường. Nút cho phép wrap trên vùng hẹp.

Đây là mô tả triển khai CSS, chưa phải xác nhận trực quan. Không đổi font/brand/theme hoặc CSS toàn bộ modal.

## File trong phạm vi

- Mặc định và kiểm tra baseline: `shared/aiTaskDefaults.ts`, `src/aiProviderClient.ts`, `src/AiTaskDefaults.tsx`.
- Trạng thái và cấu hình: `src/AiProviderStatus.tsx`, `src/AiProviderSettings.tsx`, `src/ExtensionAiProviderSettings.tsx`, `src/AiProviderModelPicker.tsx`, `src/ai-provider.css`.
- Dialog sử dụng mặc định: `src/AssistantAiNameDialog.tsx`, `src/AiTextWorkspace.tsx`, `src/AiBugTriageDialog.tsx`.
- Transport và API: `shared/aiProviderProbe.ts`, `shared/aiTextGeneration.ts`, `shared/aiTextWorkspace.ts`, `server/aiProviders.ts`, `server/index.ts`.
- Locale: `src/locales/{vi,en}/aiProvider.json`.
- Test: `tests/aiTaskDefaults.test.ts`, `tests/aiProviderErrors.test.ts`, `tests/aiProviderRuntime.test.mjs`, `tests/aiProviders.test.ts`, `tests/aiTextWorkspace.test.ts`.
- Tài liệu: `README.md`, `PROJECT_STATUS.md`, `docs/AI_PROVIDERS.md`, `docs/AI_WORKSPACES.md`.

Giữ nguyên các thay đổi Flag/Config, `.idea` và file ngoài phạm vi có sẵn/đến từ phiên làm việc khác.

## Kiểm tra thực hiện

- `./node_modules/.bin/tsc --noEmit`: đạt.
- `node --test tests/aiTaskDefaults.test.ts tests/aiProviderErrors.test.ts tests/aiProviderRuntime.test.mjs tests/aiProviders.test.ts tests/aiTextWorkspace.test.ts tests/aiConfigName.test.ts tests/aiCommentReview.test.ts tests/aiBugTriage.test.ts`: 24 test đạt.
- Kiểm tra runtime dùng Vite SSR + React render HTML và storage/fetch/Chrome giả lập: VI/EN, nguồn cấu hình web/extension, lưu không kèm bí mật, dữ liệu hỏng, storage thiếu/quota, không gọi mạng extension trước quyền, baseline thay đổi và model dài. Đây không phải browser hoặc thử Chrome extension thật.
- JSON/khóa VI–EN và diff check trong phạm vi, gồm file mới: đạt.
- Chưa kiểm tra UI render/screenshot, bố cục desktop/hẹp, light/dark/zoom, focus/bàn phím hoặc clipboard thật. Môi trường thiếu Playwright/Chromium; không cài thêm.
- Chưa gọi provider/Jira thật, không build web/extension, không commit/push. Cần kiểm tra UI và extension đóng gói trước khi xác nhận đầy đủ yêu cầu không lệch layout.

## Bàn giao phiên tiếp theo

Người dùng sẽ tiếp tục trên ChatGPT web. [Ghi chú bàn giao 2026-12-21](AI_PROVIDER_HANDOFF_2026-12-21.md) có checklist browser/layout, giới hạn xác minh và prompt tiếp tục. Ưu tiên xác minh UI trước khi mở rộng tính năng; cần cung cấp đúng snapshot vì checkout hiện còn thay đổi chưa commit.
