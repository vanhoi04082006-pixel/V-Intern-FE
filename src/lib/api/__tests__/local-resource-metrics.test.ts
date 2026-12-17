import {expect,it} from 'vitest';
import {parseLocalResources} from '../local-resource-metrics';
it('parses real pool and filesystem sources with explicit units',()=>{
 const sqlPool={status:'available',source:'mssql-primary-pool',size:4,idle:1,borrowed:2,pendingAcquires:3},disk={status:'available',source:'project-filesystem',totalBytes:100,freeBytes:30,availableBytes:20};
 expect(parseLocalResources({sqlPool,disk})).toEqual({sqlPool,disk,network:null});
});
it('keeps absent or unavailable sources unknown instead of zero',()=>{
 expect(parseLocalResources({})).toEqual({sqlPool:null,disk:null,network:null});
 expect(parseLocalResources({disk:{status:'unavailable',source:'project-filesystem',totalBytes:null,freeBytes:null,availableBytes:null}}).disk?.availableBytes).toBeNull();
});
it('rejects impossible source relationships or fabricated unavailable values',()=>{
 for(const disk of [{status:'available',source:'project-filesystem',totalBytes:10,freeBytes:5,availableBytes:6},{status:'unavailable',source:'project-filesystem',totalBytes:0,freeBytes:0,availableBytes:0}])expect(()=>parseLocalResources({disk})).toThrow();
 expect(()=>parseLocalResources({sqlPool:{status:'available',source:'mssql-primary-pool',size:1,idle:1,borrowed:1,pendingAcquires:0}})).toThrow();
});
