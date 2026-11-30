type StatusMeta = { label: string; tone: string };
const UNKNOWN: StatusMeta = { label: 'Chưa xác định', tone: 'neutral' };
const REPOSITORY: Record<string, StatusMeta> = {
  ready: { label: 'Đã tạo kho', tone: 'green' },
  provisioning: { label: 'Đang tạo kho', tone: 'blue' },
  failed: { label: 'Tạo kho thất bại', tone: 'red' },
  not_configured: { label: 'Chưa thiết lập', tone: 'amber' },
};
const WEBHOOK: Record<string, StatusMeta> = {
  ready: { label: 'Đã thiết lập', tone: 'green' },
  configuring: { label: 'Đang thiết lập', tone: 'blue' },
  failed: { label: 'Thiết lập lỗi', tone: 'red' },
  not_configured: { label: 'Chưa thiết lập', tone: 'neutral' },
};
export const repositoryStatus = (status: string): StatusMeta => REPOSITORY[status] ?? UNKNOWN;
export const webhookStatus = (status: string): StatusMeta => WEBHOOK[status] ?? UNKNOWN;
const ACCOUNT: Record<string, StatusMeta> = {
  active: { label: 'Hoạt động', tone: 'green' },
  locked: { label: 'Bị khóa', tone: 'red' },
  pending: { label: 'Chờ duyệt', tone: 'amber' },
  deleted: { label: 'Đã xóa', tone: 'neutral' },
};
export const accountStatus = (status: string): StatusMeta => ACCOUNT[status] ?? UNKNOWN;
export function aiConfigurationLabel(status: string | null) {
  return status === 'configured' ? 'Đã cấu hình' : status === 'not_configured' ? 'Chưa cấu hình' : 'Chưa xác định';
}
