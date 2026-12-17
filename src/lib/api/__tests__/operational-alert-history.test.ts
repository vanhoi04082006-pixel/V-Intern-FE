import { describe,expect,it } from 'vitest';
import { parseOperationalAlertHistory,parseOperationalAlertCurrent,parseOperationalAlertAcknowledgement } from '../operational-alert-history';
const id='10000000-0000-4000-8000-000000000001';
const monitor={enabled:true,sourceId:'api-1',running:false,lastScanAt:null,errorCode:null,intervalSeconds:30,staleAfterSeconds:90,scope:'One API source',externalDelivery:'not_configured'};
const row={id,sourceId:'api-1',policyVersion:'local-operations-v1',code:'HOST_RAM_LOW',state:'firing',severity:'warning',observedValue:1,threshold:1073741824,unit:'bytes',windowCode:'point_in_time',observedAt:'2026-12-07T10:00:00Z',acknowledgementCount:0};
describe('operational alert SQL contracts',()=>{
 it('parses actual event pagination without converting old events into current health',()=>{expect(parseOperationalAlertHistory({items:[row],total:64,page:3,pageSize:25,monitor})).toMatchObject({total:64,page:3,items:[{state:'firing',observedValue:1}]});});
 it('retains stale/failed source Unknown with null readings and the separately recorded state',()=>{expect(parseOperationalAlertCurrent({items:[{...row,eventId:id,recordedState:'firing',state:'unknown',observedValue:null,fresh:0,lastErrorCode:'OPERATIONAL_ALERT_SOURCE_UNAVAILABLE'}],total:1,page:1,pageSize:25,monitor})).toMatchObject({items:[{state:'unknown',recordedState:'firing',observedValue:null,fresh:false}]});});
 it('accepts only the exact acknowledgement intent and never a mismatched response or state mutation',()=>{const intent={requestId:id,eventId:'10000000-0000-4000-8000-000000000002',reason:'investigating' as const},response={...intent,changesState:false};expect(parseOperationalAlertAcknowledgement(response,intent)).toEqual(response);for(const change of [{requestId:intent.eventId},{eventId:id},{reason:'maintenance'},{changesState:true}])expect(()=>parseOperationalAlertAcknowledgement({...response,...change},intent)).toThrow();});
 it('rejects malformed metrics, unknown codes, duplicate rows, inflated page payloads and contradictory stale health',()=>{
  const valid=()=>({items:[{...row}],total:1,page:1,pageSize:25,monitor});for(const change of [(r:ReturnType<typeof valid>)=>{r.items[0].observedValue=Infinity;},(r:ReturnType<typeof valid>)=>{r.items[0].code='FAKE';},(r:ReturnType<typeof valid>)=>{r.items.push({...row});},(r:ReturnType<typeof valid>)=>{r.total=-1;},(r:ReturnType<typeof valid>)=>{r.pageSize=101;}]){const value=valid();change(value);expect(()=>parseOperationalAlertHistory(value)).toThrow();}
  expect(()=>parseOperationalAlertCurrent({items:[{...row,eventId:id,recordedState:'firing',fresh:0,lastErrorCode:null}],total:1,page:1,pageSize:25,monitor})).toThrow();
 });
});
