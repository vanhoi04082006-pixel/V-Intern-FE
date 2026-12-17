"use client";
import { useCallback,useEffect,useState } from 'react';
import { cancelLocalAi,getLocalAiJobs,prioritizeLocalAi,releaseLocalAiHold } from '@/lib/api/local-ai';
import { useResource } from '@/lib/api/use-resource';
import { ErrorState,LoadingState } from '@/components/shared/data-state';
import { InkButton } from '@/ui-ux/components/notebook/reveal';

type Job=Awaited<ReturnType<typeof getLocalAiJobs>>['items'][number];
const empty={id:'',model:'',agentId:'',feature:'',status:''};
export function LocalAiJobs({version,onChanged}:{version:number;onChanged:()=>void}){
 const [form,setForm]=useState(empty),[filters,setFilters]=useState({...empty,offset:0});
 const state=useResource(useCallback((signal:AbortSignal)=>getLocalAiJobs(filters,signal),[filters]));
 const [pending,setPending]=useState(false),[error,setError]=useState<unknown>();
 const {reload,loading}=state;
 useEffect(()=>{if(loading||pending)return;const timer=setInterval(()=>{if(document.visibilityState==='visible')reload();},10000);return()=>clearInterval(timer);},[reload,loading,pending]);
 async function change(action:()=>Promise<unknown>){
  setPending(true);setError(undefined);
  try{await action();state.reload();}catch(e){setError(e);}finally{onChanged();setPending(false);}
 }
 return <section className="space-y-3" aria-label="Tra cứu lượt inference">
  <h3 className="font-extrabold">Lượt inference</h3>
  <p className="text-sm">30 bản ghi mỗi trang, cửa sổ tối đa 10.000 offset. Đây là receipt inference; kết quả nghiệp vụ xem ở nguồn CV/Agent/review. Lượt mới có thể làm thay đổi phân trang.</p>
  <form className="flex flex-wrap items-end gap-3" onSubmit={e=>{e.preventDefault();setFilters({...form,offset:0});}}>
   {([['id','Job / request / user / hồ sơ ID'],['model','Model'],['agentId','Agent'],['feature','Workload']] as const).map(([key,label])=><label className="grid gap-1 text-sm" key={key}>{label}<input className="min-h-11 rounded border p-2" value={form[key]} maxLength={key==='id'?36:128} onChange={e=>setForm({...form,[key]:e.target.value})}/></label>)}
   <label className="grid gap-1 text-sm">Trạng thái inference<select className="min-h-11 rounded border p-2" value={form.status} onChange={e=>setForm({...form,status:e.target.value})}><option value="">Tất cả</option>{['QUEUED','PROCESSING','COMPLETED','FAILED','CANCELLED','TIMED_OUT'].map(status=><option key={status}>{status}</option>)}</select></label>
   <InkButton variant="outline" type="submit" disabled={pending||state.loading}>Lọc lượt inference</InkButton>
  </form>
  {state.loading&&!state.data?<LoadingState/>:state.error?<ErrorState title="Không tải được lượt inference" error={state.error} onRetry={state.reload}/>:state.data?<>
   {!state.data.items.length?<p>Không có receipt trong trang đã lọc.</p>:<ul className="max-h-[32rem] space-y-3 overflow-y-auto" tabIndex={0} aria-label="Kết quả lượt inference">{state.data.items.map(job=><li key={job.id} className="space-y-2 break-all rounded border p-3">
    <p><strong>{job.status}</strong> · {job.feature} · {job.model} · Agent {job.agentId??'Chưa gắn'}</p><p className="font-mono text-xs">Job {job.id}</p>
    <p className="text-sm">Tạo {new Date(job.createdAt).toLocaleString('vi-VN')}{job.startedAt?' · Bắt đầu '+new Date(job.startedAt).toLocaleString('vi-VN'):''}{job.completedAt?' · Kết thúc '+new Date(job.completedAt).toLocaleString('vi-VN'):''}</p>
    {job.errorCode&&<p>{job.errorCode}</p>}
    <JobControls job={job} version={version} pending={pending||state.loading} change={change}/>
   </li>)}</ul>}
   <div className="flex flex-wrap gap-2"><InkButton variant="outline" disabled={pending||state.loading||filters.offset===0} onClick={()=>setFilters({...filters,offset:Math.max(0,filters.offset-30)})}>Trang trước</InkButton><InkButton variant="outline" disabled={pending||state.loading||state.data.nextOffset===null} onClick={()=>{const offset=state.data?.nextOffset;if(offset!==null&&offset!==undefined)setFilters({...filters,offset});}}>Trang tiếp</InkButton><InkButton variant="outline" disabled={pending||state.loading} onClick={state.reload}>Cập nhật lượt inference</InkButton></div>
  </>:null}
  {error?<ErrorState title="Không xác nhận được thao tác job; cập nhật trạng thái trước khi thử lại" error={error} onRetry={()=>{state.reload();onChanged();}}/>:null}
 </section>;
}
function JobControls({job,version,pending,change}:{job:Job;version:number;pending:boolean;change:(action:()=>Promise<unknown>)=>Promise<void>}){
 const [priority,setPriority]=useState<number|null>(null),[stopped,setStopped]=useState(false);
 return <div className="flex flex-wrap items-end gap-2">
  {['QUEUED','PROCESSING'].includes(job.status)&&<InkButton variant="outline" disabled={pending} onClick={()=>void change(()=>cancelLocalAi(job.id,version))}>Hủy lượt {job.id}</InkButton>}
  {job.status==='QUEUED'&&<><label className="grid gap-1 text-sm">Ưu tiên job {job.id}<input type="number" min={0} max={10} className="min-h-11 w-24 rounded border p-2" value={priority??job.priority} onChange={e=>setPriority(Number(e.target.value))}/></label><InkButton variant="outline" disabled={pending||priority===null||!Number.isInteger(priority)||priority<0||priority>10} onClick={()=>void change(async()=>{await prioritizeLocalAi(job.id,version,priority!);setPriority(null);})}>Lưu ưu tiên {job.id}</InkButton></>}
  {job.capacityHeld&&['FAILED','CANCELLED','TIMED_OUT'].includes(job.status)&&<><label className="text-sm"><input type="checkbox" checked={stopped} onChange={e=>setStopped(e.target.checked)}/> Đã xác minh provider của {job.id} thực sự dừng</label><InkButton variant="outline" disabled={pending||!stopped} onClick={()=>void change(async()=>{await releaseLocalAiHold(job.id,version);setStopped(false);})}>Giải phóng reservation {job.id}</InkButton></>}
 </div>;
}
