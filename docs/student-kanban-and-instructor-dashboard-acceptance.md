# Nghiệm thu bảng công việc, Mentor và tổng quan giảng viên

Ngày kiểm tra: 30/12/2026. Thực hiện trên bản localhost hiện có; không tạo bản ứng dụng khác, không reset tài khoản hoặc dữ liệu hệ thống.

## Thay đổi theo phản hồi

| Phản hồi | Thay đổi | Kết quả đã đối chiếu |
| --- | --- | --- |
| Tổng quan giảng viên ít màu và thiếu điểm nhấn | Giữ bố cục sổ tay, bổ sung năm màu cho năm thẻ, viền mực, bóng đổ và tiêu đề các khối nội dung | Trình duyệt xác nhận năm màu nền khác nhau. Phạm vi phiên/Sprint vẫn lấy từ dữ liệu đang chọn. |
| Việc của tôi và Bảng công việc trùng nhau | Một mục **Công việc của tôi**, lấy Kanban làm giao diện chính. Đường dẫn Bảng công việc cũ vẫn mở cùng bảng | Nhóm Dự án có bốn mục: Dự án, Công việc của tôi, Hạn nộp và phân công, Kho mã GitHub. |
| Bốn việc hoàn thành biến mất trên bảng | Mặc định lấy tất cả nhiệm vụ được giao qua đủ các trang dữ liệu, gồm cả Sprint cũ | Tài khoản trong phản hồi có **7 nhiệm vụ, 4 hoàn thành**. Bốn thẻ hoàn thành xuất hiện ở cột tương ứng. Có thể lọc lại theo Sprint, trạng thái và tên/mã việc. |
| Không bắt đầu/kéo thả được | Tay nắm kéo riêng; chuyển Cần làm sang Đang làm lưu qua API. Đọc phiên bản mới nhất trước khi lưu. Kéo sang Đã nộp sẽ mở trang xác nhận bài | Hai nhiệm vụ tạm được tạo trên phân công hiện có để thử riêng nút Bắt đầu và kéo thả. Cả hai yêu cầu PATCH trả **200**, thẻ chuyển đúng cột; sau kiểm tra đã xóa nhiệm vụ tạm. |
| Nhiệm vụ chờ việc trước không giải thích | Backend trả trạng thái phân công và mã công việc còn chặn. Thẻ và thông báo nêu rõ các mã cần hoàn thành | Thử bấm Bắt đầu ở việc bị chặn: có thông báo, trạng thái trong SQL vẫn Cần làm. Lịch sử của phân công/Sprint đã đóng chỉ cho xem. |
| Chuyển các trang con chưa mượt | Giữ thanh điều hướng nhóm ổn định; liên kết trong workspace dùng điều hướng nội bộ, bỏ hiệu ứng chờ giữa trang | Đã chuyển đủ bốn mục Dự án và bốn mục Kết quả. Cả tám giữ nguyên `performance.timeOrigin`, không nạp lại tài liệu trình duyệt. |
| Khoảng trống dưới Hồ sơ | Đưa thẻ tài khoản ngay sau menu Sinh viên; Hồ sơ và GitHub dùng hai cột khi đủ rộng | Đo khoảng cách Hồ sơ–thẻ tài khoản dưới 70 px ở desktop. Trang Hồ sơ 390 px không tràn ngang. |
| Mentor quá nhỏ | Khung trò chuyện gần hết chiều cao màn hình, lịch sử bên trái, nội dung ở giữa, ô soạn dưới cùng. Điện thoại có nút mở lịch sử | Đo khung trên viewport 1480×1000: rộng trên 1000 px, cao trên 620 px. Có tạo hội thoại, lưu trữ, sao chép, trạng thái gửi và lỗi. |
| Thao tác thiếu thông báo | Lưu thành công có thông báo sau phản hồi API; lỗi vừa hiện trong trang vừa có thông báo. Gửi Mentor bị lỗi sẽ kiểm tra lại lịch sử trước khi khôi phục nội dung | Kiểm thử ba tình huống Mentor: câu hỏi đã lưu, chưa lưu, và gửi lại đúng câu chữ cũ. Không tạo bản sao do nhầm câu hỏi cũ với lượt mới. |
| Giảng viên không duyệt được bài đang lỗi chấm | Phân biệt chờ chấm, chấm gặp sự cố, cần bổ sung bằng chứng và đủ điều kiện duyệt. Bài gặp sự cố có khung cảnh báo | Bài đã đủ điều kiện mở được biểu mẫu Xác nhận đánh giá. Bài nhóm bị lỗi dịch vụ hiện cảnh báo; không hiển thị biểu mẫu duyệt sai điều kiện. |

## Kiểm tra và bằng chứng

- Typecheck Frontend: đạt.
- Kiểm thử Frontend liên quan: **43/43 đạt**.
- Toàn bộ Frontend: **220 tệp, 1.190 kiểm thử đạt**. Kiểm thử hợp đồng runtime/workflow: **25/25 đạt**.
- Typecheck và lint Backend phần nhiệm vụ: đạt.
- Kiểm thử dịch vụ nhiệm vụ và phụ thuộc Backend: **64/64 đạt**, gồm quyền sở hữu, phân công, phụ thuộc và lịch sử.
- Trình duyệt desktop và 390 px: không có lỗi JavaScript; bốn trang Công việc, đường dẫn Bảng công việc cũ, Mentor và Hồ sơ không tràn ngang.
- Mentor thật: tạo hội thoại, gửi bằng Enter, lưu câu hỏi đúng một lần và lưu trữ hội thoại đều chạy được. Dịch vụ trả **HTTP 503 / AI_PROVIDER_UNAVAILABLE**, nên chưa có phản hồi. Giao diện kiểm tra lại máy chủ, thông báo câu hỏi đã lưu và không khôi phục nó vào ô nhập để tránh gửi trùng.

Bằng chứng được giữ trong thư mục runtime của dự án:

- [Kết quả trình duyệt](../../.runtime/kanban-experience-evidence/results.json).
- [Đối chiếu đủ tám mục điều hướng](../../.runtime/kanban-experience-evidence/navigation-results.json).
- [Video Sinh viên](../../.runtime/kanban-experience-evidence/sinh-vien-kanban-mentor.webm).
- [Video Giảng viên](../../.runtime/kanban-experience-evidence/giang-vien-tong-quan-cham-bai.webm).
- [Ảnh bảng công việc với bảy nhiệm vụ gốc](../../.runtime/kanban-experience-evidence/kanban-7-nhiem-vu-goc.jpg).
- [Ảnh tổng quan giảng viên](../../.runtime/kanban-experience-evidence/tong-quan-giang-vien.jpg).
- [Ảnh gửi Mentor bằng dịch vụ thật](../../.runtime/kanban-experience-evidence/mentor-hoi-thoai-that.jpg).

Video kiểm thử có thể hiển thị hai nhiệm vụ tạm khi đang thử kéo thả. Sau lượt chạy, các nhiệm vụ đó được xóa qua API; bảy nhiệm vụ gốc và điểm cũ được giữ nguyên. Các tệp bằng chứng không được đưa vào Git để tránh làm nặng repository.

## Giới hạn còn tồn tại

Dự án nhóm FE + BE chưa hoàn tất nghiệm thu bàn giao. Bài API qua **4/4 kiểm tra máy chấm**, nhưng bước chấm bằng dịch vụ thật trả `AI_PROVIDER_UNAVAILABLE`; bài giao diện cũng đang bị chặn ở dịch vụ chấm. Hai bài đã dùng đủ số lượt thử lại hiện có. Các việc sau vẫn phụ thuộc vào hai bài đầu được duyệt, vì vậy không thể báo toàn bộ dự án đã hoàn thành. Lượt sửa này không tạo điểm thay thế hoặc bỏ điều kiện duyệt.

## Các trang để thử

- Sinh viên: `/intern/work`, `/intern/project`, `/intern/mentor`, `/intern/profile`.
- Kết quả Sinh viên: `/intern/performance`, `/intern/evaluations`, `/intern/kpi`, `/intern/certificates`.
- Giảng viên: `/#/instructor/overview`, `/#/instructor/grading`.
