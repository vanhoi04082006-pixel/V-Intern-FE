# Frontend chính dùng repo UI-UX

V-INTERN lấy giao diện từ commit `d143e0931d48b8d7501bd07ed62e04673ec5d338` của repo UI-UX. Trong bản mặc định, Next.js dùng giao diện này cho trang chủ, đăng nhập, đăng ký, ứng tuyển, xác minh chứng nhận và các màn workspace của ba vai trò. Source giao diện nằm trong `src/ui-ux` và `src/app/(primary)`. Đường dẫn ảnh bắt đầu bằng `/ui-ux`.

Các địa chỉ phục vụ email, bookmark và callback GitHub tiếp tục dùng địa chỉ V-INTERN. Khi mở email dạng `/apply#verify=…`, cổng ứng tuyển dùng token xác minh và dọn fragment trước khi tải hồ sơ. Quản lý access token trong bộ nhớ, đồng bộ giữa tab, refresh cookie, đăng xuất và bắt buộc đổi mật khẩu dùng cơ chế phiên của V-INTERN.

Trong bản mặc định, các đường dẫn workspace `/admin`, `/instructor` và `/intern` cùng các đường dẫn con đều vào giao diện UI-UX. Bản đồ tại `src/ui-ux/lib/entry-routes.ts` giữ liên kết từ email, thông báo và bookmark. Các màn thiếu được thiết kế theo bộ thẻ, nút, màu và kiểu chữ của UI-UX. Chúng dùng API hiện có để mở phiên từ mẫu, phân công, điều phối Sprint, xử lý nhiệm vụ và bài nộp, mở phòng phỏng vấn, tra cứu kết quả và tải tệp. Trạng thái hoàn tất hiển thị sau khi backend xác nhận.

Trang quên mật khẩu hướng dẫn liên hệ người phụ trách tuyển dụng hoặc quản trị viên. Backend hiện hỗ trợ đổi mật khẩu khi đã đăng nhập và cấp lại chứng danh phỏng vấn từ màn quản lý hồ sơ.

Giảng viên vào **Dự án & Mẫu** để mở ngay thư viện. Danh sách tìm kiếm và phân trang qua API. Chi tiết hiển thị đề bài, quy tắc nghiệp vụ, kiến trúc, Sprint, nhiệm vụ, mốc, tiêu chí bàn giao và gói khởi tạo ZIP khi mẫu có học liệu. Mẫu cũ thiếu gói ZIP vẫn xem được đề bài và kế hoạch. Sinh viên tải đúng gói được ghim theo phiên. ZIP chỉ xây từ học liệu công khai và dữ liệu mẫu của định nghĩa đang xem.

KPI lấy điểm từ danh sách kỳ và mở nguồn điểm bằng API chi tiết. Lương ảo phân trang ở backend theo kỳ. Số dư toàn cục và thu nhập theo kỳ hiển thị từ hai trường riêng của API.

## Chạy local

Chạy tại repo frontend với Node 22 và cài qua `npm ci`. Trên máy Windows dùng `manual-runtime/Use-ProjectStorage.ps1` từ workspace gốc trước khi chạy npm. `NEXT_PUBLIC_API_BASE_URL=http://localhost:8080/api/v1` chọn NestJS local. Đặt biến trước khi build production. `npm run build` kiểm TypeScript. `npm run start` phục vụ mặc định ở cổng 3001.

`VINTERN_CLASSIC_ROUTES=1` lúc build cho phép chạy bộ kiểm thử nghiệp vụ hiện có với bộ URL và selector cũ. Bản build mặc định dùng UI-UX. Trang `/interface` phục vụ các kiểm tra trình duyệt UI-UX trong cùng CI full stack. CI tiếp tục chạy toàn bộ các bước đã có và bổ sung `scripts/ui-ux-primary-live.mjs` để kiểm đăng nhập, khôi phục và thu hồi phiên của cả ba vai trò với database QA.

## Bản phát hành

CI full stack checkout đúng SHA backend trong `COMPATIBLE_BE_SHA`. Kiểm tra thư viện trên UI-UX mở mẫu và giải nén ZIP để đối chiếu tệp công khai. Trên server dùng bản build mặc định với `NEXT_PUBLIC_API_BASE_URL=/api/v1` sau reverse proxy HTTPS cùng origin. Hướng dẫn image, migration và các biến môi trường nằm trong thư mục `deploy` của repo backend.
