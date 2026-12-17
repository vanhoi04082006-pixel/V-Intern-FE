"use client";
import { useEffect, useRef } from 'react';
import type { MeetingQuestion } from './interview-meeting';
export interface MeetingMessage { id: string; from: 'ai' | 'me'; text: string; questionId?: string | null }
export function MeetingConversation({ messages, question, interim }: { messages: MeetingMessage[]; question: MeetingQuestion | null; interim: string }) {
  const log = useRef<HTMLDivElement | null>(null);
  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; }, [messages.length, question?.id, interim]);
  const hasQuestion = !!question && messages.some(message => message.from === 'ai' && message.text === question.text);
  return <section aria-label="Bản hội thoại" className="min-h-0 space-y-3">
    <h3 className="font-bold">Bản hội thoại</h3>
    <div ref={log} className="max-h-80 space-y-3 overflow-y-auto pr-1 [scrollbar-width:thin] xl:max-h-96">
      {messages.map(message => <div key={message.id} className={`max-w-[95%] rounded-xl border p-3 text-sm ${message.from === 'me' ? 'ml-auto border-[var(--royal)] bg-[var(--paper-raised)]' : 'mr-auto border-[var(--ink)] bg-[var(--paper)]'}`}>
        <p className="mb-1 text-xs font-bold text-[var(--ink-soft)]">{message.from === 'ai' ? 'Người phỏng vấn AI' : 'Bạn · Đã gửi'}</p>
        <p className="whitespace-pre-wrap break-words">{message.text}</p>
      </div>)}
      {question && !hasQuestion && <div className="rounded-xl border border-[var(--ink)] bg-[var(--paper)] p-3 text-sm"><p className="mb-1 text-xs font-bold text-[var(--ink-soft)]">Người phỏng vấn AI</p><p className="whitespace-pre-wrap break-words">{question.text}</p></div>}
      {!messages.length && !question && <p className="text-sm text-[var(--ink-soft)]">Câu hỏi và câu trả lời đã gửi sẽ xuất hiện tại đây.</p>}
      {interim && <div role="status" className="ml-auto rounded-xl border border-dashed border-[var(--royal)] p-3 text-sm"><p className="text-xs font-bold">Bạn · Đang nhận dạng, chưa gửi</p><p className="whitespace-pre-wrap break-words">{interim}</p></div>}
    </div>
  </section>;
}
