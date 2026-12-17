/** Raw Nest transport. The configured base already includes /api/v1. */
export class ApiError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
/* Chỉ khai báo const từ module gate (không kéo dữ liệu mock); import động
   transport nằm trong nhánh PREVIEW_ENABLED để production build dead-code
   loại mọi module mock khỏi bundle. Xem src/lib/preview/enabled.ts. */
import { PREVIEW_ENABLED } from "@/lib/preview/enabled";
export function getApiBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_API_BASE_URL ?? "")
    .trim()
    .replace(/\/+$/, "");
}
export function isApiConfigured(): boolean {
  /* Preview cung cấp transport mock nên coi như "đã cấu hình" khi gate mở. */
  if (PREVIEW_ENABLED) return true;
  return getApiBaseUrl().length > 0;
}
export interface ApiFetchOptions {
  method?: string;
  body?: unknown;
  formData?: FormData;
  token?: string | null;
  signal?: AbortSignal;
  responseType?: "json" | "blob" | "xlsx" | "cv" | "speech";
}
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
export async function apiFetch(
  path: string,
  {
    method = "GET",
    body,
    formData,
    token,
    signal,
    responseType = "json",
  }: ApiFetchOptions = {},
): Promise<unknown> {
  /* Preview transport: chỉ bật khi gate build-time mở (dev/preview deploy).
     Điều kiện VIẾT INLINE (không import const từ module khác) để bundler gập
     được literal env lúc production build: NEXT_PUBLIC_PREVIEW không được đặt
     + NODE_ENV=production → ("undefined" === "1") && (...) → false → nhánh
     chết bị minifier xoá kèm dynamic import — module mock rời khỏi bundle
     (chứng minh: scripts/verify-preview-isolation.mjs). */
  if (
    process.env.NEXT_PUBLIC_PREVIEW === "1" &&
    process.env.NODE_ENV !== "production"
  ) {
    const { previewFetch } = await import("@/lib/preview/transport");
    return previewFetch(path, { method, body, formData, token, signal, responseType });
  }
  const base = getApiBaseUrl();
  if (!base)
    throw new ApiError(
      0,
      "API_CONFIG_MISSING",
      "Chưa cấu hình NEXT_PUBLIC_API_BASE_URL.",
    );
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      method,
      credentials: "include",
      cache: "no-store",
      signal,
      headers: {
        ...(formData || body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(formData ? { body: formData } : body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch (error) {
    if (isRecord(error) && error.name === "AbortError") throw error;
    throw new ApiError(0, "NETWORK_ERROR", "Không thể kết nối đến hệ thống.");
  }
  if (response.status === 204 && response.ok) return null;
  if (response.ok && responseType === 'speech') return readSpeechAudio(response, signal);
  if (response.ok && (responseType === "blob" || responseType === "xlsx" || responseType === 'cv')) {
    const expected = responseType === "xlsx" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : responseType === 'cv' ? 'application/octet-stream' : "application/pdf";
    if (response.headers.get("content-type")?.split(';')[0].trim().toLowerCase() !== expected)
      throw new ApiError(0, "INVALID_RESPONSE", "Unexpected download response type.");
    return response.blob();
  }
  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    /* Invalid successful JSON is rejected by the response parser. */
  }
  if (!response.ok) {
    const err = isRecord(data) ? data : {};
    const message =
      typeof err.message === "string"
        ? err.message
        : Array.isArray(err.message)
          ? err.message.filter((x) => typeof x === "string").join("; ")
          : response.statusText;
    throw new ApiError(
      response.status,
      typeof err.code === "string" ? err.code : "HTTP_ERROR",
      message,
      err.details ?? err.errors,
    );
  }
  return data;
}
export interface SpeechAudioResponse {
  audio: Blob;
  jobId: string;
  promptHash: string;
  generation: number;
  roomVersion: number;
}
/** The Backend validates PCM; this transport checks the returned container and actual decoded byte budget. */
async function readSpeechAudio(response: Response, signal?: AbortSignal): Promise<SpeechAudioResponse> {
  const invalid = (): never => { throw new ApiError(0, 'INVALID_RESPONSE', 'Phản hồi âm thanh chưa hợp lệ.'); };
  const cancelled = () => { if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError'); };
  const maxBytes = 18 * 1024 * 1024, parts: ArrayBuffer[] = [], prefix = new Uint8Array(12);
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined, completed = false, bytes = 0, prefixBytes = 0;
  const abort = () => { void reader?.cancel().catch(() => undefined); };
  try {
    cancelled();
    const jobId = response.headers.get('x-speech-job-id'), promptHash = response.headers.get('x-speech-prompt-hash');
    const generation = response.headers.get('x-speech-generation'), roomVersion = response.headers.get('x-speech-room-version');
    if (response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'audio/wav' ||
      !jobId || !/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(jobId) || !promptHash || !/^[a-f\d]{64}$/.test(promptHash) ||
      generation === null || !/^(?:0|[1-9]\d{0,9})$/.test(generation) || Number(generation) > 2147483647 ||
      !roomVersion || !/^[1-9]\d{0,9}$/.test(roomVersion) || Number(roomVersion) > 2147483647) invalid();
    const rawLength = response.headers.get('content-length'), encoding = response.headers.get('content-encoding');
    if (rawLength !== null && (!/^\d+$/.test(rawLength) || !Number.isSafeInteger(Number(rawLength)) || Number(rawLength) > maxBytes)) invalid();
    reader = response.body?.getReader(); if (!reader) invalid();
    signal?.addEventListener('abort', abort, { once: true }); if (signal?.aborted) abort();
    for (;;) {
      cancelled(); const chunk = await reader!.read(); cancelled(); if (chunk.done) break;
      bytes += chunk.value.byteLength; if (bytes > maxBytes) invalid();
      if (prefixBytes < 12) { const take = Math.min(12 - prefixBytes, chunk.value.byteLength); prefix.set(chunk.value.subarray(0, take), prefixBytes); prefixBytes += take; }
      const owned = new Uint8Array(chunk.value.byteLength); owned.set(chunk.value); parts.push(owned.buffer);
    }
    if (bytes < 44 || rawLength !== null && (!encoding || encoding === 'identity') && Number(rawLength) !== bytes ||
      String.fromCharCode(...prefix.subarray(0, 4)) !== 'RIFF' || String.fromCharCode(...prefix.subarray(8, 12)) !== 'WAVE' ||
      new DataView(prefix.buffer).getUint32(4, true) !== bytes - 8) invalid();
    const audio = new Blob(parts, { type: 'audio/wav' }); completed = true;
    return { audio, jobId: jobId!.toLowerCase(), promptHash: promptHash!, generation: Number(generation), roomVersion: Number(roomVersion) };
  } finally {
    signal?.removeEventListener('abort', abort);
    if (!completed) { if (reader) void reader.cancel().catch(() => undefined); else void response.body?.cancel().catch(() => undefined); }
    reader?.releaseLock(); parts.length = 0;
  }
}
export function errorMessage(error: unknown): string {
  if (!(error instanceof ApiError))
    return "Không thể xử lý dữ liệu. Vui lòng thử lại.";
  if (error.code === "API_CONFIG_MISSING") return error.message;
  if (error.code === "INVALID_RESPONSE")
    return "Dữ liệu hệ thống trả về chưa hợp lệ. Vui lòng tải lại hoặc liên hệ hỗ trợ.";
  if (error.code === "EVALUATION_WEIGHT_INVALID")
    return error.statusCode === 400
      ? "Ngày kết thúc kỳ đánh giá phải sau ngày bắt đầu. Hãy kiểm tra lại hai mốc thời gian."
      : "Tổng trọng số tiêu chí phải bằng 100%. Hãy chỉnh và lưu trọng số trước khi mở kỳ hoặc chốt đánh giá.";
  if (error.code === "EVALUATION_CRITERIA_INCOMPLETE")
    return isRecord(error.details) && Array.isArray(error.details.missingCriteria)
      ? "Chấm và lưu đủ điểm cho tất cả tiêu chí bắt buộc trước khi nộp hoặc chốt đánh giá."
      : "Kỳ chưa có tiêu chí đánh giá. Hãy bổ sung tiêu chí và trọng số trước khi mở kỳ.";
  const workflowErrors: Record<string, string> = {
    KPI_CALCULATION_REQUIRED: 'Tính KPI thành công cho kỳ hiện tại trước khi chốt. Nếu vừa đổi khoảng ngày hoặc lượt tính bị lỗi, hãy tính lại rồi kiểm tra kết quả.',
    KPI_PERIOD_INVALID_DATES: 'Ngày kết thúc kỳ KPI phải sau ngày bắt đầu. Khoảng tính theo UTC và không bao gồm ngày kết thúc.',
    VIRTUAL_SALARY_CONFIG_MISSING: 'Chưa có mức lương cơ sở ảo hợp lệ. Mở Cài đặt hệ thống, cấu hình mức này rồi thử sinh lương lại.',
    VIRTUAL_SALARY_ALREADY_REVERSED: 'Dòng giao dịch này đã được hoàn đảo. Hãy tải lại sổ để đối chiếu dòng bù trừ đã ghi.',
    AI_REVIEW_REQUIRED: 'Chưa có đề xuất AI đạt với bằng chứng đúng commit và kiểm thử đạt. Hãy sửa lỗi hoặc bổ sung bằng chứng, rồi yêu cầu AI chấm lại trước khi giảng viên duyệt.',
    AI_REVIEWER_UNAVAILABLE: 'Chưa có giảng viên phụ trách đủ quyền để chạy Agent chấm bài. Nhờ người phụ trách kiểm tra phân công và quyền quản lý phiên, rồi thử chấm lại.',
    GITHUB_ACCESS_CHANGED: 'Trạng thái đối chiếu đã thay đổi. Đóng và tải lại trước khi gửi yêu cầu mới.',
    PARTICIPATION_PENALTY_CONFIRM_REQUIRED: 'Xem điểm rubric gốc, điểm trừ do nộp trễ và điểm cuối. Xác nhận mức trừ trước khi lưu kết quả.',
    PARTICIPATION_VERSION_CONFLICT: 'Chính sách hoặc bằng chứng đã thay đổi. Tải lại trước khi xử lý.',
    REPLACEMENT_THRESHOLD_NOT_MET: 'Số vi phạm còn hiệu lực chưa đạt ngưỡng thay người. Kiểm tra các lần miễn trừ hoặc hoàn tác rồi đối chiếu lại.',
    REPLACEMENT_CONTEXT_CHANGED: 'Bằng chứng hoặc ảnh hưởng đã thay đổi. Yêu cầu Agent đối chiếu lại và tạo bản xem trước mới.',
    REPLACEMENT_CANDIDATE_UNAVAILABLE: 'Ứng viên không còn khả dụng hoặc không còn đáp ứng vai trò. Yêu cầu Agent đề xuất lại.',
    REPLACEMENT_ADVICE_EXPIRED: 'Tư vấn đã hết hiệu lực. Yêu cầu Agent đối chiếu lại trước khi tạo bản xem trước.',
    REPLACEMENT_PREVIEW_EXPIRED: 'Bản xem trước đã hết hạn. Kiểm tra ảnh hưởng trong bản xem trước mới rồi xác nhận lại.',
    REPLACEMENT_PENDING_REVIEW: 'Có bài đang chờ duyệt. Xử lý bài đó trước khi thay thành viên.',
    REPLACEMENT_TASK_LIMIT: 'Phạm vi vượt 500 nhiệm vụ. Cần kiểm tra lại phân công trước khi bàn giao.',
    GITHUB_RECONNECT_REQUIRED: 'Cần Admin kết nối lại tài khoản GitHub tạo repository chung tại Cài đặt. Sau đó kiểm tra lại quyền truy cập.',
    GITHUB_INVITATION_COOLDOWN: 'Vừa kiểm tra thành viên này. Vui lòng đợi một phút trước khi thử lại.',
    SESSION_REPOSITORY_REQUIRED: 'Phiên chưa có repository. Nhờ giảng viên đồng bộ repository của phiên trước khi nộp bài.',
    GITHUB_IDENTITY_REQUIRED: 'Hãy liên kết tài khoản GitHub của bạn trước khi nộp bài.',
    SUBMISSION_REPOSITORY_MISMATCH: 'Bài nộp phải thuộc repository của phiên này. Hãy mở repository của phiên và gửi lại đúng link PR, commit hoặc branch/ref.',
    GITHUB_RATE_OR_PERMISSION: 'GitHub đang giới hạn yêu cầu hoặc tài khoản thiếu quyền. Nhờ Admin kiểm tra kết nối và quyền repository.',
    GITHUB_IDENTITY_CHANGED: 'Danh tính GitHub đã thay đổi. Nhờ Admin đối chiếu quyền cũ trước khi mời tiếp.',
    CV_FILE_INVALID: 'CV cần là PDF hoặc DOCX đúng định dạng, tối đa 5 MB.',
    CV_EXTRACTION_FAILED: 'Không đọc được CV trong giới hạn an toàn. Hãy xuất lại PDF có văn bản hoặc DOCX.',
    VERIFICATION_INVALID: 'Liên kết đã hết hạn hoặc đã dùng. Tải lại trang và chọn nhận lại liên kết theo dõi.',
    APPLICATIONS_CLOSED: 'Đợt tuyển chưa mở hoặc vừa đóng. Hãy chọn đợt đang nhận hồ sơ.',
    RECRUITMENT_ROUND_SLOT_REQUIRED: 'Chưa thể mở nhận CV. Thêm ít nhất một khung giờ phỏng vấn trong tương lai đang mở, rồi thử lại.',
    MAIL_NOT_CONFIGURED: 'Email chưa được cấu hình ở máy chủ. Liên hệ người phụ trách trước khi nộp CV.',
    CAREER_NOT_READY: 'Nghề cần đang tuyển, có 6 câu chuyên môn, 2 giới thiệu và 2 tiếng Anh trước khi mở lịch.',
    SLOT_INVALID: 'Chọn khung giờ trong tương lai, có múi giờ, còn đủ thời gian chuẩn bị và sức chứa hợp lệ.',
    PASSWORD_CHANGE_REQUIRED: 'Bạn cần đổi mật khẩu tạm trước khi dùng hệ thống.',
    TEMPORARY_PASSWORD_EXPIRED: 'Mật khẩu tạm đã hết hạn. Liên hệ người phụ trách để được hỗ trợ.',
    MAIL_RESEND_UNAVAILABLE: 'Email đang xử lý, còn trong thời gian chờ, đã hết hạn hoặc chứa dữ liệu được bảo vệ. Không tự thay mật khẩu khi gửi lại.',
    INTERVIEW_ROLE_MISMATCH: "Vai trò phân công phải khớp vai trò đã đạt phỏng vấn.",
    INTERN_NOT_RECRUITED: "Sinh viên phải đang hoạt động và đạt tuyển dụng cho vai trò được phân công.",
    ASSIGNMENT_CONFLICT: "Sinh viên đang có phân công hoạt động. Hãy chọn sinh viên còn trống.",
    ROLE_SLOT_FULL: "Vai trò này đã đủ thành viên. Vui lòng tải lại đội hình.",
    SESSION_TEAM_INCOMPLETE: "Chưa đủ thành viên cho các vai trò bắt buộc.",
    SESSION_SNAPSHOT_INVALID: "Bản chụp dự án không hợp lệ. Cần sửa dữ liệu phiên trước khi Start.",
    PLAN_ALREADY_PUBLISHED: "Phiên này đã có kế hoạch được publish. Vui lòng tải lại.",
    GENERATION_DESCRIPTION_REQUIRED: "Bổ sung mô tả cho từng Task trong bản nháp trước khi publish.",
    GENERATION_ACCEPTANCE_CRITERIA_REQUIRED: "Bổ sung tiêu chí chấp nhận cho từng Task trước khi publish.",
    GENERATION_ASSIGNEE_REQUIRED: "Chọn người nhận cho từng nhiệm vụ trước khi phát hành kế hoạch.",
    GENERATION_ASSIGNEE_INVALID: "Người nhận nhiệm vụ phải là thành viên đang được phân công trong phiên này.",
    GENERATION_DUE_OUT_OF_RANGE: "Hạn nhiệm vụ phải nằm trong thời gian của Sprint chứa nhiệm vụ đó.",
    TASK_NOT_OWNED: "Bạn chỉ có thể cập nhật nhiệm vụ được giao cho mình.",
    TASK_ACCESS_DENIED: "Bạn không có quyền cập nhật nhiệm vụ này.",
    SUBMISSION_PENDING_REVIEW: "Bài nộp đang chờ giảng viên duyệt. Vui lòng chờ kết quả.",
    SPRINT_HAS_OPEN_TASKS: "Sprint còn nhiệm vụ chưa hoàn thành. Hãy xử lý hết trước khi kết thúc Sprint.",
    SPRINT_NOT_EDITABLE: "Sprint đã hoàn thành hoặc hủy. Hãy chọn Sprint khác để tạo hoặc chuyển nhiệm vụ mới.",
    CATALOG_TYPE_TAKEN: "Mã loại danh mục đã tồn tại. Hãy nhập mã khác.",
    CATALOG_ITEM_TAKEN: "Mã giá trị đã tồn tại trong loại danh mục này. Hãy nhập mã khác.",
    SPRINT_ACTIVE_EXISTS: "Đang có một Sprint khác hoạt động. Hoàn thành hoặc hủy Sprint đó trước.",
    AI_RECOMMENDATION_NOT_AVAILABLE: "Chưa có khuyến nghị nào. Bấm “Cập nhật khuyến nghị” để tạo từ chỉ số hiện tại.",
    AI_PROVIDER_RATE_LIMITED: "Dịch vụ AI đang quá tải. Vui lòng thử lại sau ít phút.",
    AI_PROVIDER_TIMEOUT: "Dịch vụ AI phản hồi quá lâu. Vui lòng thử lại.",
    AI_PROVIDER_UNAVAILABLE: "Dịch vụ AI chưa khả dụng. Vui lòng thử lại sau.",
  };
  if (error.code === "TASK_DEPENDENCIES_PENDING") {
    const blocked =
      isRecord(error.details) && Array.isArray(error.details.blockedBy)
        ? error.details.blockedBy.filter((x): x is string => typeof x === "string")
        : [];
    return blocked.length
      ? `Chưa thể bắt đầu: nhiệm vụ ${blocked.join(", ")} cần được giảng viên xác nhận hoàn thành trước.`
      : "Các nhiệm vụ phụ thuộc cần được giảng viên xác nhận hoàn thành trước.";
  }
  if (workflowErrors[error.code]) return workflowErrors[error.code];
  switch (error.statusCode) {
    case 0:
      return "Không thể kết nối đến hệ thống. Vui lòng kiểm tra kết nối và thử lại.";
    case 400:
    case 422:
      return "Dữ liệu chưa hợp lệ. Vui lòng kiểm tra các trường đã nhập.";
    case 401:
      return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
    case 403:
      return "Bạn không có quyền thực hiện thao tác này.";
    case 404:
      return "Không tìm thấy dữ liệu hoặc dữ liệu không còn khả dụng.";
    case 409:
      return "Trạng thái đã thay đổi hoặc thao tác chưa được phép. Vui lòng tải lại để xem trạng thái mới nhất.";
    case 429:
      return "Bạn thao tác quá nhanh. Vui lòng chờ rồi thử lại.";
    case 503:
      return "Dịch vụ tạm thời chưa khả dụng. Vui lòng thử lại sau.";
    default:
      return "Hệ thống đang gặp lỗi. Vui lòng thử lại sau.";
  }
}
