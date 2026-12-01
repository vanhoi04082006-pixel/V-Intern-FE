import { expect,it } from 'vitest';
import { parseAiOperations } from '../ai-operations';
it('distinguishes configured credentials from verified capability and preserves unknown usage',()=>{
 const result=parseAiOperations({windowDays:7,provider:{configured:true,credentialsPresent:true,name:'gemini',capabilityStatus:'not_runtime_verified'},executionMode:'off',runs:{requests:2,succeeded:1,failed:1},agents:{active:null,queued:null,staleLeases:null},latency:{p95Ms:null},budget:{status:'disabled'},streaming:false});
 expect(result.provider.capabilityStatus).toBe('not_runtime_verified');expect(result.unknownReservations).toBeNull();
});
