"use client";
import { useEffect,useState } from 'react';
import { getHealth } from '@/lib/api/admin';
/** Server truth, never a frontend environment flag or a fabricated successful result. */
export function AiSimulationNotice(){
 const [simulated,setSimulated]=useState(false);
 useEffect(()=>{const controller=new AbortController();void getHealth(controller.signal).then(h=>setSimulated(h.aiSimulation)).catch(()=>undefined);return()=>controller.abort();},[]);
 return simulated?<aside role="status" className="border-b-2 border-amber-700 bg-amber-100 px-4 py-2 text-center text-sm font-bold text-amber-950">MÔI TRƯỜNG KIỂM THỬ — AI MÔ PHỎNG. Kết quả không phải đánh giá hoặc inference AI thật.</aside>:null;
}
