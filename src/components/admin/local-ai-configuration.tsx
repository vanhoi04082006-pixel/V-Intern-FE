"use client";
import { useCallback,useState } from 'react';
import { getLocalAiPolicy,saveLocalAiPolicy,checkLocalAiPolicyModel,type LocalAiPolicy } from '@/lib/api/local-ai-policy';
import { useResource } from '@/lib/api/use-resource';
import { ErrorState,LoadingState } from '@/components/shared/data-state';
import { InkButton } from '@/ui-ux/components/notebook/reveal';
import { SketchCard } from '@/ui-ux/components/notebook/ui';

export function LocalAiConfiguration(){
 const state=useResource(useCallback((signal:AbortSignal)=>getLocalAiPolicy(signal),[]));
 const [draft,setDraft]=useState<LocalAiPolicy>(),[map,setMap]=useState<string>(),[pending,setPending]=useState(false),[error,setError]=useState<unknown>(),[saved,setSaved]=useState(false);
 const [checked,setChecked]=useState<Awaited<ReturnType<typeof checkLocalAiPolicyModel>>>();
 const d=state.data,p=draft??d?.policy;
 function change<K extends keyof LocalAiPolicy>(key:K,value:LocalAiPolicy[K]){if(p){setDraft({...p,[key]:value});setSaved(false);setChecked(undefined);}}
 async function checkModel(){if(!p)return;setPending(true);setError(undefined);setChecked(undefined);try{setChecked(await checkLocalAiPolicyModel({...p,modelMap:JSON.parse(map??JSON.stringify(p.modelMap)) as Record<string,string>}));}catch(e){setError(e);}finally{setPending(false);}}
 async function save(){if(!p)return;setPending(true);setError(undefined);setSaved(false);try{const modelMap=JSON.parse(map??JSON.stringify(p.modelMap)) as Record<string,string>;await saveLocalAiPolicy({...p,modelMap});setDraft(undefined);setMap(undefined);setSaved(true);state.reload();}catch(e){setError(e);}finally{setPending(false);}}
 return <SketchCard as="section" hover={false} className="space-y-4 p-5"><h2 className="text-base font-extrabold">Cấu hình Ollama cho lần khởi động kế tiếp</h2><p className="text-sm">Endpoint phải nằm trong danh sách cho phép của máy chủ. Lưu cấu hình không đổi provider đang chạy, không tải model và không chạy inference.</p>
 {state.loading&&!d?<LoadingState/>:state.error?<ErrorState title="Không đọc được cấu hình Ollama" error={state.error} onRetry={state.reload}/>:d&&p?<>
 <p>Provider đang chọn: <strong>{d.selectedProvider||'Chưa chọn'}</strong>. Phiên bản đang chạy: {d.activeVersion}; phiên bản lưu: {d.policy.version}.</p>
 {d.invalid&&<p role="alert">Cấu hình lưu không hợp lệ. AI không được dùng cấu hình này; hãy sửa và lưu lại.</p>}
 <div className="grid gap-4 sm:grid-cols-2">
 {(['endpoint','model'] as const).map(key=><label key={key} className="grid gap-1">{key==='endpoint'?'Địa chỉ Ollama':'Model mặc định'}<input className="rounded-xl border-2 border-[var(--ink)] bg-background p-2" value={p[key]} maxLength={key==='endpoint'?512:128} onChange={e=>change(key,e.target.value)} autoComplete="off"/></label>)}
 {([['timeoutMs','Timeout mỗi lần gọi (ms)',1000,180000],['contextTokens','Context tối đa (token)',512,131072],['maxOutputTokens','Output tối đa (token)',1,32768],['keepAliveSeconds','Giữ model trong bộ nhớ (giây)',0,600],['maxRetries','Số lần thử lại tối đa',0,3]] as const).map(([key,label,min,max])=><label key={key} className="grid gap-1">{label}<input className="rounded-xl border-2 border-[var(--ink)] bg-background p-2" type="number" min={min} max={max} value={p[key]} onChange={e=>change(key,Number(e.target.value))}/></label>)}
 </div>
 <label className="grid gap-1">Model theo Agent hoặc workload (JSON)<textarea className="min-h-32 rounded-xl border-2 border-[var(--ink)] bg-background p-2 font-mono text-sm" maxLength={16384} value={map??JSON.stringify(p.modelMap,null,2)} onChange={e=>{setMap(e.target.value);setSaved(false);}}/></label>
 <details><summary>Khóa Agent/workload được hỗ trợ</summary><p className="break-words text-sm">{d.modelKeys.join(', ')}</p></details>
 <p className="text-sm">Nhiều Agent có thể dùng chung một model. Khả năng JSON, ngữ cảnh và hình ảnh được kiểm tra khi gọi; lưu cấu hình chưa xác nhận chất lượng model. CV có chấm bố cục cần model hỗ trợ hình ảnh và bộ chuyển PDF trên server.</p>
 <InkButton variant="outline" disabled={pending||state.loading} onClick={()=>void save()}>{pending?'Đang lưu…':'Lưu cấu hình cho lần khởi động kế tiếp'}</InkButton>
 <InkButton className="ml-2" variant="outline" disabled={pending||state.loading} onClick={()=>void checkModel()}>Kiểm tra model mặc định, không inference</InkButton>
 {checked&&<p role="status">Model {checked.model}: local · {checked.capabilities.join(', ')}. {checked.documentImages?'Có hỗ trợ hình ảnh.':'Không hỗ trợ chấm bố cục PDF.'} Chưa kiểm chứng chất lượng hoặc tốc độ inference.</p>}
 {saved&&<p role="status">Đã lưu. Cần khởi động lại Backend có AI_PROVIDER=ollama để áp dụng; chưa xác minh inference trên phần cứng thật.</p>}
 </>:null}
 {error?<ErrorState title="Không xác nhận được cấu hình hoặc model Ollama" error={error}/>:null}
 </SketchCard>;
}
