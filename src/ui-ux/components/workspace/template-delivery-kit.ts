import type { LearningPackage } from "@/lib/api/template-materials";

const cases = {
  "LEARN-NOTES-V1": {
    data: { schemaVersion: 1, notes: [{ id: "demo-note-1", title: "Ôn kiểm thử", content: "Chạy lại khi tải trang.", tags: ["học"], createdAt: "2026-07-01T09:00:00Z", updatedAt: "2026-07-01T09:00:00Z" }] },
    contract: ["Lưu và đọc JSON `{ schemaVersion: 1, notes: [...] }` theo adapter localStorage.", "Tạo ghi chú dương tính với title, content và tags. Tải lại vẫn thấy cùng id và nội dung.", "Kiểm tra tiêu đề trắng, dữ liệu JSON hỏng và lỗi hết dung lượng. Hiện thông báo và giữ bản đang lưu để người dùng xử lý."],
  },
  "LEARN-BLOG-V1": {
    data: { posts: [{ id: "post-1", title: "Nhật ký nhóm", slug: "nhat-ky-nhom", body: "Bài mẫu", status: "published", publishedAt: "2026-07-01T09:00:00Z", version: 1 }, { id: "post-2", title: "Bản nháp", slug: "ban-nhap", body: "Nội dung thử", status: "draft", publishedAt: null, version: 1 }], tags: [{ id: "tag-1", name: "Dự án", slug: "du-an" }], postTags: [{ postId: "post-1", tagId: "tag-1" }] },
    contract: ["GET /posts/nhat-ky-nhom trả 200 với `id`, `title`, `slug`, `body`, `publishedAt`.", "GET /posts/ban-nhap trả 404. Gửi POST /editor/posts khi chưa đăng nhập trả 401.", "Kiểm thử slug trùng, nội dung trống và trang đọc chỉ truy cập bài đã xuất bản."],
  },
  "LEARN-BOOKING-V1": {
    data: { rooms: [{ id: "room-1", name: "Phòng demo", capacity: 8, active: true }], bookings: [{ id: "booking-1", roomId: "room-1", startsAt: "2026-07-15T02:00:00Z", endsAt: "2026-07-15T03:00:00Z", guestName: "Khách demo", status: "active", requestId: "sample-booking-1", version: 1 }] },
    contract: ["POST /bookings nhận ví dụ `{ roomId: 'room-1', startsAt: '2026-07-15T03:00:00Z', endsAt: '2026-07-15T04:00:00Z', guestName: 'Khách mới', requestId: 'sample-booking-2' }`. Đặt sát giờ hợp lệ, trả mã booking và khoảng giờ đã lưu.", "Đặt trong khoảng 02:30–03:30 UTC trả 409 vì trùng. Đảo giờ bắt đầu và kết thúc trả 400.", "Gửi lại cùng yêu cầu phải trả booking cũ. Thử hai yêu cầu song song tranh cùng một khung giờ."],
  },
  "LEARN-STUDENTS-V1": {
    data: { students: [{ id: "student-1", studentCode: "DEMO-01", displayName: "Sinh viên mẫu", email: "student@example.invalid", status: "active", version: 1 }], classes: [{ id: "class-1", code: "CLASS-01", name: "Lớp demo" }], enrollments: [{ studentId: "student-1", classId: "class-1", enrolledAt: "2026-07-01T09:00:00Z" }] },
    contract: ["POST /students nhận `studentCode`, `displayName` và `email`; trả 201 cùng `id` và `version` khi mã chưa dùng.", "POST /classes/class-1/enrollments với `{ studentId: 'student-1' }` trả 409 vì đã ghi danh.", "Đối chiếu danh sách theo lớp, tìm mã và phân trang sau khi lọc. Thử sửa bằng version cũ để xác nhận phản hồi 409."],
  },
  "LEARN-SHOP-V1": {
    data: { products: [{ id: "product-1", name: "Sổ demo", priceMinor: 24000, currency: "VND", stock: 2, version: 1 }, { id: "product-2", name: "Bút mẫu", priceMinor: 8000, currency: "VND", stock: 0, version: 1 }], orders: [], orderItems: [] },
    contract: ["POST /orders nhận `{ requestId: 'order-demo-1', items: [{ productId: 'product-1', quantity: 1 }], customerName: 'Khách mẫu', address: 'Địa chỉ giả lập' }`; trả mã đơn và tổng 24000 VND do server tính.", "Đặt product-2 trả 409 vì hết hàng. Gửi số lượng 0 trả 400. Gửi lại cùng requestId giữ nguyên mã đơn.", "Chạy hai yêu cầu tranh mua sản phẩm cuối cùng và xác minh kho không âm."],
  },
} as const;

export function templateDeliveryKit(code: string, title: string): LearningPackage | null {
  if (!Object.hasOwn(cases, code)) return null;
  const example = cases[code as keyof typeof cases];
  const frontendOnly = code === "LEARN-NOTES-V1";
  const layout = frontendOnly
    ? "`apps/web` chứa React và lớp lưu dữ liệu, `data` chứa dữ liệu thử, `docs` chứa hợp đồng lưu trữ, `integration` chứa kịch bản kiểm thử."
    : "`apps/web` chứa React, `apps/api` chứa NestJS và migration SQL Server, `docs` chứa hợp đồng, `data` chứa dữ liệu thử và `integration` chứa bộ kiểm thử giao diện với API thật.";
  return {
    schemaVersion: 1,
    prerequisites: frontendOnly ? ["Git", "Node.js và npm"] : ["Git", "Node.js và npm", "SQL Server dùng cho phát triển"],
    setup: `${layout} Mở README và thống nhất ví dụ trong docs/CONTRACT.md trước khi chia việc.`,
    run: "Dùng dữ liệu trong data/sample.json để thực hiện kịch bản luồng chính và trường hợp lỗi trong integration/ACCEPTANCE.md.",
    starterFiles: [
      { path: "README.md", content: `# ${title}\n\n${layout}\n\n1. Đọc docs/CONTRACT.md và đối chiếu đề bài trong V-INTERN.\n2. Tạo ứng dụng trong thư mục đã phân công. Ghi lệnh cài, chạy và kiểm thử thực tế vào README ngay khi có mã.\n3. Nạp data/sample.json. Dùng một nhánh và một PR cho mỗi nhiệm vụ.\n4. Sau khi ghép mã, làm lại các bước tại integration/ACCEPTANCE.md từ checkout sạch.\n` },
      { path: "docs/CONTRACT.md", content: `# Hợp đồng mẫu\n\n${example.contract.map(item => `- ${item}`).join("\n")}\n` },
      { path: "integration/ACCEPTANCE.md", content: `# Kiểm tra bàn giao\n\n- [ ] Cài, build, test và chạy sản phẩm từ checkout sạch.\n- [ ] Dùng dữ liệu giả trong data/sample.json.\n${frontendOnly ? "- [ ] Chạy trên trình duyệt, tải lại và kiểm tra dữ liệu vẫn còn." : "- [ ] Chạy migration trên SQL Server mới. Thử tạo dữ liệu từ giao diện, đọc qua API và tải lại trang."}\n- [ ] Thử từng phản hồi lỗi trong docs/CONTRACT.md và kiểm tra thông báo cho người dùng.\n- [ ] Ghi PR, commit bàn giao và kết quả kiểm thử vào báo cáo.\n` },
    ],
    sampleData: [{ path: "data/sample.json", content: `${JSON.stringify(example.data, null, 2)}\n` }],
  };
}
