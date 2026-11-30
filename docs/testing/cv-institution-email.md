# Email trường ở cổng ứng tuyển CV

Form nộp CV mới ở primary và classic dùng input **Mã sinh viên** (text/numeric keyboard), suffix cố định `@lachong.edu.vn`, không dùng type number để tránh mất số 0. Chỉ nhận 1–64 chữ số ASCII; chưa ép độ dài mã trường khi không có quy định xác minh. Nhập full email hoặc ký tự khác bị từ chối, không tự lọc thành mã khác.

Adapter gửi full email như trước, không đổi API shape. Backend cũng kiểm domain/format để chặn bypass UI. Form và bước kiểm thư hướng dẫn mở Outlook bằng email trường, có link cố định `https://outlook.office.com/mail/`; không đưa token hoặc mã sinh viên vào URL ngoài.

Giữ email tự do trong yêu cầu gửi lại thư truy cập hồ sơ cũ; không khóa người đã nộp bằng miền khác. Login, admin/giảng viên, SMTP Gmail, outbox và dữ liệu cũ không thay đổi. Queue receipt chưa chứng minh thư đã tới mailbox.

Kiểm thử: helper/field, primary submit/invalid bypass/verify notice, classic multipart/busy/error, API policy và legacy recovery. Browser kiểm desktop/mobile, light/dark, không gửi mail thật.
