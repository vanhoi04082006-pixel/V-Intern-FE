import {expect,it} from 'vitest';
import {parseLocalAi} from '../local-ai';
const host={ramTotalBytes:100,ramFreeBytes:50,apiRssBytes:20,http:{activeRequests:0,requestsPerSecondSinceStart:0,p95Ms:null}};
it('preserves missing GPU telemetry as unknown for earlier API responses',()=>{
 const parsed=parseLocalAi({enabled:false,runtime:'not_selected',host});
 expect(parsed.host.gpu).toBeNull();expect(parsed.host.vramUsedBytes).toBeNull();
});
it('parses measured connections and the bounded per-process activity definition',()=>{
 const onlineUsers={estimate:2,trackedLowerBound:2,saturated:false,scope:'api_process',windowMs:300000,observedForMs:1000};
 const parsed=parseLocalAi({enabled:false,runtime:'not_selected',host:{...host,http:{...host.http,activeConnections:3,onlineUsers}}});
 expect(parsed.host.activeConnections).toBe(3);expect(parsed.host.onlineActivity).toEqual(onlineUsers);
});
it('keeps unknown connections/activity unknown and refuses inconsistent complete estimates',()=>{
 expect(parseLocalAi({enabled:false,runtime:'not_selected',host}).host.activeConnections).toBeNull();
 expect(parseLocalAi({enabled:false,runtime:'not_selected',host}).host.onlineActivity).toBeNull();
 const onlineUsers={estimate:2,trackedLowerBound:1,saturated:true,scope:'api_process',windowMs:300000,observedForMs:1000};
 expect(()=>parseLocalAi({enabled:false,runtime:'not_selected',host:{...host,http:{...host.http,onlineUsers}}})).toThrow();
});
it('preserves measured HTTP percentiles and failure rate without inventing absent samples',()=>{
 const parsed=parseLocalAi({enabled:false,runtime:'not_selected',host:{...host,http:{...host.http,p50Ms:5,p99Ms:50,errorRate:.25}}});
 expect(parsed.host).toMatchObject({p50Ms:5,p99Ms:50,httpErrorRate:.25});
 expect(parseLocalAi({enabled:false,runtime:'not_selected',host}).host.httpErrorRate).toBeNull();
 expect(()=>parseLocalAi({enabled:false,runtime:'not_selected',host:{...host,http:{...host.http,errorRate:2}}})).toThrow();
});
it('parses measured GPU source, timestamp and totals',()=>{
 const gpu={status:'available',source:'nvidia-smi',sampledAt:'2026-12-05T10:00:00Z',errorCode:null};
 const parsed=parseLocalAi({enabled:false,runtime:'not_selected',host:{...host,gpuPercent:12.5,vramUsedBytes:1048576,vramTotalBytes:8388608,gpu}});
 expect(parsed.host.gpu).toEqual(gpu);expect(parsed.host.vramUsedBytes).toBe(1048576);
});
it('rejects unsupported telemetry status rather than inferring availability',()=>{
 expect(()=>parseLocalAi({enabled:false,runtime:'not_selected',host:{...host,gpu:{status:'invented',source:null,sampledAt:null,errorCode:null}}})).toThrow();
});
