# Kế hoạch Dashboard và tùy chọn giao diện

Ngày: 2026-12-15. Tài liệu của session phân tích độc lập; không phải xác nhận triển khai hoặc kiểm tra Jira thật.

## Mục tiêu và phạm vi

Chuyển khung ứng dụng dùng chung cho extension và web sang Dashboard: điều hướng ở cạnh trái trên desktop, vùng làm việc tận dụng chiều ngang, công cụ thường dùng ở header gọn. Người dùng chuyển điều hướng giữa **Icon** và **Chi tiết** và tùy chỉnh zoom trong Settings.

Giữ Worklog làm màn hình làm việc mặc định. Dashboard ở đây là bố cục ứng dụng, không thêm một trang tổng quan/KPI trùng với Worklog và Reports. Giữ nguyên sáu màn hình, bộ đếm, nháp, editor, API và quy tắc gửi Jira. Capacity tiếp tục là kế hoạch dự kiến, không trộn vào số giờ thực tế.

## Hiện trạng và vấn đề

- Extension mở trong tab riêng, không phải popup hẹp; `src/main.tsx` dùng chung với web. Chỉ sửa extension manifest sẽ không giải quyết bố cục.
- `.wrap` trong `src/style.css` giới hạn 1200px/92%, làm Calendar, Timesheet và Capacity mất diện tích trên màn hình rộng.
- Header ghép thương hiệu, sáu tab và theme/ngôn ngữ/sync/kết nối trong cùng hàng. Các breakpoint 990px/895px đẩy thành hai hàng; tên tab dài ở tiếng Việt làm tăng áp lực ngang.
- Heading có margin trên 30px và dưới 22px; cộng header hai hàng làm giảm chiều cao dữ liệu. Các tác vụ phụ cần đưa về Settings, tránh thêm một hàng công cụ cố định nữa.
- `src/styles/app.css` được import trong layer; `src/style.css` có nhiều override/breakpoint theo thứ tự. Khung mới cần selector riêng có phạm vi để tránh đụng các màn hình cũ.
- CSS hiện có `aside { display: contents }` dưới 895px. Sidebar mới không được vô tình nhận quy tắc này.
- Calendar dùng chiều cao logic 72px/giờ, nhưng tính thời gian từ tọa độ `clientY` và `getBoundingClientRect()` ở cả pointerdown lẫn range kéo. Zoom CSS làm tọa độ hiển thị khác pixel logic; chỉ đổi CSS sẽ gây tạo giờ sai.
- Dialog nằm trong top layer; kích thước `100vw`/`dvh`, sticky header và vùng cuộn cần kiểm tra khi zoom khác 100%.
- Repo đang có thay đổi chưa commit liên quan ticket, báo cáo và Capacity; không reset/rewrite các phần đó.

## Bố cục chốt trước triển khai

1. Sidebar có thương hiệu, sáu mục điều hướng, nút chuyển Icon/Chi tiết và mục Settings ở vị trí dễ tìm. Bản chi tiết hiển thị icon + tên; bản icon vẫn có accessible name, tooltip và dấu hiệu mục đang chọn. Toggle lưu trên trình duyệt, không cần reload.
2. Cột nội dung có header thấp, tiêu đề màn hình rõ, sync và tài khoản/kết nối. Hành động chính của từng màn hình giữ cạnh tiêu đề hoặc trong toolbar màn hình; không nhân đôi các nút ghi giờ/sync.
3. Mặc định vùng làm việc rộng, padding vừa phải. Chế độ giới hạn chiều rộng là tùy chọn cho người dùng màn hình lớn muốn tập trung đọc.
4. Dữ liệu dài tiếp tục cuộn trong khung Calendar/Reports/Capacity; không dùng `overflow-x: hidden` toàn trang để che lỗi layout. Các grid con cần `min-width: 0`/`minmax(0, 1fr)`.
5. Màn hình hẹp chuyển điều hướng sang hàng ngang có thể cuộn; không giữ sidebar chiếm 200px và không thêm drawer cần một luồng thao tác mới. Giữ Settings, kết nối và mọi mục điều hướng truy cập được. Responsive không được ghi đè lựa chọn Icon/Chi tiết đã lưu của desktop.

## Settings

| Tùy chọn | Mặc định/giới hạn đề xuất | Lý do và hành vi |
| --- | --- | --- |
| Zoom giao diện | 100%; 75–150%, bước 5% | Kéo thanh để xem trước phần trăm, thả để áp dụng toàn giao diện; bàn phím áp dụng ngay; có nút về 100%; không thay zoom của toàn Chrome |
| Điều hướng | Chi tiết; Icon/Chi tiết | Dùng chung state với toggle sidebar; không tạo hai giá trị dễ lệch nhau |
| Mật độ | Thoải mái/Gọn | Điều chỉnh spacing và chiều cao chrome/dòng có chọn lọc; không giảm font nhỏ toàn bộ hoặc đổi 72px/giờ của Calendar |
| Chiều rộng nội dung | Rộng/Giới hạn | Mặc định tận dụng màn hình; tùy chọn giữ khả năng tập trung trên màn rất lớn |
| Theme | Theo hệ thống/Sáng/Tối | Dùng chung cơ chế/key `ja-theme` hiện tại; không tạo theme state thứ hai |
| Ngôn ngữ | VI/EN | Dùng `setLanguage` và key hiện tại; Settings phải đổi ngôn ngữ ngay |
| Giảm chuyển động | Tôn trọng hệ điều hành; cho phép giảm thêm | Chặn animation/transition trang trí khi người dùng cần; không ảnh hưởng timer/sync thực tế |

Không thêm tùy chọn chưa có hành vi rõ như đổi mục tiêu giờ làm, sửa quyền Jira, cache/sync chính sách mới hoặc thay đổi nghiệp vụ. Tần suất đồng bộ hiện có giữ nguyên. Nút reset chỉ reset tùy chọn UI đã mô tả; không xóa nháp, timer, cấu hình Jira, CSV hay kế hoạch Capacity. Nếu theme/ngôn ngữ không nằm trong phạm vi reset, ghi rõ phạm vi trên UI.

## Contract zoom và lưu tùy chọn

- Dùng module preference riêng, schema/version rõ, đọc JSON phòng thủ. Dữ liệu sai kiểu/enum không hợp lệ/quá giới hạn quay về mặc định hoặc clamp có chủ đích; chỉ lưu field được phép. Lỗi localStorage không làm crash ứng dụng.
- Tùy chọn UX/UI thuộc trình duyệt/profile đang dùng; web và extension có origin riêng. Không quảng cáo đồng bộ theo tài khoản hoặc qua các máy nếu chưa triển khai. Không dùng khóa nháp/timer/capacity làm nơi lưu UI.
- Áp dụng zoom ở cấp document/ứng dụng để cả Settings và dialog nhất quán. Không dùng `transform: scale()` do không thay layout flow và dễ phá fixed/sticky, vùng cuộn.
- Chuẩn hóa tọa độ Calendar: đổi pixel hiển thị về pixel logic bằng tỷ lệ chiều cao rendered của cột với chiều cao logic (`72 * 24`). Sửa cả pointerdown và range kéo; xem thêm auto-scroll ở mép cột.
- Responsive cần xét diện tích nội dung thực tế sau sidebar và zoom. Nếu media queries theo viewport không đủ, dùng container queries hoặc biến viewport hiệu dụng; không assume viewport 1200px luôn đủ cho hai cột.
- Kiểm tra dialog rộng/cao khi zoom lớn: nội dung cuộn được, hàng tiêu đề/nút đóng vẫn thấy, modal không tràn viewport vì `100vw`/`dvh` bị nhân zoom lần nữa. Cân nhắc biến kích thước viewport chia cho zoom nếu cần.
- Nếu đồng bộ preference giữa tab, nhận storage event không được ghi đè nháp hoặc làm remount mất state đang nhập. UI theme/ngôn ngữ phải cập nhật nhất quán với nguồn dữ liệu hiện có.

## Accessibility và tương tác

- Điều hướng dùng landmark `nav`, mục active có `aria-current="page"`; không thêm `role="tablist"` nếu không triển khai hành vi phím mũi tên của tabs.
- Mọi nút icon có accessible name; toggle có `aria-expanded`/nhãn hành động phù hợp và focus ring rõ. Icon SVG trang trí không tạo tên lặp.
- Settings dùng label gắn với select/range/checkbox; giá trị zoom đọc được và điều chỉnh bằng bàn phím. Reset không tải lại trang.
- Bàn phím truy cập đủ navigation, Settings, zoom, sync, tạo giờ và đóng dialog. Có skip link đến nội dung chính nếu thêm sidebar nhiều mục.
- Chế độ Gọn vẫn giữ vùng bấm đủ dùng; không dựa duy nhất vào màu để phân biệt mục active, nháp/lỗi/đã đồng bộ.
- Tôn trọng `prefers-reduced-motion`; tooltip icon không chỉ dùng hover nếu tooltip mang thông tin thiết yếu.
- Chuỗi mới có đủ `src/locales/vi` và `src/locales/en`; kiểm tra tên tab Việt dài và site/ticket summary dài.

## Tiêu chí nghiệm thu và kiểm tra

1. Sáu màn hình hiện có và Settings truy cập được trong cả Icon/Chi tiết; chuyển tab không đổi API, timer hoặc dữ liệu nháp.
2. Sidebar thu gọn có hiệu quả tăng vùng dữ liệu; màn hình rộng sử dụng diện tích vượt giới hạn 1200px khi chọn Rộng.
3. Zoom 75%, 100%, 125%, 150% có hiệu lực không cần reload; kéo thanh áp dụng khi thả, bàn phím áp dụng ngay; vẫn truy cập được Settings và nút về 100%. Reload giữ tùy chọn. Preferences sai JSON/sai kiểu/enum ngoài tập hợp không làm crash.
4. Desktop 1440px, laptop 1280px, tablet khoảng 768px và mobile 390px không tràn ngang toàn trang; bảng/lịch lớn cuộn bên trong khung cho phép. Kiểm tra tổ hợp viewport hẹp + zoom lớn, không chỉ từng yếu tố riêng.
5. Calendar chọn một ô và kéo tạo 15/30/60 phút đúng giờ ở từng mức zoom; thử gần đầu/cuối cột, kéo cuộn; thay zoom không làm ghi nhầm phút.
6. Editor worklog, chi tiết ticket, kết nối và modal Capacity có nút đóng/tiêu đề và nội dung cuộn trong viewport ở zoom lớn, cả sáng/tối.
7. Theme/ngôn ngữ thay trong Settings cập nhật đúng và lưu tương thích; mật độ/chế độ rộng và giảm chuyển động không ảnh hưởng nghiệp vụ.
8. Session review kiểm tra diff độc lập, gửi lỗi cho session triển khai; kiểm tra lại lỗi sau sửa. TypeScript `node_modules/.bin/tsc.cmd --noEmit` và các test liên quan chạy được; test preference tập trung validation/persistence contract, không mirror markup.
9. Cập nhật README/PROJECT_STATUS đúng hành vi cuối cùng và bằng chứng kiểm tra. Không chạy build, không ghi Jira thật; user tự build/reload extension. Các kiểm tra không chạy phải ghi là chưa kiểm tra.

## Phân vai và trạng thái

- Session phân tích: đọc mã/docs, ghi quyết định và rủi ro tại file này; không sửa code giao diện.
- Session triển khai: sở hữu source và localization; phản hồi phát hiện của phân tích/review; không tự xác nhận chất lượng cuối cùng.
- Session review: kiểm tra plan và diff bằng suy nghĩ độc lập, ưu tiên regression/zoom/accessibility; không dựa vào lời khẳng định của người triển khai.
- Root: điều phối, kiểm tra bằng chứng, cập nhật tài liệu sử dụng/trạng thái và báo phần source sẵn sàng.

Đã hoàn thành trong session phân tích: đọc README, PROJECT_STATUS, Capacity contract, main.tsx, CSS và Calendar; xác định các rủi ro nêu trên và trao đổi trực tiếp với session triển khai/review. Chưa triển khai hoặc chạy type-check/test trong session này.

## Phân tích bổ sung: kéo lịch và reset

- `autoScroll()` so `clientY` với `getBoundingClientRect()` của vùng cuộn; cả hai cùng pixel hiển thị, nên không chia ngưỡng mép một lần nữa. `scrollTop += 5` vẫn là pixel logic, làm tốc độ cảm nhận thay đổi theo zoom nhưng không sai thời gian nếu `range()` chuẩn hóa theo cột sau mỗi frame.
- Cleanup khi Calendar unmount đã hủy animation frame; đổi trang sang Settings sẽ kết thúc vòng cuộn. Nếu nhận zoom từ storage event của tab khác ngay khi đang kéo, cân nhắc hủy drag để tránh anchor trước thay đổi giao diện kết hợp với vị trí con trỏ sau thay đổi. Đây là tăng độ chắc chắn, tách khỏi lỗi sai tọa độ bắt buộc sửa.
- Reset phải giữ cùng instance Work (key vẫn scope tài khoản/CSV, không đưa preference vào key) để không làm mất state bộ đếm/editor/bộ lọc; không gọi `location.reload()`.
- Kiểm tra reset bằng snapshot các khóa dữ liệu thực sự đang dùng: `ja-v1-*` (logs/timer), `ja-capacity-v1:*` và catalog, CSV, `ja-sync`, `ja-theme`, `ja-language`. Chỉ `ja-ui-preferences-v1` được đổi. Nếu bộ đếm đang chạy, `running`, `start`, `elapsed`, `key` và `title` phải giữ; thời gian hiển thị có thể tiếp tục tăng bình thường.
- Session review đã đối chiếu plan và bổ sung kiểm tra vùng nội dung bên trong sau khi trừ sidebar/zoom (weekbody, report filters, scheduler scroll) và vùng bấm chế độ Gọn; không chỉ kiểm tra khung ngoài.

## Phát hiện khi kiểm tra thao tác zoom bằng chuột

Kiểm tra thực tế phát hiện việc áp dụng zoom ở từng sự kiện kéo làm thanh trượt đổi vị trí/kích thước dưới con trỏ. Reviewer tái hiện độc lập tại 1920px: kéo từ 100% tới vị trí dự kiến 125% gây dao động tới 75%/150%. Vì vậy, triển khai đổi sang xem trước giá trị trong khi giữ con trỏ và áp dụng zoom khi thả, hủy thao tác thì trả giá trị đã lưu; bàn phím vẫn áp dụng ngay. Root đã kiểm tra lại kéo đúng 125% ở 1920px. Kết quả kiểm tra cuối cùng được ghi trong `PROJECT_STATUS.md`.
