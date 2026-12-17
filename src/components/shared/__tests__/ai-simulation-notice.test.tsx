import { render,screen,waitFor } from '@testing-library/react';
import { expect,it,vi } from 'vitest';
import { AiSimulationNotice } from '../ai-simulation-notice';
const api=vi.hoisted(()=>({getHealth:vi.fn()}));vi.mock('@/lib/api/admin',()=>api);
it('labels mock results from backend truth',async()=>{api.getHealth.mockResolvedValue({aiSimulation:true});render(<AiSimulationNotice/>);expect(await screen.findByRole('status')).toHaveTextContent('AI MÔ PHỎNG');});
it('does not invent simulation from a failed health request',async()=>{api.getHealth.mockRejectedValue(new Error('offline'));render(<AiSimulationNotice/>);await waitFor(()=>expect(api.getHealth).toHaveBeenCalled());expect(screen.queryByRole('status')).not.toBeInTheDocument();});
