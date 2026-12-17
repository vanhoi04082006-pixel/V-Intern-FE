import { fireEvent,render,screen,waitFor } from '@testing-library/react';
import { beforeEach,expect,it,vi } from 'vitest';
import { BackupOperations } from '../backup-operations';
const api=vi.hoisted(()=>({getBackupHistory:vi.fn(),acknowledgeBackup:vi.fn()}));
vi.mock('@/lib/api/backup-operations',()=>({...api,BACKUP_HEALTH:['healthy','stale','failed','unknown']}));
const id='00000000-0000-4000-8000-000000000001';
const fixture=()=>({items:[{id,sourceId:id,sourceLabel:'Synthetic SQL + CV',configurationHash:'a'.repeat(64),manifestHash:'b'.repeat(64),observedAt:'2026-12-06T00:00:00Z',health:'failed',integrity:'FAILED',bundleCreatedAt:null,ageMs:null,maxAgeMs:86400000,verifiedBytes:null,sqlArtifactIncluded:null,sqlRestore:'NOT VERIFIED',offHostCopy:'NOT VERIFIED',acknowledgementCount:0,alerts:[{code:'BACKUP_INTEGRITY_FAILED',severity:'error'}]}],total:76,page:1,pageSize:25,observedAt:'2026-12-06T00:01:00Z',monitor:{enabled:true,running:false,intervalSeconds:300,lastScanAt:'2026-12-06T00:00:00Z',errorCode:null,scope:'Artifact integrity only'}});
beforeEach(()=>{vi.clearAllMocks();api.getBackupHistory.mockResolvedValue(fixture());api.acknowledgeBackup.mockResolvedValue({requestId:id,observationId:id,reason:'investigating',changesHealth:false});});
it('shows actual SQL history and sends next-page and search filters to the Backend',async()=>{
  render(<BackupOperations/>);await screen.findByText('Synthetic SQL + CV');expect(screen.getByText(/76 quan sát/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Backup trang sau'}));
  await waitFor(()=>expect(api.getBackupHistory).toHaveBeenLastCalledWith(expect.objectContaining({page:2}),expect.any(AbortSignal)));
  fireEvent.change(screen.getByLabelText('Tìm nguồn / ID quan sát'),{target:{value:'SQL'}});fireEvent.click(screen.getByRole('button',{name:'Lọc lịch sử backup'}));
  await waitFor(()=>expect(api.getBackupHistory).toHaveBeenLastCalledWith(expect.objectContaining({page:1,search:'SQL'}),expect.any(AbortSignal)));
  expect(screen.getByText(/SQL restore \/ off-host: Chưa xác minh/)).toBeInTheDocument();
});
it('reuses the exact acknowledgement request after an unknown network response and preserves failed health',async()=>{
  api.acknowledgeBackup.mockRejectedValueOnce(Error('offline'));
  render(<BackupOperations/>);await screen.findByText('Synthetic SQL + CV');
  fireEvent.click(screen.getByRole('button',{name:'Đánh dấu đang điều tra'}));
  await screen.findByText('Chưa xác nhận được thao tác backup');
  fireEvent.click(screen.getByRole('button',{name:'Thử lại xác nhận'}));
  await screen.findByText(/Đã ghi nhận đang điều tra/);
  expect(api.acknowledgeBackup).toHaveBeenCalledTimes(2);
  expect(api.acknowledgeBackup.mock.calls[1][0]).toEqual(api.acknowledgeBackup.mock.calls[0][0]);
  expect(screen.getByText('Kiểm tra thất bại',{selector:'strong'})).toBeInTheDocument();
});
it('shows unconfigured and stale observations without a current successful-backup claim',async()=>{
  const f=fixture();f.monitor.enabled=false;f.observedAt='2026-12-06T01:00:00Z';api.getBackupHistory.mockResolvedValue(f);
  render(<BackupOperations/>);await screen.findByText(/Nguồn kiểm tra: Chưa cấu hình/);
  expect(screen.getByText('Quan sát cũ — cần kiểm tra mới')).toBeInTheDocument();
});
it('shows permission or API failure and retries the read explicitly',async()=>{
  api.getBackupHistory.mockRejectedValueOnce(Error('permission denied'));
  render(<BackupOperations/>);await screen.findByText('Không đọc được lịch sử backup');
  fireEvent.click(screen.getByRole('button',{name:'Cập nhật backup'}));await screen.findByText('Synthetic SQL + CV');
});
it('shows loading and empty history without inventing healthy observations',async()=>{
  let release!:(value:unknown)=>void;api.getBackupHistory.mockImplementationOnce(()=>new Promise(resolve=>{release=resolve;}));
  render(<BackupOperations/>);expect(screen.queryByText('Synthetic SQL + CV')).not.toBeInTheDocument();
  const f=fixture();await waitFor(()=>expect(release).toBeDefined());release({...f,items:[],total:0});
  await screen.findByText(/Chưa có quan sát backup trong bộ lọc này/);expect(screen.queryByRole('table')).not.toBeInTheDocument();
});
