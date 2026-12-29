import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { DomainWorkerOperations } from '../domain-worker-operations';
const api = vi.hoisted(() => ({ getDomainWorkers: vi.fn(), getDomainWorkerHistory: vi.fn(), changeDomainWorkers: vi.fn(), DOMAIN_QUEUES: ['cv', 'mail', 'interview_speech'] }));
vi.mock('@/lib/api/domain-operations', () => api);
const id = '00000000-0000-4000-8000-000000000001';
const data = () => ({ total: 57, page: 1, pageSize: 25, observedAt: '2026-12-04T00:00:00Z', heartbeatDefinition: '45 seconds', startupConfigurationRequired: true,
  queues: [{ key: 'cv', managed: true, concurrencyManaged: true, version: 2, paused: false, concurrencyLimit: null }, { key: 'mail', managed: false, concurrencyManaged: false, version: 0, paused: false, concurrencyLimit: null }],
  items: [{ id, instanceId: 'process-fixture', queueKey: 'cv', enabled: true, activeClaims: null, localLimit: 2, heartbeatAt: '2026-12-04T00:00:00Z', lastTickAt: null, availability: 'unknown', suspended: false, version: 3 }] });
beforeEach(() => {
  vi.resetAllMocks(); api.getDomainWorkers.mockImplementation(async (filters: { page: number }) => ({ ...data(), page: filters.page }));
  api.getDomainWorkerHistory.mockResolvedValue({ total: 0, page: 1, pageSize: 10, items: [] });
});
it('shows measured availability, unknown counters and unsupported queues, and pages/searches through the Backend', async () => {
  render(<DomainWorkerOperations />); expect(await screen.findByText('Chưa có số liệu')).toBeInTheDocument(); expect(screen.getByText('Giới hạn toàn hệ thống: Chưa đặt')).toBeInTheDocument();
  expect(screen.getByText('Điều khiển trên máy chủ')).toBeInTheDocument(); expect(screen.queryByRole('button', { name: 'Tạm dừng hàng đợi · Gửi email' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Trang worker tiếp' })); await waitFor(() => expect(api.getDomainWorkers).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }), expect.any(AbortSignal)));
  fireEvent.change(screen.getByLabelText('Tìm worker / process ID'), { target: { value: id } }); fireEvent.click(screen.getByRole('button', { name: 'Lọc worker' }));
  await waitFor(() => expect(api.getDomainWorkers).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, search: id }), expect.any(AbortSignal)));
});
it('requires explicit confirmation and reuses the same command identity after an unknown HTTP outcome', async () => {
  api.changeDomainWorkers.mockRejectedValueOnce(new Error('Kết nối bị ngắt')).mockResolvedValueOnce({ queue: 'cv', version: 3 });
  render(<DomainWorkerOperations />); fireEvent.click(await screen.findByRole('button', { name: 'Tạm dừng hàng đợi · Xử lý CV' })); expect(api.changeDomainWorkers).not.toHaveBeenCalled();
  const region = screen.getByRole('region', { name: 'Xác nhận điều khiển worker' }); fireEvent.click(within(region).getByRole('button', { name: 'Xác nhận điều khiển' }));
  expect(await within(region).findByRole('alert')).toHaveTextContent('Kết nối bị ngắt'); const first = api.changeDomainWorkers.mock.calls[0][0];
  expect(first).toEqual({ queue: 'cv', action: 'pause', version: 2, requestId: expect.any(String) });
  fireEvent.click(within(region).getByRole('button', { name: 'Xác nhận điều khiển' })); await waitFor(() => expect(api.changeDomainWorkers).toHaveBeenCalledTimes(2)); expect(api.changeDomainWorkers.mock.calls[1][0]).toEqual(first);
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Xác nhận điều khiển worker' })).not.toBeInTheDocument());
});
it('uses the selected worker version and a bounded nullable global limit', async () => {
  render(<DomainWorkerOperations />); fireEvent.click(await screen.findByRole('button', { name: 'Ngừng nhận việc worker ' + id }));
  expect(screen.getByRole('region', { name: 'Xác nhận điều khiển worker' })).toHaveTextContent('Phiên bản dự kiến: 3'); fireEvent.click(screen.getByRole('button', { name: 'Đóng xác nhận' }));
  const input = screen.getByLabelText('Giới hạn CV mới (để trống để bỏ override)'); fireEvent.change(input, { target: { value: '65' } }); expect(screen.getByRole('button', { name: 'Áp dụng giới hạn CV' })).toBeDisabled();
  fireEvent.change(input, { target: { value: '' } }); fireEvent.click(screen.getByRole('button', { name: 'Áp dụng giới hạn CV' })); expect(screen.getByRole('region', { name: 'Xác nhận điều khiển worker' })).toHaveTextContent('Bỏ override');
});
it('shows mail controls only from actual Backend capability and never fabricates a global mail concurrency override',async()=>{
  const result=data();result.queues[1].managed=true;api.getDomainWorkers.mockResolvedValue(result);api.changeDomainWorkers.mockResolvedValue({queue:'mail',version:1});
  render(<DomainWorkerOperations/>);fireEvent.click(await screen.findByRole('button',{name:'Tạm dừng hàng đợi · Gửi email'}));expect(api.changeDomainWorkers).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button',{name:'Xác nhận điều khiển'}));await waitFor(()=>expect(api.changeDomainWorkers).toHaveBeenCalledWith({action:'pause',queue:'mail',version:0,requestId:expect.any(String)}));
  expect(screen.getAllByRole('spinbutton')).toHaveLength(1); // Only CV implements the global lease limit.
});
it('keeps CV and speech limit drafts separate and sends the selected speech queue intent', async () => {
  const original = data(), result = { ...original, queues: [...original.queues, { key: 'interview_speech', managed: true, concurrencyManaged: true, version: 4, paused: false, concurrencyLimit: 1 }] };
  api.getDomainWorkers.mockResolvedValue(result); api.changeDomainWorkers.mockResolvedValue({ queue: 'interview_speech', version: 5 });
  render(<DomainWorkerOperations />);
  fireEvent.change(await screen.findByLabelText('Giới hạn CV mới (để trống để bỏ override)'), { target: { value: '7' } });
  fireEvent.change(screen.getByLabelText('Giới hạn interview_speech mới (để trống để bỏ override)'), { target: { value: '2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Áp dụng giới hạn interview_speech' }));
  expect(screen.getByLabelText('Giới hạn CV mới (để trống để bỏ override)')).toHaveValue(7);
  expect(api.changeDomainWorkers).not.toHaveBeenCalled(); fireEvent.click(screen.getByRole('button', { name: 'Xác nhận điều khiển' }));
  await waitFor(() => expect(api.changeDomainWorkers).toHaveBeenCalledWith({ queue: 'interview_speech', action: 'concurrency', limit: 2, version: 4, requestId: expect.any(String) }));
});
