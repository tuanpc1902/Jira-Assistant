# Review Optional adjustments - 2026-12-20

## Đối chiếu lại naming với Nex Dev Assistant v0.3.0

Nguồn đối chiếu: phần `FEATURE FLAG RULES` và `CONFIGURATION RULES` trong `src/sidepanel/sidepanel.js` của bản v0.3.0, cùng hai SQL mẫu KAN-1. Mẫu Flag là `ff.partner.user-login-history-date-range-filter.enabled` và dùng cùng key ở hai file ON/OFF; mẫu quy tắc Config đặt `v4` trước `url` và không có hậu tố `.enabled`. Bản nguồn yêu cầu tên nghiệp vụ, không lặp scope, không sửa key hiện hữu và không tự suy đoán scope hoặc giá trị. Prompt AI hiện chỉ nhận nội dung đã duyệt và trả tên ngắn; app không nối repo, không yêu cầu AI trả SQL và không chạy lại tự động. SQL tiếp tục do builder cục bộ sinh; procedure giữ cài đặt hiện hành vì template và SQL mẫu của bản gốc dùng tên procedure khác nhau.

Phạm vi: source của `AssistantReview.tsx`, `configSuggestion.ts`, `ticketConfig.ts`, locale và stylesheet liên quan. Chỉ review, không sửa ứng dụng. Giữ nguyên working tree có sẵn.

## Phát hiện

1. **P1 - Override cũ đi theo ticket mới.** `AssistantReview.tsx:200–201` chỉ thay issueKey và xóa issueSummary; kind, scope, name, value, valueType và description vẫn còn. Sau khi nạp lịch sử ticket A rồi chọn B, các giá trị của A được ưu tiên khi tạo SQL cho B (dòng 124–142); editingId cũng vẫn trỏ vào A nên có thể cập nhật nhầm mục lịch sử. Cần quy định reset các override gắn với ticket khi đổi ticket, đồng thời thoát chế độ sửa hoặc yêu cầu thao tác rõ ràng để đổi ticket của mục lịch sử.
2. **P1 - Giá trị bị ẩn vẫn quyết định SQL.** Trường value/valueType chỉ hiện khi draft.kind là config (dòng 222), nhưng generate vẫn áp dụng chúng trong Auto (dòng 140–141). Chọn Config → SQL NULL → Auto, rồi tạo ticket Config có Default value: 30 vẫn tạo NULL. Cần dùng effective kind, làm rõ override đang có hiệu lực và reset/khôi phục có chủ đích khi đổi loại.
3. **P2 - Auto Config không cho sửa giá trị trực tiếp.** Loại suy ra chỉ tồn tại trong generate, không cập nhật UI. Ticket nhận diện Config nhưng thiếu giá trị trả missingValue; phần chỉnh tay vẫn không hiện value/valueType cho đến khi người dùng tự chọn Configuration. Cần hiện loại đã nhận diện và trường tương ứng, tự mở phần cần bổ sung khi validation thất bại.
4. **P2 - Value type được chọn có thể bị bỏ qua.** Dòng 141 dùng trạng thái ô value để quyết định cả type. Chọn string nhưng để value trống trong ticket có Default value: 30 vẫn sinh số 30. Cần trạng thái Auto riêng cho valueType hoặc theo dõi override của type độc lập với value.
5. **P2 - Feedback và tổ chức form chưa rõ.** Tất cả lỗi nằm sau details (dòng 262–263), không gắn trường hoặc mở/focus nhóm lỗi. Có thể bỏ chọn mọi môi trường rồi mới bị báo lỗi khi tạo. Các trường summary/scope/name dùng hai cột nên name nằm lẻ hàng; Type nằm trong flex riêng và không cùng grid. Nên nhóm thông tin ticket, key, giá trị và đích triển khai; dùng lỗi tại trường, nút reset về dữ liệu ticket/default và chỉ báo trường đang override. Đây là đề xuất từ source, chưa kết luận hình ảnh render.

## Kiểm tra thực sự đã chạy

- Node với assert, gọi inferTicketConfig/suggestConfig và dùng đúng biểu thức chọn value/type của form: xác nhận NULL ẩn thay default 30 và selected string bị thay bằng inferred number khi value trống. Đây là tái hiện logic, không phải test tương tác React/browser.
- `git diff --check`: đạt.
- Chưa chạy ứng dụng/chụp screenshot: không có Playwright/Chromium trong môi trường đã kiểm tra ở task trước. Chưa kiểm tra Jira thật. Không build, không ghi Jira; chưa sửa năm phát hiện trên.

## Triển khai sửa sau review

Đã sửa cả năm phát hiện trong source:

- Đổi mã ticket reset draft theo settings và thoát editingId; sửa/hủy lịch sử vô hiệu hóa request sinh đề xuất đang chạy.
- Đổi loại xóa value/valueType. Kiểu giá trị có Auto riêng, explicit type không phụ thuộc manual value. Auto với manual value dùng string; có hint chọn số/boolean.
- Đọc detail khi nhập mã hợp lệ (debounce, bỏ phản hồi cũ) và suy luận loại cho UI. Config trong Auto hiện trường giá trị; generate vẫn đọc detail lại và dùng cùng resolver với preview.
- Tách `AssistantConfigAdjustments.tsx` cho presentation và `assistantConfigDraft.ts` cho draft/inference/resolution, giữ nguyên storage schema và SQL generator.
- Form chia nhóm identity/key, value, description và environment/procedure; có badge override, reset, lỗi tại trường và aria-describedby, mở/focus trường lỗi, chặn bỏ môi trường cuối cùng. Procedure không nằm trong details con để tránh lỗi validation bị che.

Kiểm tra: `./node_modules/.bin/tsc --noEmit`; `node --test tests/assistantConfigDraft.test.ts tests/assistantConfig.test.ts tests/assistantChecks.test.ts tests/assistantIssueDetail.test.ts` (4 file đạt, file mới có 7 regression cases); khóa locale VI/EN khớp; `git diff --check` đạt. Không có Playwright/Chromium nên chưa xem UI/screenshot hoặc test tương tác focus trong browser. Chưa xác minh Jira thật; không build.

## Sửa căn hàng Proposal identity and key

- Tách text nhãn thành span trong các field identity/key và value, dùng class riêng cho layout để không ảnh hưởng form khác.
- Input/select thống nhất box-sizing, height/min-height 42px, font 14px, line-height, padding và border radius; select giữ vùng riêng cho chevron của theme.
- Tách ba hàng nhãn/control/lỗi. Dùng CSS subgrid khi browser hỗ trợ để nhãn dài và lỗi không đẩy lệch control; browser cũ dùng hàng nhãn dự phòng hai dòng. Vùng nội dung hẹp giữ một cột và giảm padding fieldset.
- `./node_modules/.bin/tsc --noEmit` và `git diff --check` đạt. Không chạy lại test nghiệp vụ vì chỉ thay markup/CSS. Chưa kiểm tra screenshot/render do không có Playwright/Chromium; cần kiểm tra trực quan VI/EN, nhãn dài, lỗi và vùng nội dung hẹp khi browser khả dụng. Không build.

## Chọn loại cạnh Jira ticket

Sau review, loại Flag / Config được chọn trực tiếp cạnh ô Jira ticket, mặc định Feature Flag; không còn chế độ tự suy loại hoặc trường Loại trùng trong Điều chỉnh tùy chọn. Đổi ticket giữ loại đang chọn nhưng đặt lại các điều chỉnh khác; đổi loại xóa value/valueType nhập tay; nạp lịch sử khôi phục loại đã lưu. Dữ liệu ticket vẫn được dùng để gợi ý scope, tên và giá trị, không tự ghi Jira. Kiểm tra: `tsc --noEmit`, 24 test Assistant, khóa VI/EN và `git diff --check` đạt. Chưa xem trực quan vì browser được chia sẻ không truy cập được; không build hoặc xác minh Jira thật.


## Layout dialog Tạo từ AI — 2026-12-21

Review source phát hiện form config vẫn hiện cùng preview hoặc kết quả (`showEditor` luôn true trong mode config), khiến nội dung trùng và tăng cuộn; textarea chỉ bốn dòng; thao tác xác nhận/áp dụng nằm trong phần nội dung cuộn. Modal dùng chiều rộng chung 480px, metadata xếp dọc và không có bố cục riêng cho nội dung dài.

Đã sửa trong `src/AssistantAiNameDialog.tsx`, `src/assistant-review.css` và `src/locales/{vi,en}/aiProvider.json`:

- Tách rõ Nội dung → Xem trước → Kết quả bằng nhãn bước. Chỉ hiện editor khi chưa có preview/kết quả. Giữ nội dung đã nhập khi quay lại hoặc sửa/tạo lại.
- Dialog config có chiều rộng tối đa 640px, giới hạn theo viewport logic hiện có để hỗ trợ zoom; textarea chín dòng và vùng nhập/xem trước có chiều cao tối thiểu 10rem, bộ đếm ký tự ở form.
- Metadata preview có cột nhãn/giá trị, chuyển một cột khi dialog hẹp. Nút footer cho phép xuống dòng/xếp dọc theo chiều rộng container; dùng theme token hiện có.
- Chuyển nút xem trước, cho phép gửi và áp dụng tên sang `Modal.footer`, nằm ngoài vùng cuộn. Kết quả có mục mở rộng để đọc/sao chép nội dung đã gửi, cùng nút sửa nội dung/tạo lại.
- CSS mới chỉ áp dụng cho `.assistant-ai-name-dialog`; không đổi CSS toàn bộ modal. Mode rà tiếng Anh vẫn dùng nội dung và nhóm thao tác hiện có. Preview handler được tách hàm, giữ payload, masking, giới hạn và API cũ. Không đổi SQL generator, lưu trữ, quyền Jira hoặc xác nhận mỗi lần gửi.

Kiểm tra đã chạy: `./node_modules/.bin/tsc --noEmit` đạt; `node --test tests/aiConfigName.test.ts tests/aiCommentReview.test.ts` đạt 3 test; JSON/khóa VI/EN và `git diff --check` trên file task đạt. Không thêm test chỉ kiểm tra markup/CSS.

Giới hạn: chưa mở trang render hoặc screenshot. Không có Playwright trong `.local/tools/node_modules`/project và không tìm thấy Chromium/Chrome/Firefox tại các đường dẫn/công cụ hệ thống đã kiểm tra; không cài thêm dependency/browser. Cần xác minh trực quan input/preview/result/loading/error/disabled, VI/EN, light/dark, desktop/hẹp, zoom 75–150%, keyboard/focus và clipboard khi browser khả dụng. Source review và test hợp đồng AI không thay thế kiểm tra này. Không build, không gọi provider AI hoặc Jira thật.
