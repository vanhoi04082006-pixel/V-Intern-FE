'use client';
import { useCallback, useEffect, useState } from 'react';
import { CODE_REVIEW_STATES, getCodeReviewHistory, type CodeReviewStatus } from '@/lib/api/code-review-history';
import { useResource } from '@/lib/api/use-resource';
import { ErrorState, LoadingState } from '@/components/shared/data-state';
import { InkButton } from '@/ui-ux/components/notebook/reveal';
import {CodeReviewJobDetail} from './code-review-job-detail';

const labels:Record<CodeReviewStatus,string>={queued:'Đang chờ worker',waiting_ai:'Chờ AI khả dụng',running:'Đang xử lý',cancelled:'Đã hủy',awaiting_instructor:'Chờ giảng viên xác nhận',needs_changes:'Cần chỉnh sửa',inconclusive:'Chưa đủ bằng chứng',failed:'Lỗi xử lý'};
const date=(value:string|null)=>value?new Date(value).toLocaleString('vi-VN'):'Chưa có dữ liệu';
export function CodeReviewHistory({submissionId,onClose}:{submissionId:string;onClose:()=>void}){
 const [page,setPage]=useState(1),[status,setStatus]=useState<CodeReviewStatus|''>('');
 const [selected,setSelected]=useState<string|null>(null);
 const state=useResource(useCallback((signal:AbortSignal)=>getCodeReviewHistory(submissionId,page,status,signal),[submissionId,page,status]));
 const reload=state.reload;
 useEffect(()=>{const timer=setInterval(()=>{if(document.visibilityState==='visible')reload();},10000);return()=>clearInterval(timer);},[reload]);
 return <section aria-label={'Lịch sử code review '+submissionId} className="space-y-3 rounded border p-4 [overflow-wrap:anywhere]">
  <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">Lịch sử xử lý code review</h3><InkButton variant="outline" onClick={onClose}>Đóng lịch sử code review</InkButton></div>
  <p className="font-mono text-xs">Bài nộp: {submissionId}</p>
  <p className="text-sm text-[var(--ink-soft)]">Lịch sử đã lưu của bài nộp. Mỗi review là một bản ghi riêng; số attempt, heartbeat và bước xử lý chưa được ghi nhận sẽ không được suy diễn. Điểm chính thức vẫn do giảng viên xác nhận.</p>
  <label className="flex flex-wrap items-center gap-2 text-sm">Lọc trạng thái code review<select className="min-h-11 rounded border bg-transparent p-2" value={status} onChange={event=>{setStatus(event.target.value as CodeReviewStatus|'');setPage(1);}}><option value="">Tất cả</option>{CODE_REVIEW_STATES.map(value=><option key={value} value={value}>{labels[value]}</option>)}</select></label>
  {state.error?<ErrorState title="Không đọc được lịch sử code review" error={state.error} onRetry={reload}/>:!state.data?<LoadingState/>:<>
   <p>{state.data.total} bản ghi · Trang {state.data.page} · {state.data.pageSize} bản ghi/trang</p>
   <ol className="space-y-2">{state.data.items.map(row=><li key={row.id} className="space-y-1 rounded border p-3 text-sm">
    <p className="font-mono text-xs">{row.id}</p><InkButton variant="outline" onClick={()=>setSelected(row.id)}>Mở job {row.id}</InkButton><p>{labels[row.status]} · Mã lỗi: {row.errorCode??'Chưa ghi nhận'}</p>
    <p className="font-mono text-xs">Commit: {row.headSha}</p>
    <p>Tạo bản ghi: {date(row.createdAt)} · Hoàn tất: {date(row.completedAt)}</p>
    <dl className="grid gap-1"><div><dt>AI Run</dt><dd className="font-mono text-xs">{row.aiRunId??'Chưa ghi nhận'}</dd></div>
     <div><dt>Provider / model</dt><dd>{row.provider??'Chưa ghi nhận'} / {row.model??'Chưa ghi nhận'}</dd></div>
     <div><dt>Rubric / prompt</dt><dd>{row.rubricVersion} / {row.promptVersion}</dd></div></dl>
   </li>)}</ol>
   {!state.data.items.length&&<p>Không có bản ghi theo bộ lọc này.</p>}
   <div className="flex flex-wrap gap-2"><InkButton variant="outline" disabled={state.loading||page===1} onClick={()=>setPage(page-1)}>Lịch sử code review trước</InkButton><InkButton variant="outline" disabled={state.loading||page*state.data.pageSize>=state.data.total} onClick={()=>setPage(page+1)}>Lịch sử code review tiếp</InkButton><InkButton variant="outline" disabled={state.loading} onClick={reload}>Cập nhật lịch sử code review</InkButton></div>
  </>}
  {selected&&<CodeReviewJobDetail key={selected} id={selected} onClose={()=>setSelected(null)}/>}
 </section>;
}
