import type { Role } from "@/ui-ux/lib/types";

type GuideStep = {
  title: string;
  instructions: readonly string[];
  route?: string;
  anchor?: string;
  menuPath?: string;
  actionLabel?: string;
  chapter?: string;
};

export const workspaceGuideSteps: Record<Role, readonly GuideStep[]> = {
  intern: [
    {
      route: "overview",
      title: "Bắt đầu từ Tổng quan",
      instructions: [
        "Xem trạng thái thực tập và việc cần làm tiếp theo.",
        "Nếu đang chờ phân công, theo dõi Thông báo để biết khi nào có dự án và công việc mới.",
      ],
    },
    {
      route: "recruitment",
      title: "Vào phòng phỏng vấn",
      instructions: [
        "Kiểm tra lịch và hạn vào phòng. Khi đến giờ, mở phiên và cho phép camera khi trình duyệt hỏi.",
        "Trong Meeting, bật mic khi muốn trả lời. Dừng mic, sửa lại phần chữ nếu nghe sai rồi gửi câu trả lời.",
        "Khi đã xong, chọn Nộp bài và xác nhận. Quay về trang phỏng vấn để xem kết quả.",
      ],
    },
    {
      route: "project",
      title: "Hoàn thành nội quy và nhận dự án",
      instructions: [
        "Nếu trang dự án yêu cầu hoàn thành nội quy, chọn Làm bài trắc nghiệm và nộp bài.",
        "Khi đã được phân công, mở Dự án và công việc để xem mục tiêu, đề bài và tài liệu bàn giao.",
      ],
    },
    {
      route: "sprint",
      title: "Xem việc cần làm trong đợt",
      instructions: [
        "Trong Dự án và công việc, mở Bảng công việc rồi chọn đợt để xem nhiệm vụ và hạn nộp.",
        "Mở một công việc để đọc yêu cầu và tiêu chí hoàn thành trước khi bắt đầu.",
      ],
    },
    {
      route: "mentor",
      title: "Hỏi khi gặp vướng mắc",
      instructions: [
        "Mở Trợ lý học tập, nêu việc đang làm, lỗi đang gặp và cách bạn đã thử.",
        "Đối chiếu hướng dẫn với yêu cầu của công việc và kiểm tra lại trên bài làm của bạn.",
      ],
    },
    {
      route: "work",
      title: "Nộp bài và theo dõi góp ý",
      instructions: [
        "Mở Kho mã GitHub trong Dự án và công việc để liên kết tài khoản. Vào Việc của tôi, mở nhiệm vụ rồi nhập đường dẫn Pull Request và tóm tắt phần đã làm.",
        "Nếu được yêu cầu sửa, đọc góp ý, cập nhật bài rồi nộp lại. Bài chấm sơ bộ đạt sẽ chờ giảng viên duyệt điểm chính thức.",
      ],
    },
    {
      route: "kpi",
      title: "Xem kết quả thực tập",
      instructions: [
        "Trong Kết quả thực tập, mở Đánh giá để đọc nhận xét hoặc mở KPI và lương ảo để xem điểm và sổ giao dịch.",
        "Mở Chứng nhận sau khi nhà trường cấp để xem hoặc tải chứng nhận của bạn.",
      ],
    },
  ],
  instructor: [
    {
      route: "overview",
      title: "Xem việc cần xử lý",
      instructions: [
        "Mở Tổng quan để xem các phiên đang phụ trách, tiến độ và bài nộp chờ duyệt.",
        "Chọn phiên hoặc bài nộp cần xử lý để mở chi tiết.",
      ],
    },
    {
      route: "recruitment",
      title: "Theo dõi hồ sơ và phỏng vấn",
      instructions: [
        "Chọn đợt tuyển để kiểm tra hồ sơ, lịch phỏng vấn và trạng thái ứng viên trong phạm vi phụ trách.",
        "Mở hồ sơ phỏng vấn để đọc bản hội thoại và xem video khi có bản ghi còn thời hạn.",
      ],
    },
    {
      route: "projects",
      title: "Chọn dự án cho sinh viên",
      instructions: [
        "Trong Dự án & Mẫu, xem mục tiêu, độ khó và quy mô nhóm trước khi chọn mẫu.",
        "Mở dự án đang chạy để kiểm tra phạm vi công việc và tình hình thực hiện.",
      ],
    },
    {
      route: "sessions",
      title: "Thiết lập phiên thực tập",
      instructions: [
        "Tạo hoặc mở một phiên, kiểm tra thời gian và chọn dự án phù hợp.",
        "Bấm Điều phối ở đúng phiên. Mở Thành viên và phân công để chọn sinh viên, rồi mở Sprint và công việc để kiểm tra kế hoạch.",
      ],
    },
    {
      route: "sprints",
      title: "Chia đợt và giao nhiệm vụ",
      instructions: [
        "Trong Sprint & Task, mở đợt công việc và kiểm tra nhiệm vụ được giao cho từng sinh viên.",
        "Ghi rõ sản phẩm cần nộp, tiêu chí hoàn thành và hạn nộp để sinh viên biết cách làm.",
      ],
    },
    {
      route: "grading",
      title: "Duyệt bài và xác nhận điểm",
      instructions: [
        "Trong Chấm bài, mở bài đang chờ duyệt. Đọc góp ý sơ bộ, kiểm tra mã nguồn và kết quả kiểm thử.",
        "Nếu bài còn điểm cần sửa, ghi rõ nội dung cần bổ sung. Khi đủ điều kiện, lưu kết quả giảng viên để xác nhận điểm chính thức.",
      ],
    },
    {
      route: "evaluations",
      title: "Đánh giá quá trình thực tập",
      instructions: [
        "Mở Chu kỳ đánh giá để chọn kỳ và xem các đánh giá thuộc phạm vi phụ trách.",
        "Dùng Hiệu suất SV để đối chiếu tiến độ và kết quả trước khi tổng hợp nhận xét.",
      ],
    },
    {
      route: "reports",
      title: "Tổng hợp và xuất báo cáo",
      instructions: [
        "Trong Báo cáo, chọn phiên cần tổng hợp và kiểm tra phạm vi sinh viên.",
        "Mở chi tiết để kiểm tra số liệu rồi tải PDF hoặc Excel khi cần gửi báo cáo.",
      ],
    },
  ],
  admin: [
    {
      route: "overview",
      anchor: "admin-overview-users",
      chapter: "Bắt đầu",
      title: "Bắt đầu từ Tổng quan",
      instructions: [
        "Bấm thẻ Người dùng để xem số lượng quản trị viên, giảng viên và sinh viên. Chọn một vai trò để lọc, rồi chọn Xem chi tiết để mở trang quản lý.",
        "Dùng các thẻ Hồ sơ CV, Phiên đang chạy và Chứng nhận đã cấp để mở danh sách tương ứng. Xem Tình trạng dịch vụ trước khi mở một đợt tuyển.",
      ],
    },
    {
      route: "system",
      chapter: "Bắt đầu",
      title: "Kiểm tra hệ thống trước khi mở đợt",
      instructions: [
        "Mở tab Trạng thái, chọn Tải lại trạng thái và kiểm tra ứng dụng cùng cơ sở dữ liệu.",
        "Ở tab Cấu hình AI, xem dịch vụ đang dùng và lần kiểm tra kết nối gần nhất. Ở tab Email, kiểm tra tình trạng thư xác thực và thư thông báo.",
        "Nếu một dịch vụ báo lỗi, ghi lại tên mục và thông báo đang hiển thị để chuyển cho người vận hành.",
      ],
    },
    {
      route: "github",
      chapter: "Bắt đầu",
      title: "Liên kết GitHub và chọn tài khoản tạo kho",
      instructions: [
        "Chọn Kết nối GitHub, đăng nhập tài khoản cơ quan chỉ định và cấp quyền trên GitHub.",
        "Chọn Dùng GitHub của tôi làm tài khoản chung. Kiểm tra lại tên GitHub xuất hiện ở dòng Đã chọn.",
        "Quay lại Vận hành & Cấu hình AI, mở Kho mã và máy chấm rồi chọn Kiểm tra kết nối. Nếu lỗi, xử lý với người vận hành trước khi giao bài qua GitHub.",
      ],
    },
    {
      route: "users",
      chapter: "Bắt đầu",
      title: "Tạo và kiểm tra tài khoản",
      instructions: [
        "Trong Người dùng, tìm theo tên hoặc email trước khi thêm. Khi cần tạo, chọn Thêm người dùng và chọn vai trò phù hợp.",
        "Mở hồ sơ trong danh sách để xem thông tin và trạng thái. Sau khi thay đổi tài khoản, có thể đối chiếu thao tác trong Nhật ký hệ thống.",
      ],
    },
    {
      route: "career-roles",
      anchor: "orientation",
      chapter: "Chuẩn bị tuyển dụng",
      menuPath: "Nội quy và Thư viện câu hỏi → Vai trò nghề nghiệp",
      title: "Chuẩn bị vị trí và câu hỏi phỏng vấn",
      instructions: [
        "Kiểm tra tên và mô tả vị trí trước khi đưa vào đợt tuyển. Ghi các kỹ năng cần thiết cho sinh viên mới tốt nghiệp.",
        "Chuyển sang Ngân hàng câu hỏi, lọc theo vai trò và độ khó rồi mở vài câu để kiểm tra nội dung trước khi mở đợt.",
      ],
    },
    {
      route: "recruitment",
      chapter: "Chuẩn bị tuyển dụng",
      title: "Mở đợt tuyển và xếp lịch",
      instructions: [
        "Chọn Tạo đợt, nhập tên, vị trí và thời gian nhận hồ sơ. Mở chi tiết đợt nháp vừa tạo.",
        "Thêm khung giờ phỏng vấn, kiểm tra ngày giờ và số chỗ. Khi thông tin đã đúng, chọn Mở đợt tuyển.",
        "Quay lại chi tiết đợt để xem hồ sơ, lịch hẹn và kết quả phỏng vấn. Dùng Hồ sơ phỏng vấn để mở bản hội thoại của ứng viên.",
      ],
    },
    {
      route: "cv-monitor",
      chapter: "Chuẩn bị tuyển dụng",
      title: "Theo dõi hồ sơ CV cần xử lý",
      instructions: [
        "Dùng bộ lọc Lỗi xử lý, Chờ thử lại hoặc Chờ AI. Mở Chi tiết ở hàng cần xem để đọc lý do và lần cập nhật gần nhất.",
        "Nếu nhiều hồ sơ cùng chờ, xem Trạng thái và Cấu hình AI trong khu vực Vận hành & Cấu hình AI để xác định dịch vụ nào cần kiểm tra.",
      ],
    },
    {
      route: "orientation",
      chapter: "Tổ chức thực tập",
      menuPath: "Nội quy và Thư viện câu hỏi → Nội quy và bài kiểm tra",
      title: "Chuẩn bị nội quy trước khi giao dự án",
      instructions: [
        "Kiểm tra nội quy, ngưỡng đạt và đáp án đúng. Dùng Thêm câu hỏi hoặc sửa câu hiện có, rồi chọn Lưu nội quy.",
        "Sinh viên đã mở bài sẽ làm theo phiên bản của họ. Nên chuẩn bị nội quy trước khi sinh viên mở dự án lần đầu.",
      ],
    },
    {
      route: "templates",
      anchor: "projects",
      chapter: "Tổ chức thực tập",
      menuPath: "Dự án và phiên thực tập → Mẫu dự án",
      title: "Chọn mẫu dự án và kiểm tra yêu cầu",
      instructions: [
        "Mở mẫu để xem mục tiêu, độ khó, vị trí và phần việc phải hoàn thành. Dùng mẫu phù hợp với kỹ năng đầu vào của sinh viên.",
        "Khi đã có dự án, mở Dự án đang chạy và kiểm tra người phụ trách, thành viên và số chỗ đã phân công.",
      ],
    },
    {
      route: "operations",
      anchor: "projects",
      chapter: "Tổ chức thực tập",
      menuPath: "Dự án và phiên thực tập → Phiên thực tập",
      title: "Điều phối phiên và theo dõi bài nộp",
      instructions: [
        "Chọn Phiên thực tập rồi bấm Điều phối. Kiểm tra thời gian, đội hình, phân công và các đợt công việc trước khi kích hoạt.",
        "Mở Sprint hoặc Nhiệm vụ và bài nộp để xem hạn, tiến độ và bài đang chờ xử lý.",
        "Khi bài code đủ điều kiện, giảng viên kiểm tra và xác nhận điểm chính thức.",
      ],
    },
    {
      route: "kpi",
      anchor: "performance",
      chapter: "Kết thúc thực tập",
      menuPath: "Đánh giá và báo cáo → KPI và lương ảo",
      actionLabel: "KPI và lương ảo",
      title: "Thiết lập kỳ KPI và lương ảo",
      instructions: [
        "Chọn Tạo kỳ KPI, nhập thời gian, mục tiêu, trọng số và tỷ lệ thưởng phạt cho kỳ mới.",
        "Kiểm tra điểm và quy tắc của kỳ trước khi chốt. Khi đối chiếu lịch sử, mở đúng kỳ đã chốt để xem kết quả đã lưu.",
      ],
    },
    {
      route: "certificates",
      anchor: "performance",
      chapter: "Kết thúc thực tập",
      menuPath: "Đánh giá và báo cáo → Chứng nhận",
      title: "Đối chiếu báo cáo và chứng nhận",
      instructions: [
        "Mở Đánh giá và báo cáo, vào Báo cáo và chọn đúng phạm vi. Kiểm tra số liệu trước khi tải hoặc gửi.",
        "Mở Chứng nhận, tìm sinh viên và kiểm tra tình trạng cấp. Đối chiếu kết quả cuối kỳ nếu hồ sơ đang chờ đủ điều kiện.",
      ],
    },
    {
      route: "audit",
      chapter: "Tra cứu",
      title: "Tra cứu khi có sai lệch",
      instructions: [
        "Mở Nhật ký hệ thống và lọc theo thời gian hoặc thao tác. Mở bản ghi để biết ai thực hiện, vào lúc nào và kết quả ra sao.",
        "Nếu cần hỗ trợ, gửi tên trang, thời điểm và thông báo bạn nhìn thấy để người vận hành đối chiếu.",
      ],
    },
  ],
};

export const workspaceGuideHelp: GuideStep = {
  anchor: "help",
  chapter: "Tra cứu",
  title: "Mở lại hướng dẫn khi cần",
  instructions: [
    "Chọn Xem lại hướng dẫn ở cuối bất kỳ trang nào trong không gian làm việc.",
    "Dùng Quay lại hoặc Tiếp theo để xem từng bước. Bạn có thể bỏ qua hướng dẫn và tiếp tục làm việc.",
  ],
};
