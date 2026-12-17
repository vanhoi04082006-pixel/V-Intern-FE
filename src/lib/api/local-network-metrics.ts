import {invalid,nullable,number,oneOf,record,string} from './parse';
export function parseLocalNetwork(value:unknown){
 if(value==null)return null;const raw=record(value),count=(value:unknown)=>nullable(value,value=>{const n=number(value);return Number.isSafeInteger(n)&&n>=0?n:invalid();});
 const rate=(value:unknown)=>nullable(value,value=>{const n=number(value);return n>=0?n:invalid();});
 const result={status:oneOf(raw.status,['available','not_configured','unavailable'] as const),source:nullable(raw.source,value=>oneOf(value,['windows-ip-statistics'] as const)),sampledAt:nullable(raw.sampledAt,string),
  receivedBytes:count(raw.receivedBytes),sentBytes:count(raw.sentBytes),interfaceCount:count(raw.interfaceCount),receiveBytesPerSecond:rate(raw.receiveBytesPerSecond),sendBytesPerSecond:rate(raw.sendBytesPerSecond),intervalMs:rate(raw.intervalMs),
  errorCode:nullable(raw.errorCode,value=>oneOf(value,['INVALID_CONFIGURATION','SOURCE_UNAVAILABLE','INVALID_SAMPLE','NO_INTERFACES'] as const))};
 const counters=[result.receivedBytes,result.sentBytes,result.interfaceCount],rates=[result.receiveBytesPerSecond,result.sendBytesPerSecond,result.intervalMs];
 if(result.status==='available'){
  if(result.source===null||result.errorCode!==null||!result.sampledAt||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(result.sampledAt)||!Number.isFinite(Date.parse(result.sampledAt))||counters.some(value=>value===null)||(result.interfaceCount??0)<1||(result.interfaceCount??0)>128)invalid();
  if(rates.some(value=>value!==null)&&(rates.some(value=>value===null)||(result.intervalMs??0)<1||(result.intervalMs??0)>60000))invalid();
 }else if(counters.some(value=>value!==null)||rates.some(value=>value!==null)||result.sampledAt!==null||(result.status==='not_configured'?(result.source!==null||result.errorCode!==null):(result.source===null||result.errorCode===null)))invalid();
 return result;
}
