# Frontend chính dùng repo UI-UX

V-INTERN lấy giao diện từ commit `d143e0931d48b8d7501bd07ed62e04673ec5d338` của repo UI-UX. Trong bản mặc định, Next.js dùng giao diện này cho trang chủ, đăng nhập, đăng ký, ứng tuyển, xác minh chứng nhận và các màn workspace của ba vai trò. Source giao diện nằm trong `src/ui-ux` và `src/app/(primary)`. Đường dẫn ảnh bắt đầu bằng `/ui-ux`.

Các địa chỉ phục vụ email, bookmark và callback GitHub tiếp tục dùng địa chỉ V-INTERN. Khi mở email dạng `/apply#verify=…`, cổng ứng tuyển dùng token xác minh và dọn fragment trước khi tải hồ sơ. Quản lý access token trong bộ nhớ, đồng bộ giữa tab, refresh cookie, đăng xuất và bắt buộc đổi mật khẩu dùng cơ chế phiên của V-INTERN.

Các màn hình chi tiết còn dùng layout tương thích tại `src/app/(classic)`. Workspace chính có lối vào lập đội và phiên theo mẫu, lịch phỏng vấn, công việc và bài nộp, chấm bài và hồ sơ. Các liên kết sâu vào chứng nhận, phiên, Sprint, task và phỏng vấn giữ địa chỉ hiện có. Tải PDF chứng nhận từ giao diện mới dùng tệp backend phát hành.

## Chạy local

Chạy tại repo frontend với Node 22 và cài qua `npm ci`. Trên máy Windows dùng `manual-runtime/Use-ProjectStorage.ps1` từ workspace gốc trước khi chạy npm. `NEXT_PUBLIC_API_BASE_URL=http://localhost:8080/api/v1` chọn NestJS local. Đặt biến trước khi build production. `npm run build` kiểm TypeScript. `npm run start` phục vụ mặc định ở cổng 3001.

`VINTERN_CLASSIC_ROUTES=1` lúc build cho phép chạy bộ kiểm thử nghiệp vụ hiện có với bộ URL và selector cũ. Bản build mặc định dùng UI-UX. Trang `/interface` phục vụ các kiểm tra trình duyệt UI-UX trong cùng CI full stack. CI tiếp tục chạy toàn bộ các bước đã có và bổ sung `scripts/ui-ux-primary-live.mjs` để kiểm đăng nhập, khôi phục và thu hồi phiên của cả ba vai trò với database QA.
