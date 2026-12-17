import { expect,it } from 'vitest';
import { parseBackupHistory } from '../backup-operations';
const id='00000000-0000-4000-8000-000000000001';
export const backupHistoryFixture=()=>({items:[{id,sourceId:id,sourceLabel:'Synthetic SQL + CV',configurationHash:'a'.repeat(64),manifestHash:'b'.repeat(64),observedAt:'2026-12-06T00:00:00Z',health:'failed',integrity:'FAILED',bundleCreatedAt:null,ageMs:null,maxAgeMs:86400000,verifiedBytes:null,sqlArtifactIncluded:null,sqlRestore:'NOT VERIFIED',offHostCopy:'NOT VERIFIED',acknowledgementCount:0,alerts:[{code:'BACKUP_INTEGRITY_FAILED',severity:'error'}]}],total:76,page:1,pageSize:25,observedAt:'2026-12-06T00:01:00Z',monitor:{enabled:true,running:false,intervalSeconds:300,lastScanAt:'2026-12-06T00:00:00Z',errorCode:null,scope:'Artifact integrity only'}});
it('preserves actual counts, unknown measurements, source hashes and independent qualification gates',()=>{
  expect(parseBackupHistory(backupHistoryFixture())).toEqual(backupHistoryFixture());
});
it('rejects fabricated acceptance, malformed identities, unknown error codes and pagination',()=>{
  for(const patch of [{sqlRestore:'VERIFIED'},{offHostCopy:'VERIFIED'},{id:'fake'},{manifestHash:'fake'},{verifiedBytes:-1},{alerts:[{code:'PRIVATE_PATH',severity:'error'}]}]){
    const f=backupHistoryFixture();Object.assign(f.items[0],patch);expect(()=>parseBackupHistory(f)).toThrow();
  }
  expect(()=>parseBackupHistory({...backupHistoryFixture(),page:0})).toThrow();
});
