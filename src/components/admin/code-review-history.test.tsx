import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CodeReviewHistory } from './code-review-history';
const api=vi.hoisted(()=>({get:vi.fn()}));
vi.mock('@/lib/api/code-review-history',async original=>({...await original<typeof import('@/lib/api/code-review-history')>(),getCodeReviewHistory:api.get}));
const row={id:'review',submissionId:'submission',headSha:'a'.repeat(40),status:'failed',errorCode:'AI_PROVIDER_TIMEOUT',aiRunId:'ai-run',
 model:'fixture-model',provider:'mock',rubricVersion:'task-review-v1',promptVersion:'code-review-v5',createdAt:'2026-12-04T00:00:00Z',completedAt:null};
beforeEach(()=>{api.get.mockReset().mockImplementation(async(_id,page)=>({submissionId:'submission',page,pageSize:25,total:63,scope:'SQL metadata',items:[{...row,id:'review-'+page}]}));});
afterEach(()=>vi.useRealTimers());
it('loads Backend history pages and filters, showing real metadata and no fake progress',async()=>{
 render(<CodeReviewHistory submissionId="submission" onClose={()=>{}}/>);
 expect(await screen.findByText('review-1')).toBeInTheDocument();expect(screen.getByText(/63 bản ghi/)).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Lịch sử code review tiếp'}));expect(await screen.findByText('review-2')).toBeInTheDocument();
 fireEvent.change(screen.getByLabelText('Lọc trạng thái code review'),{target:{value:'failed'}});
 await waitFor(()=>expect(api.get).toHaveBeenLastCalledWith('submission',1,'failed',expect.any(AbortSignal)));
 expect(screen.getByText('ai-run')).toBeInTheDocument();expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
 expect(screen.queryByRole('button',{name:/retry|hủy/i})).not.toBeInTheDocument();
});
it('polls while mounted and stops on close/unmount',async()=>{
 vi.useFakeTimers();const close=vi.fn(),view=render(<CodeReviewHistory submissionId="submission" onClose={close}/>);
 await act(async()=>{await Promise.resolve();});const initial=api.get.mock.calls.length;
 await act(async()=>{vi.advanceTimersByTime(10000);await Promise.resolve();});expect(api.get.mock.calls.length).toBeGreaterThan(initial);
 fireEvent.click(screen.getByRole('button',{name:'Đóng lịch sử code review'}));expect(close).toHaveBeenCalledOnce();
 view.unmount();const count=api.get.mock.calls.length;await act(async()=>{vi.advanceTimersByTime(20000);});expect(api.get).toHaveBeenCalledTimes(count);
});
it('shows permission/API failure without displaying a zero total',async()=>{
 api.get.mockRejectedValueOnce(new Error('Forbidden'));render(<CodeReviewHistory submissionId="submission" onClose={()=>{}}/>);
 expect(await screen.findByText('Không đọc được lịch sử code review')).toBeInTheDocument();expect(screen.queryByText(/0 bản ghi/)).not.toBeInTheDocument();
});
