import {expect,it} from 'vitest';
import {parseLocalNetwork} from '../local-network-metrics';
const sample={status:'available',source:'windows-ip-statistics',sampledAt:'2026-12-05T15:00:00.000Z',receivedBytes:100,sentBytes:50,interfaceCount:1,receiveBytesPerSecond:null,sendBytesPerSecond:null,intervalMs:null,errorCode:null};
it('preserves actual zero counters and unknown first-sample rates without retaining private fields',()=>{
 const result=parseLocalNetwork({...sample,receivedBytes:0,privateInterface:'PRIVATE'});expect(result?.receivedBytes).toBe(0);expect(result?.receiveBytesPerSecond).toBeNull();expect(JSON.stringify(result)).not.toContain('PRIVATE');expect(parseLocalNetwork(undefined)).toBeNull();
});
it('requires complete measured rate windows and safe cumulative counters',()=>{
 expect(parseLocalNetwork({...sample,receiveBytesPerSecond:200,sendBytesPerSecond:100,intervalMs:5000})?.intervalMs).toBe(5000);
 for(const patch of [{receivedBytes:9007199254740992},{receiveBytesPerSecond:1},{intervalMs:0,receiveBytesPerSecond:1,sendBytesPerSecond:2},{interfaceCount:0},{sampledAt:'not-a-date'}])expect(()=>parseLocalNetwork({...sample,...patch})).toThrow();
});
it('rejects fabricated numbers for unavailable or unconfigured sources',()=>{
 const unknown={...sample,status:'unavailable',sampledAt:null,receivedBytes:null,sentBytes:null,interfaceCount:null,errorCode:'SOURCE_UNAVAILABLE'};
 expect(parseLocalNetwork(unknown)?.receivedBytes).toBeNull();expect(()=>parseLocalNetwork({...unknown,receivedBytes:0})).toThrow();expect(()=>parseLocalNetwork({...unknown,status:'not_configured'})).toThrow();
});
