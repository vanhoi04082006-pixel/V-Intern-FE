import type { GithubStatus, RepositoryAccount } from '@/ui-ux/lib/api/github';

export function githubConnectionStatus(status: GithubStatus) {
  if (!status.configured) return { label: 'Thiếu cấu hình OAuth', tone: 'amber' };
  if (!status.connected) return { label: 'Chưa liên kết', tone: 'amber' };
  if (status.reconnectRequired) return { label: 'Cần kết nối lại', tone: 'red' };
  return { label: 'Đã liên kết', tone: 'green' };
}

export function repositoryAccountStatus(account: RepositoryAccount) {
  if (account.configured === null) return { label: 'Chưa xác định tài khoản chung', tone: 'neutral' };
  if (!account.configured) return { label: 'Chưa chọn tài khoản', tone: 'amber' };
  if (account.ready === null) return { label: 'Chưa kiểm tra', tone: 'amber' };
  if (!account.connected || !account.ready) return { label: 'Chưa sẵn sàng', tone: 'amber' };
  return { label: 'Sẵn sàng', tone: 'green' };
}
