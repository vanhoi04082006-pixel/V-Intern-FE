import { useEffect } from 'react';
import { act,render,screen } from '@testing-library/react';
import { afterEach,expect,it,vi } from 'vitest';
import { useResource } from '../use-resource';

afterEach(()=>vi.useRealTimers());
it('keeps child polling alive while the parent renders more frequently than the poll interval',async()=>{
 vi.useFakeTimers();const load=vi.fn<() => Promise<string>>().mockResolvedValue('SQL state');
 function Child({parentVersion}:{parentVersion:number}){
  const resource=useResource(load);
  useEffect(()=>{const timer=setInterval(resource.reload,1000);return()=>clearInterval(timer);},[resource.reload]);
  return <div>{parentVersion} {resource.data}</div>;
 }
 const view=render(<Child parentVersion={0}/>);await act(async()=>{await Promise.resolve();});
 expect(screen.getByText(/SQL state/)).toBeInTheDocument();
 for(let step=1;step<=6;step++){
  await act(async()=>{await vi.advanceTimersByTimeAsync(500);});view.rerender(<Child parentVersion={step}/>);
 }
 expect(load).toHaveBeenCalledTimes(4);
});
