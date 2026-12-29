"use client";
import { useCallback,useEffect,useState } from 'react';
import { getCvProcessing,type CvFilters } from '@/lib/api/cv-processing';
import { useResource } from '@/lib/api/use-resource';
import { ErrorState,LoadingState } from '@/components/shared/data-state';
import { InkButton } from '@/ui-ux/components/notebook/reveal';
import { useApi } from '@/ui-ux/lib/use-api';
import { listRecruitmentRounds } from '@/ui-ux/lib/api/recruitment';
import { cvDate,cvErrorLabel,cvState } from './cv-processing-detail';
import { StaffPageHeader } from '@/ui-ux/components/staff/staff-kit';

const empty={search:'',status:'',roundId:'',from:'',to:''};
export function CvProcessingMonitor(){
 const [form,setForm]=useState(empty),[filters,setFilters]=useState<CvFilters>({...empty,page:1,pageSize:25});
 const [advanced,setAdvanced]=useState(false);
 const rounds=useApi(() => advanced ? listRecruitmentRounds() : Promise.resolve([]), [advanced]);
 const state=useResource(useCallback((signal:AbortSignal)=>getCvProcessing(filters,signal),[filters]));
 const {loading,reload}=state;
 const filterStatus=(status:string)=>{
  setForm(current=>({...current,status}));
  setFilters(current=>({...current,status,page:1}));
 };
 useEffect(()=>{if(loading)return;const timer=setInterval(()=>{if(document.visibilityState==='visible')reload();},10000);return()=>clearInterval(timer);},[loading,reload]);
 return <section className="space-y-4" aria-label="Theo dõi xử lý CV">
  <StaffPageHeader eyebrow="Tuyển dụng" title="Theo dõi xử lý CV" sub="Tìm hồ sơ theo tên hoặc email, mở chi tiết để xem tiến độ và lý do cần xử lý. Tự cập nhật mỗi 10 giây." />
  {state.data&&<><dl className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Thống kê toàn hệ thống CV">
   {([['total','Tổng CV'],['queued','Đang chờ'],['processing','Đang xử lý'],['completed','Đã xử lý'],['failed','Lỗi xử lý'],['waitingForAi','Chờ kết nối AI'],['cancelled','Đã hủy'],['other','Trạng thái khác']] as const).map(([key,label])=><div className="rounded-xl border border-[var(--ink)]/25 bg-[var(--paper)] p-3" key={key}><dt className="text-xs text-[var(--ink-soft)]">{label}</dt><dd className="mt-1 text-xl font-bold">{state.data!.summary[key].toLocaleString('vi-VN')}</dd></div>)}
  </dl></>}
  <div className="flex flex-wrap gap-2" aria-label="Lọc nhanh tình trạng CV">
   {([['','Tất cả'],['analyzing','Đang xử lý'],['failed','Lỗi xử lý'],['retry_wait','Chờ thử lại'],['waiting_for_ai','Chờ AI']] as const).map(([status,label])=>
    <InkButton key={status} type="button" size="sm" variant={filters.status===status?'royal':'outline'} aria-pressed={filters.status===status} onClick={()=>filterStatus(status)}>{label}</InkButton>)}
  </div>
  <form className="flex flex-wrap items-end gap-3 rounded-xl border border-[var(--ink)]/25 p-3" onSubmit={e=>{e.preventDefault();setFilters({...form,from:form.from&&form.from+'T00:00:00+07:00',to:form.to&&form.to+'T23:59:59.999+07:00',page:1,pageSize:filters.pageSize});}}>
   <label className="grid min-w-0 flex-1 gap-1 text-sm">Tìm CV / tên / email<input className="min-h-11 min-w-0 rounded-lg border bg-transparent p-2" maxLength={160} value={form.search} onChange={e=>setForm({...form,search:e.target.value})}/></label>
   <label className="grid gap-1 text-sm">Trạng thái CV<select className="min-h-11 rounded border bg-[var(--paper)] p-2" value={form.status} onChange={e=>setForm({...form,status:e.target.value})}><option value="">Tất cả</option>{['unverified','queued','waiting_for_ai','analyzing','retry_wait','needs_information','waitlisted','booked','cv_rejected','failed','cancelled','deferred'].map(s=><option key={s} value={s}>{cvState(s)}</option>)}</select></label>
   <InkButton type="submit" variant="outline">Lọc CV</InkButton>
   <details className="w-full" onToggle={event => setAdvanced(event.currentTarget.open)}>
   <summary className="focus-ink cursor-pointer rounded text-sm font-semibold">Lọc theo đợt tuyển và ngày nộp</summary>
   <div className="mt-3 flex flex-wrap gap-3">
   <label className="grid min-w-0 gap-1 text-sm">Đợt tuyển<select className="min-h-11 rounded border bg-[var(--paper)] p-2" value={form.roundId} onChange={e=>setForm({...form,roundId:e.target.value})}>
    <option value="">Tất cả đợt</option>{rounds.data?.map(round => <option key={round.id} value={round.id}>{round.name}</option>)}</select></label>
   {rounds.error && <p role="status" className="text-sm">Chưa tải được các đợt tuyển.</p>}
   {(['from','to'] as const).map(key=><label key={key} className="grid gap-1 text-sm">{key==='from'?'Nộp từ ngày':'Nộp đến ngày'}<input type="date" className="min-h-11 rounded border bg-transparent p-2" value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})}/></label>)}
   <label className="grid gap-1 text-sm">CV mỗi trang<select className="min-h-11 rounded border bg-[var(--paper)] p-2" value={filters.pageSize} onChange={e=>setFilters({...filters,page:1,pageSize:Number(e.target.value)})}>{[10,25,50,100].map(n=><option key={n}>{n}</option>)}</select></label>
   </div></details>
  </form>
  {state.error?<ErrorState title="Không tải được CV" error={state.error} onRetry={reload}/>:state.loading&&!state.data?<LoadingState/>:state.data?<>
   <p className="text-sm" role="status">{state.data.total.toLocaleString('vi-VN')} CV khớp bộ lọc · Trang {state.data.page}/{Math.max(1,Math.ceil(state.data.total/state.data.pageSize))} · Cập nhật {cvDate(state.data.checkedAt)}{loading?' · Đang cập nhật…':''}</p>
   {!state.data.items.length?<p>Không tìm thấy hồ sơ phù hợp.</p>:<div className="overflow-x-auto rounded-xl border border-[var(--ink)]/25" role="region" aria-label="Danh sách toàn bộ CV" tabIndex={0}><table className="ink-table min-w-[740px]"><thead><tr>{['Ứng viên','Tình trạng','Thời gian','Lỗi và lượt thử lại','Chi tiết'].map(label=><th scope="col" key={label}>{label}</th>)}</tr></thead><tbody>{state.data.items.map(cv=><tr key={cv.id}>
    <td><strong className="block">{cv.fullName}</strong><p className="wrap-anywhere text-xs text-[var(--ink-soft)]">{cv.email}</p><p className="mt-1 text-xs">{cv.roundName}</p></td>
    <td><span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${cv.processingState==='failed'?'border-[var(--danger)]/30 text-[var(--danger)]':'border-[var(--royal)]/25 bg-[var(--blue-mist)]'}`}>{cvState(cv.processingState)}</span></td>
    <td className="text-xs">Nộp: {cvDate(cv.submittedAt)}<p>Bắt đầu: {cvDate(cv.processingStartedAt)}</p><p>Kết thúc: {cvDate(cv.processingCompletedAt)}</p></td>
    <td>{cv.retryCount} lần thử lại{cv.errorCode && <p className="font-semibold">{cvErrorLabel(cv.errorCode)}</p>}</td>
    <td><a className="focus-ink inline-flex rounded-xl border border-[var(--ink)] px-3 py-2 font-semibold hover:bg-[var(--blue-mist)]"
     href={`/admin/cv-monitor/${encodeURIComponent(cv.id)}`} target="_blank" rel="noopener" aria-label={`Chi tiết CV của ${cv.fullName} (tab mới)`}>Chi tiết</a></td>
   </tr>)}</tbody></table></div>}
   <div className="flex flex-wrap gap-2"><InkButton variant="outline" disabled={loading||filters.page===1} onClick={()=>setFilters({...filters,page:filters.page-1})}>Trang CV trước</InkButton><InkButton variant="outline" disabled={loading||filters.page*filters.pageSize>=state.data.total} onClick={()=>setFilters({...filters,page:filters.page+1})}>Trang CV tiếp</InkButton><InkButton variant="outline" disabled={loading} onClick={reload}>Cập nhật CV</InkButton></div>
  </>:null}
 </section>;
}
