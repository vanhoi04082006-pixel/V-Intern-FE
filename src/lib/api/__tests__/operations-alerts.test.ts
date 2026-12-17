import {expect,it} from 'vitest';
import {parseOperationsAlerts} from '../operations-alerts';
const alertFixture=()=>({policyVersion:'local-operations-v1',scope:'api_process_snapshot',observedAt:'2026-12-06T00:00:00Z',checks:[
 {code:'HOST_RAM_LOW',state:'firing',severity:'warning',observedValue:536870912,threshold:1073741824,unit:'bytes',window:'point_in_time'},
 {code:'PROJECT_DISK_LOW',state:'clear',severity:'warning',observedValue:3221225472,threshold:2147483648,unit:'bytes',window:'point_in_time'},
 {code:'SQL_POOL_WAITERS',state:'clear',severity:'warning',observedValue:0,threshold:0,unit:'acquisitions',window:'point_in_time'},
 {code:'HTTP_SERVER_FAILURES',state:'unknown',severity:'warning',observedValue:null,threshold:.05,unit:'fraction',window:'since_process_start'},
 {code:'LOCAL_AI_UNAVAILABLE',state:'not_applicable',severity:'critical',observedValue:null,threshold:1,unit:'availability',window:'runtime_probe'},
]});
it('parses all measured checks and preserves unknown and not-applicable states',()=>{
 expect(parseOperationsAlerts(alertFixture())).toEqual(alertFixture());expect(parseOperationsAlerts(undefined)).toBeNull();
});
it('refuses missing or duplicate checks, unrecognized policy and malformed timestamps',()=>{
 const sample=alertFixture();
 for(const raw of [{...sample,checks:sample.checks.slice(1)},{...sample,checks:[...sample.checks.slice(1),sample.checks[1]]},{...sample,policyVersion:'future'},{...sample,observedAt:'not a time'}])expect(()=>parseOperationsAlerts(raw)).toThrow();
});
it('refuses fake readings in unknown states and invalid counts',()=>{
 for(const patch of [{observedValue:-1},{observedValue:Infinity},{observedValue:null},{state:'unknown',observedValue:0},{state:'not_applicable',observedValue:null},{state:'clear'},{threshold:0},{unit:'fraction'},{observedValue:.5},{window:'since_process_start'}]){
  const sample=alertFixture();sample.checks[0]={...sample.checks[0],...patch};expect(()=>parseOperationsAlerts(sample)).toThrow();
 }
});
