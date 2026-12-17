import { fireEvent,render,screen,waitFor } from '@testing-library/react';
import { beforeEach,expect,it,vi } from 'vitest';
import { LocalAiConfiguration } from '../local-ai-configuration';
const api=vi.hoisted(()=>({getLocalAiPolicy:vi.fn(),saveLocalAiPolicy:vi.fn(),checkLocalAiPolicyModel:vi.fn()}));
vi.mock('@/lib/api/local-ai-policy',()=>api);
const policy={version:0,endpoint:'http://127.0.0.1:11434',model:'synthetic:local',modelMap:{},timeoutMs:30000,contextTokens:8192,maxOutputTokens:1024,keepAliveSeconds:0,maxRetries:0};
beforeEach(()=>{vi.clearAllMocks();api.getLocalAiPolicy.mockResolvedValue({policy,activeVersion:0,selectedProvider:'mock',invalid:false,modelKeys:['cv-analyst']});});
it('saves a versioned model map and explicitly requires restart without claiming inference',async()=>{
 api.saveLocalAiPolicy.mockResolvedValue({policy:{...policy,version:1},appliesAfterRestart:true});
 render(<LocalAiConfiguration/>);const model=await screen.findByRole('textbox',{name:'Model mặc định'});fireEvent.change(model,{target:{value:'shared:local'}});fireEvent.change(screen.getByRole('textbox',{name:'Model theo Agent hoặc workload (JSON)'}),{target:{value:'{"cv-analyst":"shared:local"}'}});fireEvent.click(screen.getByRole('button',{name:'Lưu cấu hình cho lần khởi động kế tiếp'}));
 await waitFor(()=>expect(api.saveLocalAiPolicy).toHaveBeenCalledWith({...policy,model:'shared:local',modelMap:{'cv-analyst':'shared:local'}}));expect(await screen.findByText(/Đã lưu\. Cần khởi động lại Backend/)).toBeInTheDocument();expect(api.checkLocalAiPolicyModel).not.toHaveBeenCalled();
});
it('shows a failed model connectivity check without reporting model readiness',async()=>{
 api.checkLocalAiPolicyModel.mockRejectedValue(new Error('Synthetic connection unavailable'));render(<LocalAiConfiguration/>);await screen.findByRole('textbox',{name:'Model mặc định'});fireEvent.click(screen.getByRole('button',{name:'Kiểm tra model mặc định, không inference'}));expect(await screen.findByText('Không xác nhận được cấu hình hoặc model Ollama')).toBeInTheDocument();expect(screen.queryByText(/Model synthetic:local: local/)).not.toBeInTheDocument();
});
