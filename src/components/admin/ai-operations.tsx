"use client";
import { useCallback, useState, type ReactNode } from 'react';
import { getAiOperations, type AiOperations } from '@/lib/api/ai-operations';
import { useResource } from '@/lib/api/use-resource';
import { ErrorState,LoadingState } from '@/components/shared/data-state';
import { SketchCard } from '@/ui-ux/components/notebook/ui';
import { InkButton } from '@/ui-ux/components/notebook/reveal';
import { LocalAiOperations } from './local-ai-operations';
import { WorkflowJobs } from './workflow-jobs';
import { DomainWorkerOperations } from './domain-worker-operations';
import { BackupOperations } from './backup-operations';

const formatValue = (value: number, digits = 0) => value.toLocaleString('vi-VN', { maximumFractionDigits: digits });
const metricBox = "min-w-0 rounded-xl border border-[var(--ink)]/20 bg-[var(--paper)] p-3";

function AdvancedSection({ title, description, children }: { title: string; description: string; children: ReactNode }) {
 const [visited, setVisited] = useState(false);
 return <details className="rounded-xl border border-[var(--ink)]/25 bg-[var(--paper-raised)] p-4" onToggle={event => { if (event.currentTarget.open) setVisited(true); }}>
  <summary className="focus-ink cursor-pointer rounded font-bold">{title}</summary>
  {visited && <div className="mt-3 space-y-3"><p className="text-sm text-[var(--ink-soft)]">{description}</p>{children}</div>}
 </details>;
}

function UsageHistory({ data }: { data: AiOperations }) {
 const [metric, setMetric] = useState('requests');
 const unit = metric.startsWith('cost:') ? metric.slice(5) : null;
 const daily = data.daily ?? [];
 const costs = data.dailyCosts ?? [];
 const units = [...new Set(costs.map(point => point.unit))];
 const dates = [...new Set([...daily.map(entry => entry.day), ...costs.map(entry => entry.day)])].sort();
 const points = dates.map(day => {
  const run = daily.find(entry => entry.day === day);
  const cost = unit ? costs.find(entry => entry.day === day && entry.unit === unit) : null;
  const value = unit ? cost ? Number(cost.micros)/1_000_000 : null
   : metric === 'input' ? run?.inputTokens ?? null : metric === 'output' ? run?.outputTokens ?? null : run?.requests ?? 0;
  return { day, value };
 });
 const maximum = Math.max(...points.map(point => point.value ?? 0), Number.EPSILON);
 return <section aria-label="Mức sử dụng theo ngày" className="space-y-3 rounded-xl border border-[var(--ink)]/25 bg-[var(--paper)] p-3 sm:p-4">
   <label className="flex flex-wrap items-center gap-2 text-sm font-bold">Mức sử dụng theo ngày
     <select className="rounded-lg border border-current bg-[var(--paper-raised)] px-2 py-1" value={metric} onChange={event => setMetric(event.target.value)}>
      <option value="requests">Lượt gọi</option><option value="input">Token đầu vào</option><option value="output">Token đầu ra</option>
      {units.map(item => <option key={item} value={`cost:${item}`}>Chi phí đã ghi nhận ({item})</option>)}
     </select>
   </label>
   {points.length ? <div className="grid grid-cols-7 gap-2 text-center">
     {points.map(point => {
      const date = point.day.slice(5).split('-').reverse().join('/');
      const label = point.value === null ? 'Chưa có dữ liệu' : formatValue(point.value, unit ? 6 : 0);
      return <div key={point.day} className="min-w-0 break-words text-xs" aria-label={`${date}: ${label}`}>
       <div className="flex h-20 items-end justify-center" aria-hidden="true">
        {point.value !== null && <span className="w-5 rounded-t bg-[var(--royal)]" style={{ height: `max(2px,${100*point.value/maximum}%)` }} />}
       </div>
       <span className="block font-bold">{date}</span><span className="block">{label}</span>
      </div>;
     })}
   </div> : <p className="text-sm">Chưa có dữ liệu trong khoảng này.</p>}
 </section>;
}

export function OperationsTools() {
 return <div className="space-y-3">
  <AdvancedSection title="Tài nguyên và tình trạng xử lý" description="Kiểm tra dịch vụ đang nhận việc và tài nguyên máy chủ."><LocalAiOperations /></AdvancedSection>
  <AdvancedSection title="Hàng đợi và xử lý nền" description="Tra cứu công việc gặp lỗi, trạng thái dịch vụ và các thao tác tạm dừng."><DomainWorkerOperations /><WorkflowJobs /></AdvancedSection>
  <AdvancedSection title="Sao lưu và khôi phục" description="Xem lần kiểm tra gần nhất và xử lý cảnh báo sao lưu."><BackupOperations /></AdvancedSection>
 </div>;
}

export function AiOperationsPanel(){
 const state=useResource(useCallback((signal:AbortSignal)=>getAiOperations(signal),[]));
 const d=state.data,display=(n:number|null)=>n===null?'Chưa có dữ liệu':n.toLocaleString('vi-VN');
 return <SketchCard as="section" hover={false} className="space-y-4 p-4 sm:p-5"><h2 className="text-lg font-extrabold">Mức sử dụng AI</h2><p className="text-sm text-[var(--ink-soft)]">Theo dõi lượt xử lý, kết quả và chi phí đã ghi nhận trong 7 ngày gần nhất.</p>
  {state.loading&&!d?<LoadingState/>:state.error?<ErrorState error={state.error} onRetry={state.reload}/>:d?<>
   <p className="text-sm text-muted-foreground">{d.provider.simulated?'Đang dùng chế độ kiểm thử':d.provider.configured?'Đã chọn dịch vụ AI':'Chưa chọn dịch vụ AI'} · {d.provider.credentialsRequired===false?'Không cần khóa truy cập':d.provider.credentialsPresent?'Đã có khóa truy cập':'Thiếu khóa truy cập'} · <strong>Chưa có kết quả kiểm tra kết nối</strong></p>
   <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5" aria-label="Chỉ số AI tổng hợp">
    {([['Lượt gọi (7 ngày)',d.requests],['Thành công',d.succeeded],['Thất bại',d.failed],['Đang chạy',d.active],['Đang chờ',d.queued]] as const).map(([label,value])=><div className={metricBox} key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 text-xl font-bold tabular-nums">{display(value)}</dd></div>)}
   </dl>
   <UsageHistory data={d} />
   <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3" aria-label="Mức sử dụng trong 7 ngày">
    <div className={metricBox}><dt>Token đầu vào</dt><dd className="font-bold">{display(d.inputTokens ?? null)}</dd></div>
    <div className={metricBox}><dt>Token đầu ra</dt><dd className="font-bold">{display(d.outputTokens ?? null)}</dd></div>
    <div className={metricBox}><dt>Chi phí đã ghi nhận</dt><dd className="font-bold">{d.costs?.length
      ? d.costs.map(cost => <span className="block" key={cost.unit}>{(Number(cost.micros) / 1_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 6 })} {cost.unit}</span>)
      : "Chưa có dữ liệu"}</dd></div>
   </dl>
   <AdvancedSection title="Chỉ số kỹ thuật" description="Chi phí hiển thị theo số liệu dịch vụ AI báo về hoặc theo mức ước tính đã ghi nhận.">
    <dl className="grid gap-3 sm:grid-cols-3">
     {([['Lượt xử lý quá hạn nhận việc',d.staleLeases],['Thời gian phản hồi p95 (ms)',d.p95Ms],['Lượt cần đối soát chi phí',d.unknownReservations]] as const).map(([label,value])=><div className={metricBox} key={label}><dt className="text-sm">{label}</dt><dd className="font-bold">{display(value)}</dd></div>)}
    </dl>
   </AdvancedSection>
  </>:null}
  <InkButton variant="outline" className="mt-4" onClick={state.reload} disabled={state.loading}>{state.loading?'Đang cập nhật…':'Cập nhật chỉ số AI'}</InkButton>
 </SketchCard>;
}
