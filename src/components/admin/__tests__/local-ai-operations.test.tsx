import { render,screen } from '@testing-library/react';
import { expect,it,vi } from 'vitest';
import { LocalAiOperations } from '../local-ai-operations';
const api=vi.hoisted(()=>({getLocalAi:vi.fn(),changeLocalAi:vi.fn()}));
vi.mock('@/lib/api/local-ai',()=>api);
vi.mock('../local-ai-jobs',()=>({LocalAiJobs:()=>null}));
it('labels mock mode and does not fabricate hardware measurements',async()=>{
 api.getLocalAi.mockResolvedValue({enabled:true,runtime:'simulation',checkedAt:null,models:null,loaded:null,jobs:[],control:{paused:false,version:0,globalLimit:1,queueLimit:20},recent:[],host:{ramTotalBytes:8192,ramFreeBytes:1024,apiRssBytes:2048,activeRequests:1,rps:0,p95Ms:null}});
 render(<LocalAiOperations/>);expect(await screen.findByText('AI MÔ PHỎNG — chỉ dùng dữ liệu kiểm thử')).toBeInTheDocument();expect(screen.getAllByText('Chưa đo').length).toBe(4);expect(screen.getByRole('button',{name:'Tạm dừng nhận inference'})).toBeEnabled();
});
it('displays measured TCP sockets and recent account activity with their per-process definition',async()=>{
 api.getLocalAi.mockResolvedValue({enabled:false,runtime:'not_selected',checkedAt:null,models:null,loaded:null,jobs:[],control:null,recent:[],host:{ramTotalBytes:8192,ramFreeBytes:1024,apiRssBytes:2048,activeRequests:1,activeConnections:7,rps:0,p95Ms:null,onlineActivity:{estimate:2,trackedLowerBound:2,saturated:false,scope:'api_process',windowMs:300000,observedForMs:1000}}});
 render(<LocalAiOperations/>);
 expect(await screen.findByText('2 tài khoản')).toBeInTheDocument();
 expect(screen.getByText('TCP đang mở (tiến trình API)').nextElementSibling).toHaveTextContent('7');
 expect(screen.getByText(/request xác thực hoàn tất/)).toBeInTheDocument();
});
it('shows a lower bound rather than a complete online estimate when activity tracking saturates',async()=>{
 api.getLocalAi.mockResolvedValue({enabled:false,runtime:'not_selected',checkedAt:null,models:null,loaded:null,jobs:[],control:null,recent:[],host:{ramTotalBytes:8192,ramFreeBytes:1024,apiRssBytes:2048,activeRequests:1,activeConnections:null,rps:0,p95Ms:null,onlineActivity:{estimate:null,trackedLowerBound:2,saturated:true,scope:'api_process',windowMs:300000,observedForMs:1000}}});
 render(<LocalAiOperations/>);expect(await screen.findByText('Ít nhất 2 tài khoản · đạt giới hạn theo dõi')).toBeInTheDocument();
});
it('renders measured HTTP error rate and percentile values',async()=>{
 api.getLocalAi.mockResolvedValue({enabled:false,runtime:'not_selected',checkedAt:null,models:null,loaded:null,jobs:[],control:null,recent:[],host:{ramTotalBytes:8192,ramFreeBytes:1024,apiRssBytes:2048,activeRequests:1,activeConnections:0,rps:2,p50Ms:5,p95Ms:20,p99Ms:50,httpErrorRate:.25}});
 render(<LocalAiOperations/>);expect(await screen.findByText('25.00%')).toBeInTheDocument();expect(screen.getByText('5.0 ms')).toBeInTheDocument();expect(screen.getByText('50.0 ms')).toBeInTheDocument();
});
it('shows actual pool counters and project filesystem capacity separately from machine memory',async()=>{
 api.getLocalAi.mockResolvedValue({enabled:false,runtime:'not_selected',checkedAt:null,models:null,loaded:null,jobs:[],control:null,recent:[],host:{ramTotalBytes:8192,ramFreeBytes:1024,apiRssBytes:2048,activeRequests:1,rps:0,p95Ms:null,sqlPool:{status:'available',source:'mssql-primary-pool',size:4,idle:1,borrowed:2,pendingAcquires:3},disk:{status:'available',source:'project-filesystem',totalBytes:10737418240,freeBytes:2147483648,availableBytes:1073741824}}});
 render(<LocalAiOperations/>);expect(await screen.findByText('4 / 1 / 2 / 3')).toBeInTheDocument();expect(screen.getByText('1.00 / 10.00 GiB')).toBeInTheDocument();
});
it('shows measured host GPU values with source time, separately from model allocations',async()=>{
 api.getLocalAi.mockResolvedValue({enabled:false,runtime:'not_selected',checkedAt:null,models:null,loaded:null,jobs:[],control:null,recent:[],host:{ramTotalBytes:8192,ramFreeBytes:1024,apiRssBytes:2048,activeRequests:1,rps:0,p95Ms:null,gpuPercent:25,vramUsedBytes:1048576,vramTotalBytes:8388608,gpu:{status:'available',source:'nvidia-smi',sampledAt:'2026-12-05T10:00:00Z',errorCode:null}}});
 render(<LocalAiOperations/>);
 expect(await screen.findByText('25.0%')).toBeInTheDocument();
 expect(screen.getByText('1 / 8 MiB')).toBeInTheDocument();
 expect(screen.getByText(/Nguồn đo GPU: nvidia-smi/)).toBeInTheDocument();
 expect(screen.queryByText(/VRAM do Ollama báo cáo/)).not.toBeInTheDocument();
});
it('shows unavailable source without displaying stale numeric readings',async()=>{
 api.getLocalAi.mockResolvedValue({enabled:false,runtime:'not_selected',checkedAt:null,models:null,loaded:null,jobs:[],control:null,recent:[],host:{ramTotalBytes:8192,ramFreeBytes:1024,apiRssBytes:2048,activeRequests:1,rps:0,p95Ms:null,gpuPercent:null,vramUsedBytes:null,vramTotalBytes:null,gpu:{status:'unavailable',source:'nvidia-smi',sampledAt:null,errorCode:'SOURCE_UNAVAILABLE'}}});
 render(<LocalAiOperations/>);
 expect(await screen.findByText(/Nguồn đo GPU không khả dụng/)).toBeInTheDocument();
 expect(screen.queryByText('25.0%')).not.toBeInTheDocument();
});
it('shows measured network counters and observation rates with explicit local-interface scope',async()=>{
 api.getLocalAi.mockResolvedValue({enabled:false,runtime:'not_selected',checkedAt:null,models:null,loaded:null,jobs:[],control:null,recent:[],host:{ramTotalBytes:8192,ramFreeBytes:1024,apiRssBytes:2048,activeRequests:0,rps:0,p95Ms:null,network:{status:'available',source:'windows-ip-statistics',sampledAt:'2026-12-05T15:00:00.000Z',receivedBytes:2097152,sentBytes:1048576,interfaceCount:2,receiveBytesPerSecond:2048,sendBytesPerSecond:1024,intervalMs:5000,errorCode:null}}});
 render(<LocalAiOperations/>);expect(await screen.findByText('2.0 / 1.0 MiB')).toBeInTheDocument();expect(screen.getByText('2.0 / 1.0 KiB/s')).toBeInTheDocument();expect(screen.getByText(/không đại diện băng thông Internet/)).toBeInTheDocument();
});
it('keeps missing first-sample network rates unknown while retaining actual cumulative counters',async()=>{
 api.getLocalAi.mockResolvedValue({enabled:false,runtime:'not_selected',checkedAt:null,models:null,loaded:null,jobs:[],control:null,recent:[],host:{ramTotalBytes:8192,ramFreeBytes:1024,apiRssBytes:2048,activeRequests:0,rps:0,p95Ms:null,network:{status:'available',source:'windows-ip-statistics',sampledAt:'2026-12-05T15:00:00.000Z',receivedBytes:0,sentBytes:0,interfaceCount:1,receiveBytesPerSecond:null,sendBytesPerSecond:null,intervalMs:null,errorCode:null}}});
 render(<LocalAiOperations/>);expect(await screen.findByText('0.0 / 0.0 MiB')).toBeInTheDocument();expect(screen.getByText('Chưa đủ mẫu hợp lệ')).toBeInTheDocument();expect(screen.queryByText('0.0 / 0.0 KiB/s')).not.toBeInTheDocument();
});
