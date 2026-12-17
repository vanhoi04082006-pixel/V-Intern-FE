"use client";
import { useCallback } from 'react';
import { getAiOperations } from '@/lib/api/ai-operations';
import { useResource } from '@/lib/api/use-resource';
import { ErrorState,LoadingState } from '@/components/shared/data-state';
import { SketchCard } from '@/ui-ux/components/notebook/ui';
import { InkButton } from '@/ui-ux/components/notebook/reveal';
import { LocalAiOperations } from './local-ai-operations';
import { WorkflowJobs } from './workflow-jobs';
import { LocalAiConfiguration } from './local-ai-configuration';
import { CvProcessingMonitor } from './cv-processing-monitor';
import { DomainWorkerOperations } from './domain-worker-operations';
import { BackupOperations } from './backup-operations';

export function AiOperationsPanel(){
 const state=useResource(useCallback((signal:AbortSignal)=>getAiOperations(signal),[]));
 const d=state.data,display=(n:number|null)=>n===null?'Chưa có dữ liệu':n.toLocaleString('vi-VN');
 return <><SketchCard as="section" hover={false} className="space-y-4 p-5"><h2 className="text-base font-extrabold">Vận hành AI</h2><p className="text-sm text-[var(--ink-soft)]">Chỉ số tổng hợp từ backend; cấu hình sẵn không đồng nghĩa provider đã được kiểm chứng.</p>
  {state.loading&&!d?<LoadingState/>:state.error?<ErrorState error={state.error} onRetry={state.reload}/>:d?<>
   <p className="text-sm text-muted-foreground">{d.provider.simulated?'AI MÔ PHỎNG':d.provider.configured?'Đã khai báo provider':'Chưa khai báo provider'} · {d.provider.credentialsRequired===false?'Provider này không yêu cầu API key':d.provider.credentialsPresent?'Có credential phía server':'Thiếu credential'} · <strong>Chưa xác minh capability runtime</strong>.</p>
   <dl className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4" aria-label="Chỉ số AI tổng hợp">
    {[['Lượt gọi (7 ngày)',d.requests],['Thành công',d.succeeded],['Thất bại',d.failed],['Đang chạy',d.active],['Đang chờ',d.queued],['Lease hết hạn',d.staleLeases],['Độ trễ p95 (ms)',d.p95Ms],['Reservation chưa rõ phí',d.unknownReservations]].map(([label,value])=><div key={String(label)}><dt className="text-caption text-muted-foreground">{label}</dt><dd className="text-lg font-semibold">{display(value as number|null)}</dd></div>)}
   </dl>
   <p className="mt-4 text-caption text-muted-foreground">Ledger: {d.executionMode}. Chi phí là ước tính hoặc usage provider báo cáo; kết quả billing chưa rõ vẫn được giữ để đối soát. AI chỉ hỗ trợ; giảng viên quyết định điểm chính thức.</p>
  </>:null}
  <InkButton variant="outline" className="mt-4" onClick={state.reload} disabled={state.loading}>{state.loading?'Đang cập nhật…':'Cập nhật chỉ số AI'}</InkButton>
 </SketchCard><CvProcessingMonitor/><DomainWorkerOperations/><BackupOperations/><LocalAiOperations/><LocalAiConfiguration/><WorkflowJobs/></>;
}
