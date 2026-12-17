import { invalid,nullable,number,oneOf,record } from './parse';
import {parseLocalNetwork} from './local-network-metrics';
const count=(value:unknown)=>nullable(value,value=>{const n=number(value);return Number.isSafeInteger(n)&&n>=0?n:invalid();});
export function parseLocalResources(host:Record<string,unknown>){
 const rawPool=host.sqlPool==null?null:record(host.sqlPool),rawDisk=host.disk==null?null:record(host.disk);
 const sqlPool=rawPool?{status:oneOf(rawPool.status,['available','unavailable'] as const),source:oneOf(rawPool.source,['mssql-primary-pool'] as const),size:count(rawPool.size),idle:count(rawPool.idle),borrowed:count(rawPool.borrowed),pendingAcquires:count(rawPool.pendingAcquires)}:null;
 if(sqlPool){const values=[sqlPool.size,sqlPool.idle,sqlPool.borrowed,sqlPool.pendingAcquires];if(sqlPool.status==='unavailable'?values.some(value=>value!==null):values.some(value=>value===null)||(sqlPool.idle??0)+(sqlPool.borrowed??0)>(sqlPool.size??0))invalid();}
 const disk=rawDisk?{status:oneOf(rawDisk.status,['available','unavailable'] as const),source:oneOf(rawDisk.source,['project-filesystem'] as const),totalBytes:count(rawDisk.totalBytes),freeBytes:count(rawDisk.freeBytes),availableBytes:count(rawDisk.availableBytes)}:null;
 if(disk){const values=[disk.totalBytes,disk.freeBytes,disk.availableBytes];if(disk.status==='unavailable'?values.some(value=>value!==null):values.some(value=>value===null)||(disk.availableBytes??0)>(disk.freeBytes??0)||(disk.freeBytes??0)>(disk.totalBytes??0))invalid();}
 return {sqlPool,disk,network:parseLocalNetwork(host.network)};
}
