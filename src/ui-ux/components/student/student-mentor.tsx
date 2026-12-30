"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { archiveConversation, createConversation, getConversation, listConversations, sendMentorMessage } from "@/ui-ux/lib/api/mentor";
import { SystemIcon } from "@/ui-ux/components/icons/system-icons";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import { PencilLines, SectionError } from "@/ui-ux/components/staff/staff-kit";
import { useApi } from "@/ui-ux/lib/use-api";
import type { MentorConversation, MentorMessage } from "@/ui-ux/lib/types";
import { cn } from "@/ui-ux/lib/utils";
import { shortTimeVN } from "./student-shared";

const prompts = ["Giúp mình chia nhỏ yêu cầu của nhiệm vụ", "Mình nên kiểm thử những trường hợp nào?", "Giải thích lỗi trong đoạn mã của mình"];

export default function StudentMentor() {
  const conversations = useApi(listConversations);
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<"open" | "archived">("open");
  const [showHistory, setShowHistory] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [creating, setCreating] = useState(false);
  const [local, setLocal] = useState<MentorConversation | null>(null);
  const [notice, setNotice] = useState<{ kind: "error" | "success"; message: string } | null>(null);
  const pending = useRef(false);
  const log = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const items = conversations.data ?? [];
  const chosen = selected ?? items.find(item => !item.archived)?.id ?? items[0]?.id ?? null;
  const detail = useApi(() => chosen ? getConversation(chosen) : Promise.resolve(null), [chosen]);
  const active = local?.id === chosen ? local : detail.data;

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight, behavior: "smooth" });
  }, [chosen, active?.messages.length, sending]);

  async function create() {
    if (pending.current) return;
    pending.current = true;
    setCreating(true);
    setNotice(null);
    try {
      const conversation = await createConversation("Hỏi về dự án thực tập");
      setLocal(conversation);
      setSelected(conversation.id);
      setTab("open");
      setShowHistory(false);
      setInput("");
      conversations.reload();
      toast.success("Đã tạo cuộc trò chuyện mới.");
    } catch {
      setNotice({ kind: "error", message: "Chưa tạo được cuộc trò chuyện. Hãy thử lại." });
      toast.error("Chưa tạo được cuộc trò chuyện.");
    } finally { pending.current = false; setCreating(false); }
  }

  async function send() {
    const text = input.trim();
    if (!text || !active || active.archived || pending.current) return;
    const previous = active;
    const message: MentorMessage = { id: crypto.randomUUID(), from: "me", text, at: new Date().toISOString() };
    pending.current = true;
    setSending(true);
    setNotice(null);
    setLocal({ ...active, messages: [...active.messages, message] });
    setInput("");
    try {
      const result = await sendMentorMessage(active.id, text);
      const unique = new Map([...previous.messages, ...result.conversation.messages].map(item => [item.id, item]));
      setLocal({ ...result.conversation, messages: [...unique.values()] });
      setNotice({ kind: "success", message: "Câu hỏi và câu trả lời đã được lưu." });
    } catch {
      const saved = await getConversation(previous.id).catch(() => null);
      if (saved) {
        setLocal(saved);
        const priorIds = new Set(previous.messages.map(item => item.id));
        const recorded = saved.messages.some(item => item.from === "me" && item.text === text && !priorIds.has(item.id));
        if (recorded) {
          setNotice({ kind: "error", message: "Câu hỏi đã lưu. Trợ lý chưa trả lời được, bạn có thể tải lại hội thoại để xem cập nhật." });
          toast.info("Câu hỏi đã lưu. Trợ lý chưa trả lời được.");
        } else {
          setInput(text);
          setNotice({ kind: "error", message: "Câu hỏi chưa được lưu. Bạn có thể thử gửi lại." });
          toast.error("Câu hỏi chưa được gửi.");
        }
      } else {
        setNotice({ kind: "error", message: "Chưa xác nhận câu hỏi đã được lưu. Hãy tải lại hội thoại để kiểm tra trước khi gửi lại." });
        toast.error("Chưa xác nhận được trạng thái câu hỏi.");
      }
    } finally { pending.current = false; setSending(false); }
  }

  async function archive() {
    if (!active || pending.current) return;
    pending.current = true;
    try {
      const result = await archiveConversation(active.id);
      setLocal(result);
      conversations.reload();
      toast.success("Đã lưu trữ cuộc trò chuyện.");
    } catch { toast.error("Chưa lưu trữ được cuộc trò chuyện. Hãy thử lại."); }
    finally { pending.current = false; }
  }

  function open(id: string) {
    if (sending) return;
    setSelected(id);
    setLocal(null);
    setInput("");
    setNotice(null);
    setShowHistory(false);
  }

  return <section className="mentor-workspace" aria-label="Trợ lý học tập">
    <header className="mentor-titlebar"><div className="flex items-center gap-3"><span className="mentor-avatar"><SystemIcon name="mentor" size={23} /></span><div><h1>Trợ lý học tập</h1><p>Trao đổi về nhiệm vụ và cách làm bài</p></div></div>
      <div className="flex flex-wrap items-center gap-2"><button type="button" className="focus-ink mentor-history-toggle" onClick={() => setShowHistory(value => !value)} aria-expanded={showHistory}>Hội thoại</button>
        <InkButton variant="outline" size="sm" onClick={() => void create()} disabled={sending || creating}>{creating ? "Đang tạo…" : "Cuộc trò chuyện mới"}</InkButton></div>
    </header>
    <div className={cn("mentor-layout", showHistory && "mentor-history-open")}>
      <aside className="mentor-history" aria-label="Lịch sử hội thoại">
        <div className="mentor-history-tabs" role="tablist" aria-label="Lọc hội thoại theo trạng thái">{(["open", "archived"] as const).map(value => <button type="button" role="tab" aria-selected={tab === value} key={value} onClick={() => setTab(value)} className="focus-ink">{value === "open" ? "Gần đây" : "Đã lưu trữ"}</button>)}</div>
        {conversations.error ? <SectionError message={conversations.error} onRetry={conversations.reload} /> : conversations.loading ? <PencilLines rows={3} /> : <ul>{items.filter(item => tab === "archived" ? item.archived : !item.archived).map(item => <li key={item.id}><button type="button" disabled={sending} className="focus-ink" aria-current={chosen === item.id ? "true" : undefined} onClick={() => open(item.id)}><SystemIcon name="chat" size={17} /><span>{item.title}</span></button></li>)}</ul>}
        {!conversations.loading && !items.length && <p className="p-4 text-sm text-[var(--ink-soft)]">Các cuộc trò chuyện sẽ được lưu ở đây.</p>}
      </aside>
      <div className="mentor-main">
        {active && <div className="mentor-conversation-bar"><p>{active.title}</p><div className="flex items-center gap-3"><button type="button" className="focus-ink" disabled={sending} onClick={() => { setLocal(null); detail.reload(); toast.info("Đang tải lại hội thoại."); }}>Tải lại</button>{!active.archived && <button type="button" className="focus-ink" disabled={sending} onClick={() => void archive()}>Lưu trữ</button>}</div></div>}
        <div ref={log} className="mentor-messages focus-ink" role="log" tabIndex={0} aria-label="Nội dung hội thoại với trợ lý ảo" aria-busy={sending}>
          {detail.error && !active ? <SectionError message={detail.error} onRetry={detail.reload} /> : (conversations.loading || (detail.loading && chosen)) && !active ? <PencilLines rows={4} /> : !active?.messages.length ? <div className="mentor-welcome"><span className="mentor-welcome-mark"><SystemIcon name="mentor" size={34} /></span><h2>Bạn đang vướng ở bước nào?</h2><p>Mô tả yêu cầu, mã nhiệm vụ hoặc lỗi bạn đã gặp để cùng tìm cách xử lý.</p>
            {active && <div className="mentor-suggestions">{prompts.map(prompt => <button key={prompt} type="button" className="focus-ink" onClick={() => { setInput(prompt); composer.current?.focus(); }}>{prompt}</button>)}</div>}
            {!active && <InkButton variant="royal" disabled={creating} onClick={() => void create()}>Bắt đầu cuộc trò chuyện</InkButton>}
          </div> : active.messages.map(message => <ChatMessage key={message.id} message={message} />)}
          {sending && <div role="status" className="mentor-thinking"><span className="spinner-ink" />Trợ lý đang trả lời…</div>}
        </div>
        <div className="mentor-composer-area">
          {notice && <p role={notice.kind === "error" ? "alert" : "status"} className={cn("mentor-notice", notice.kind === "error" && "text-[var(--danger)]")}>{notice.message}</p>}
          {active?.archived ? <p className="py-4 text-center text-sm text-[var(--ink-soft)]">Cuộc trò chuyện đã lưu trữ. Chọn Cuộc trò chuyện mới để tiếp tục.</p> : <form className="mentor-composer" onSubmit={event => { event.preventDefault(); void send(); }}>
            <textarea ref={composer} aria-label="Nhập câu hỏi cho trợ lý ảo" value={input} maxLength={8000} disabled={!active || sending} rows={2} placeholder="Nhập câu hỏi, dán đoạn mã hoặc mô tả lỗi…" onChange={event => setInput(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(); } }} />
            <button type="submit" aria-label="Gửi tin nhắn cho trợ lý ảo" className="mentor-send focus-ink" disabled={!active || !input.trim() || sending}><SystemIcon name="chat" size={20} /><span>Gửi</span></button>
          </form>}
          <p className="mentor-composer-hint">Enter để gửi · Shift + Enter để xuống dòng</p>
        </div>
      </div>
    </div>
  </section>;
}

function ChatMessage({ message }: { message: MentorMessage }) {
  const mine = message.from === "me";
  async function copy() {
    try { await navigator.clipboard.writeText(message.text); toast.success("Đã sao chép nội dung."); }
    catch { toast.error("Chưa sao chép được. Bạn có thể chọn phần chữ cần dùng."); }
  }
  return <article className={cn("mentor-message", mine && "mentor-message-user")}>
    {!mine && <span className="mentor-avatar"><SystemIcon name="mentor" size={18} /></span>}
    <div><p className="mentor-message-text">{message.text}</p><div className="mentor-message-meta"><span>{mine ? "Bạn" : "Trợ lý"} · {shortTimeVN(message.at)}</span><button type="button" className="focus-ink" onClick={() => void copy()} aria-label={`Sao chép ${mine ? "câu hỏi" : "câu trả lời"}`}>Sao chép</button></div></div>
  </article>;
}
