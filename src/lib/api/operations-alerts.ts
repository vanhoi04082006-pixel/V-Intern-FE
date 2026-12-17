import {array,invalid,nullable,number,oneOf,record,string} from './parse';
const codes=['HOST_RAM_LOW','PROJECT_DISK_LOW','SQL_POOL_WAITERS','HTTP_SERVER_FAILURES','LOCAL_AI_UNAVAILABLE'] as const;
const policies={
 HOST_RAM_LOW:{threshold:1073741824,unit:'bytes',window:'point_in_time'},
 PROJECT_DISK_LOW:{threshold:2147483648,unit:'bytes',window:'point_in_time'},
 SQL_POOL_WAITERS:{threshold:0,unit:'acquisitions',window:'point_in_time'},
 HTTP_SERVER_FAILURES:{threshold:.05,unit:'fraction',window:'since_process_start'},
 LOCAL_AI_UNAVAILABLE:{threshold:1,unit:'availability',window:'runtime_probe'},
} as const;
export function parseOperationsAlerts(raw:unknown){
 if(raw==null)return null;
 const value=record(raw),observedAt=string(value.observedAt);
 if(!Number.isFinite(Date.parse(observedAt)))invalid();
 const checks=array(value.checks,raw=>{
  const row=record(raw),code=oneOf(row.code,codes),state=oneOf(row.state,['firing','clear','unknown','not_applicable'] as const);
  const observedValue=nullable(row.observedValue,number),threshold=nullable(row.threshold,number);
  if(observedValue!==null&&observedValue<0||threshold!==null&&threshold<0)invalid();
  if((state==='unknown'||state==='not_applicable')?observedValue!==null:observedValue===null)invalid();
  if(state==='not_applicable'&&code!=='LOCAL_AI_UNAVAILABLE')invalid();
  const policy=policies[code],severity=oneOf(row.severity,['warning','critical'] as const),unit=oneOf(row.unit,['bytes','acquisitions','fraction','availability'] as const),window=oneOf(row.window,['point_in_time','since_process_start','runtime_probe'] as const);
  if(threshold!==policy.threshold||unit!==policy.unit||window!==policy.window||severity!==(code==='LOCAL_AI_UNAVAILABLE'?'critical':'warning'))invalid();
  if(observedValue!==null){
   if((unit==='bytes'||unit==='acquisitions')&&!Number.isSafeInteger(observedValue)||unit==='fraction'&&observedValue>1||unit==='availability'&&observedValue!==0&&observedValue!==1)invalid();
   const firing=code==='SQL_POOL_WAITERS'?observedValue>0:code==='HTTP_SERVER_FAILURES'?observedValue>=.05:observedValue<policy.threshold;
   if(state!==(firing?'firing':'clear'))invalid();
  }
  return {code,state,severity,observedValue,threshold,unit,window};
 });
 if(checks.length!==codes.length||new Set(checks.map(row=>row.code)).size!==codes.length)invalid();
 return {policyVersion:oneOf(value.policyVersion,['local-operations-v1'] as const),scope:oneOf(value.scope,['api_process_snapshot'] as const),observedAt,checks};
}
