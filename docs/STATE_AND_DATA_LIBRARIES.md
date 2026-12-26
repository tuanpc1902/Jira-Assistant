# Áp dụng TanStack Table, Zod và Zustand

## Quyết định

- **TanStack Table**: áp dụng cho bảng báo cáo *Time by issue* trong `ReportTicketTable`: sắp xếp theo cột và phân trang 10 dòng. Thư viện headless nên giữ markup, CSS, bản địa hóa và accessibility của ứng dụng; không thay thế mọi bảng tĩnh. Dùng API v9 (`useTable`, feature opt-in) thay vì hướng dẫn v8 cũ.
- **Zod**: dùng ở ranh giới dữ liệu không đáng tin cậy. Meeting Hub localStorage và file JSON Timesheet Review được parse bằng schema runtime; dữ liệu sai định dạng không được đưa vào state. Không thay hàng loạt các type guard nội bộ.
- **Zustand**: dùng cho session identity dùng chung giữa các màn hình. Store chỉ giữ thông tin user đang chạy trong bộ nhớ, không persist credential. Capacity revision/sync state vẫn giữ nguyên cơ chế riêng.

## Phiên bản tham chiếu

Ngày 2026-12-19, package registry trả về `@tanstack/react-table` 9.3.1, `zod` 4.6.7 và `zustand` 5.1.0; package.json dùng range tương ứng `^`. Xác minh lại khi nâng cấp.

## Tài liệu chính thức

- [TanStack Table React quick start](https://tanstack.com/table/latest/docs/framework/react/quick-start), [migration](https://tanstack.com/table/latest/docs/framework/react/guide/migrating)
- [Zod basics](https://zod.dev/basics)
- [Zustand createStore](https://zustand.docs.pmnd.rs/reference/apis/create-store)

## Giới hạn và tiếp theo

Chưa chuyển các bảng worklog khác sang TanStack Table hoặc toàn bộ state ứng dụng sang Zustand. Typecheck đã chạy; chưa chạy kiểm thử UI/browser, test tự động, build hoặc Jira thật. Sau khi người dùng build/reload, cần kiểm tra sort/page, import JSON hợp lệ/không hợp lệ và đăng nhập/đăng xuất trên web cùng extension.
