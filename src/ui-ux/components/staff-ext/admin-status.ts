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
