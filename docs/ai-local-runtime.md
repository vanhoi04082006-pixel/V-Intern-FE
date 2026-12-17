# AI development và vận hành

Frontend dùng provider và trạng thái do Backend trả về. Không gọi Ollama trực tiếp, không giữ credential/provider endpoint bí mật trong biến `NEXT_PUBLIC_*` và không tự bật mock để lấp lỗi.

Mở Quản trị → Vận hành & Cấu hình → Cấu hình để xem:

- Provider thực tế và nhãn **AI MÔ PHỎNG** khi Backend chạy chế độ synthetic.
- CPU/RAM và chỉ số HTTP phía API; model/VRAM do Ollama báo cáo. Online users và GPU toàn máy chưa có nguồn đo được hiển thị rõ.
- Admission SQL, pause/resume, cancellation và reservation chưa biết kết quả. Mỗi thao tác được Backend kiểm tra admin/permission, version và audit log.
- Model/endpoint map cho lần restart kế tiếp; active version khác stored version. Kiểm tra model chỉ đọc metadata; nút test inference có giới hạn và dùng input synthetic.
- Các job CV/Agent/review/email từ nguồn bền vững hiện có, có giới hạn phân trang và không lộ nội dung private.

Banner mô phỏng lấy từ `/health.checks.aiSimulation`. Backend cũng đánh dấu response HTTP mock bằng `X-VIntern-AI-Simulation: true`. Banner không phải cờ hardcode trong FE và không có nghĩa output giả đã được xác minh là AI thật.

Candidate có `processingState=WAITING_FOR_AI` thấy CV đã lưu và đang chờ AI. Realtime interview vẫn báo unavailable/retry khi provider lỗi; FE không tự tạo kết quả chấm hay câu hỏi thật.

`NEXT_PUBLIC_API_BASE_URL` được đóng vào build. Bản build qualification dùng API synthetic riêng, không đổi `.next` đang chạy của môi trường chính. Thiết lập `VINTERN_QUALIFICATION=1` dùng `.next-qualification`; file build/cache vẫn nằm trong project. Chỉ bật profile mock ở DB synthetic Backend đã kiểm tra, không dùng tài khoản/dữ liệu thật để thử chế độ này.

BE có runbook/CLI riêng trong `docs/production-readiness` và `deploy/windows`. Thiếu Ollama trên máy development không chặn build/test FE và không phải lý do để FE báo kết nối giả.

Lượt inference có bộ lọc model/Agent/workload/status và ID liên quan, 30 receipts/trang với bounded offset window. Chỉ job còn QUEUED được đổi priority0..10; server kiểm tra lại deadline/version và audit. Cancellation/hold release không phải nộp lại hay chấm lại một bài. Nguồn nghiệp vụ giữ semantics và permissions riêng.
