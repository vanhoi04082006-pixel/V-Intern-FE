import { expect, it, vi } from 'vitest';
import { getCodeReviewHistory, parseCodeReviewHistory } from './code-review-history';
const request=vi.hoisted(()=>vi.fn());
vi.mock('./client',()=>({request}));
const data={submissionId:'submission',page:3,pageSize:25,total:63,scope:'Persisted SQL metadata only',items:[{
 id:'review',submissionId:'submission',headSha:'a'.repeat(40),status:'failed',errorCode:'AI_PROVIDER_TIMEOUT',aiRunId:null,
 model:null,provider:null,rubricVersion:'task-review-v1',promptVersion:'code-review-v5',createdAt:'2026-12-04T00:00:00Z',completedAt:null,
}]};
it('retains real page counts and nullable observed metadata without fabricating model/attempt/duration',()=>{
 const parsed=parseCodeReviewHistory(data);expect(parsed).toMatchObject({page:3,total:63,items:[{model:null,aiRunId:null,completedAt:null}]});
 expect(parsed.items[0]).not.toHaveProperty('retryCount');
 for(const change of [{total:-1},{page:0},{items:[{...data.items[0],createdAt:'unknown'}]},{items:[{...data.items[0],status:'invented'}]}])expect(()=>parseCodeReviewHistory({...data,...change})).toThrow();
});
it('encodes submission and binds explicit Backend page/status with cancellation signal',async()=>{
 const signal=new AbortController().signal;request.mockResolvedValueOnce(parseCodeReviewHistory(data));
 await getCodeReviewHistory('unsafe/id',3,'failed',signal);
 expect(request).toHaveBeenCalledWith('/submissions/unsafe%2Fid/code-reviews/history?page=3&pageSize=25&status=failed',expect.any(Function),{signal});
});
