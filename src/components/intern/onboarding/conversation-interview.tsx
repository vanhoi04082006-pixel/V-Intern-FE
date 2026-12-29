"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from 'next/link';
import {
  IconBot,
  IconRefreshCw,
  IconSend,
  IconUserRound,
} from "@/components/v-intern/icons";
import { Sparkles } from "@/components/animate-ui/icons/sparkles";
import { Spinner } from "@/components/product/primitives";
import {
  conversationNext,
  conversationView,
  conversationClarify,
  remainingSeconds,
  recruitmentApi,
} from "@/lib/api/recruitment";
import { errorMessage } from "@/lib/auth/api-client";
import { useRecruitmentFlow } from "./recruitment-provider";
import { NoteCard } from "@/components/workspace/notebook";
import { PaperclipDoodle, Tape } from "@/components/v-intern/doodles";

const phaseLabels: Record<string, string> = {
  introduction: "Làm quen",
  technical: "Chuyên môn",
  english: "Tiếng Anh",
  soft: "Kỹ năng giao tiếp",
};
export function ConversationInterview() {
  const {
    interview,
    busy,
    notice,
    saveAnswer,
    submit,
    reload,
    start,
    profile,
  } = useRecruitmentFlow();
  const sessionId = interview!.session.id;
  const [chat, setChat] =
    useState<Awaited<ReturnType<typeof conversationView>>>();
  const [elapsed, setElapsed] = useState(0);
  const [draft, setDraft] = useState(""),
    [working, setWorking] = useState(false),
    [error, setError] = useState("");
  const end = useRef<HTMLDivElement>(null),
    sending = useRef(false);
  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const data = await conversationView(sessionId, signal);
        if (!signal?.aborted) {
          setChat(data);
          setElapsed(0);
          setError("");
        }
      } catch (e) {
        if (!signal?.aborted) setError(errorMessage(e));
      }
    },
    [sessionId],
  );
  useEffect(() => {
    const c = new AbortController();
    void Promise.resolve().then(() => load(c.signal));
    return () => c.abort();
  }, [load]);
  useEffect(() => {
    if (chat?.currentQuestion?.status !== "generating") return;
    const c = new AbortController();
    const timer = setTimeout(() => void load(c.signal), 3000);
    return () => {
      clearTimeout(timer);
      c.abort();
    };
  }, [chat, load]);
  useEffect(() => {
    const start = performance.now();
    const timer = setInterval(
      () => setElapsed(performance.now() - start),
      1000,
    );
    return () => clearInterval(timer);
  }, [chat?.session.serverNow]);
  useEffect(() => {
    end.current?.scrollIntoView?.({ block: "nearest" });
  }, [chat?.messages.length]);
  const next = useCallback(async () => {
    if (sending.current) return;
    sending.current = true;
    setWorking(true);
    setError("");
    try {
      setChat(await conversationNext(sessionId));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      sending.current = false;
      setWorking(false);
    }
  }, [sessionId]);
  useEffect(() => {
    if (chat?.session.status !== 'in_progress' || chat.currentQuestion?.status !== 'not_started') return;
    let cancelled = false;
    void Promise.resolve().then(() => { if (!cancelled) void next(); });
    return () => { cancelled = true; };
  }, [chat?.session.status, chat?.currentQuestion?.id, chat?.currentQuestion?.status, next]);
  async function send(text: string) {
    if (sending.current || !chat?.currentQuestion || !text.trim()) return;
    sending.current = true;
    setWorking(true);
    setError("");
    try {
      const saved = chat.currentQuestion.kind === 'follow_up'
        ? (await recruitmentApi.saveFollowUp(sessionId, chat.currentQuestion.id, text)).saved
        : await saveAnswer(chat.currentQuestion.id, text);
      if (saved) {
        setDraft("");
        setChat(await conversationNext(sessionId));
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      sending.current = false;
      setWorking(false);
    }
  }
  async function clarify() {
    if (sending.current) return;
    sending.current = true;
    setWorking(true);
    setError("");
    try {
      setChat(await conversationClarify(sessionId));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      sending.current = false;
      setWorking(false);
    }
  }
  const active = chat?.session.status === "in_progress";
  const current = chat?.currentQuestion;
  const disabled = busy || working || !active || current?.status !== "ready";
  const remaining = chat ? remainingSeconds(chat.session, elapsed) : null;
  const expired = remaining === 0;
  return (
    <section className="sketch-card mx-auto max-w-4xl overflow-hidden">
      <header className="relative flex flex-wrap items-center gap-4 border-b border-border bg-background p-5">
        <Tape className="-top-3 right-8 z-20" rotate={3} />
        <span className="grid size-12 place-items-center rounded-panel bg-primary text-primary-foreground">
          <IconBot aria-hidden="true" />
        </span>
        <div className="flex-1">
          {/* v3: tem chương mono của bước phỏng vấn — nhãn mục lục phía trên
              tiêu đề (chế độ hội thoại 10 câu). */}
          <p className="eyebrow mb-1.5">PHỎNG VẤN</p>
          <h1 className="text-section font-bold text-foreground">
            Trò chuyện cùng người phỏng vấn ảo
          </h1>
          <p className="mt-1 text-body text-muted-foreground">
            {chat?.answeredCount ?? 0}/{interview!.session.questionCount} câu ·{" "}
            {current?.kind === 'follow_up' ? 'Câu hỏi phụ theo câu trả lời của bạn' : current ? phaseLabels[current.phase] : "Kết thúc hội thoại"}
          </p>
        </div>
        {active && (
          <div className="w-full space-y-1 text-caption text-muted-foreground sm:w-auto">
            {remaining !== null && <p>Thời gian còn lại: <span role="timer" aria-label="Thời gian còn lại" className="font-mono font-semibold tabular-nums text-foreground">{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}</span></p>}
            {chat?.session.expiresAt && <p>Hạn gửi: <span className="font-mono tabular-nums">{new Date(chat.session.expiresAt).toLocaleTimeString("vi-VN")}</span></p>}
          </div>
        )}
      </header>
      <div className="h-1 bg-muted">
        {/* v5 Mượt: thanh tiến độ rút mực từ 0 tới số câu đã trả lời (nb-fill). */}
        <div
          className="h-full origin-left bg-primary nb-fill"
          style={{
            transform: `scaleX(${(chat?.answeredCount ?? 0) / interview!.session.questionCount})`,
          }}
        />
      </div>
      {(notice || error) && (
        <p
          role="alert"
          className="m-4 rounded-panel bg-warning-subtle p-4 text-body text-warning"
        >
          {notice || error}
        </p>
      )}
      <div
        role="log"
        aria-label="Hội thoại phỏng vấn"
        aria-live="polite"
        tabIndex={0}
        className="bg-dots-paper max-h-[55dvh] min-h-64 space-y-5 overflow-y-auto p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:p-6"
      >
        {chat?.messages.map((m, i) => (
          <article
            key={`${m.questionId}-${m.role}-${i}`}
            className={`flex items-start gap-3 nb-rise ${m.role === "user" ? "flex-row-reverse" : ""}`}
          >
            <span
              role="img"
              aria-label={m.role === "assistant" ? "người phỏng vấn ảo" : "Bạn"}
              className={`grid size-8 shrink-0 place-items-center rounded-full ${m.role === "assistant" ? "bg-accent text-primary" : "bg-muted text-muted-foreground"}`}
            >
              {m.role === "assistant" ? <IconBot size={16} /> : <IconUserRound size={16} />}
            </span>
            <div
              className={`max-w-[85%] whitespace-pre-wrap px-4 py-3 text-body leading-7 ${m.role === "assistant" ? "rounded-[4px_16px_16px_16px] border border-border bg-background text-foreground" : "rounded-[16px_4px_16px_16px] bg-primary text-primary-foreground"}`}
            >
              {m.content}
            </div>
          </article>
        ))}
        {!chat && !error && (
          <p
            role="status"
            className="inline-flex items-center gap-2 text-body text-muted-foreground"
          >
            <Spinner className="size-3.5" />
            Đang khôi phục hội thoại…
          </p>
        )}
        {(working || current?.status === "generating") && (
          <p
            role="status"
            className="inline-flex items-center gap-2 text-body text-muted-foreground"
          >
            <Sparkles
              size={14}
              animation="blink"
              animate
              loop
              aria-hidden="true"
              className="text-primary"
            />
            Đang chuẩn bị câu hỏi tiếp theo…
          </p>
        )}
        {current?.status === "failed" && (
          <p role="status" className="rounded-panel bg-warning-subtle p-4 text-body text-warning">
            Chưa mở được câu hỏi tiếp theo. Câu trả lời đã gửi vẫn được giữ nguyên;
            bạn có thể thử lại.
          </p>
        )}
        {!current && chat && (
          <p
            role="status"
            className="border-l border-success pl-3 text-body text-success"
          >
            Bạn đã trả lời xong các câu hỏi. Bấm kết thúc để AI đánh giá.
          </p>
        )}
        <div ref={end} />
      </div>
      <div className="relative border-t border-border bg-background p-4 sm:p-6">
        {/* Kẹp giấy giữ vùng soạn tin — như tờ giấy trả lời được ghim vào sổ */}
        <PaperclipDoodle className="absolute -top-4 right-8 z-10 h-10 w-6 text-muted-foreground/50" />
        {active && current && (
          <>
            {(current.status === "not_started" ||
              current.status === "failed" ||
              (current.status === "generating" && !working)) && (
              <button
                disabled={working || busy}
                onClick={() => void next()}
                className="mb-4 rounded-panel bg-primary px-4 py-3 text-body font-semibold text-primary-foreground transition-transform disabled:cursor-not-allowed disabled:opacity-50 motion-safe:active:translate-y-px"
              >
                {current.status === "failed"
                  ? "Thử lại câu hỏi"
                  : "Tiếp tục hội thoại"}
              </button>
            )}
            {current.kind !== 'follow_up' && <button
              disabled={disabled || expired}
              onClick={() => void clarify()}
              className="underline-squiggle mb-3 text-body text-primary disabled:cursor-not-allowed disabled:opacity-40"
            >
              Giải thích lại câu hỏi
            </button>}
            <NoteCard tape title="Gợi ý từ AI" className="mb-4" rotate={-0.6}>
              Chưa chắc chỗ nào cứ nói rõ — AI sẽ hỏi thêm để hiểu câu trả lời
              của bạn, không cần trả lời cho hoàn hảo.
            </NoteCard>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send(draft);
              }}
            >
              <label
                htmlFor="conversation-answer"
                className="mb-2 block text-body font-semibold"
              >
                Tin nhắn của bạn
              </label>
              <textarea
                id="conversation-answer"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                required
                maxLength={5000}
                rows={3}
                disabled={disabled || expired}
                placeholder="Chia sẻ câu trả lời của bạn. Bạn có thể nói rõ điều mình chưa biết."
                className="w-full resize-y rounded-panel border border-border bg-card p-3 text-body focus:outline-none focus:ring-2 focus:ring-brand/40 disabled:bg-muted"
              />
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <span className="mr-auto text-caption text-muted-foreground">
                  {draft.length}/5000 ký tự
                </span>
                <button
                  type="button"
                  disabled={disabled || expired}
                  onClick={() =>
                    void send("[Bỏ qua câu này — tôi chưa có câu trả lời.]")
                  }
                  className="rounded-control px-3 py-2 text-body text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Bỏ qua câu này
                </button>
                <button
                  disabled={disabled || expired || !draft.trim()}
                  className="flex items-center gap-2 rounded-panel bg-primary px-5 py-3 text-body font-semibold text-primary-foreground transition-transform disabled:cursor-not-allowed disabled:opacity-40 motion-safe:active:translate-y-px"
                >
                  <IconSend size={16} aria-hidden="true" />
                  Gửi câu trả lời
                </button>
              </div>
            </form>
          </>
        )}
        {!current && chat && active && (
          <button
            disabled={busy || working}
            onClick={() => void submit()}
            className="rounded-panel bg-primary px-5 py-3 font-semibold text-primary-foreground transition-transform disabled:cursor-not-allowed disabled:opacity-40 motion-safe:active:translate-y-px"
          >
            Kết thúc và chờ kết quả
          </button>
        )}
        {chat && ["expired", "cancelled"].includes(chat.session.status) && (
          profile.interviewSchedule ? <Link href="/intern/onboarding/role" className="student-link mr-3">Xem lịch phỏng vấn tiếp theo</Link> : <button
            disabled={busy || working || profile.attemptsRemaining <= 0}
            onClick={() => void start()}
            className="mr-3 rounded-panel bg-primary px-4 py-3 text-body font-semibold text-primary-foreground transition-transform disabled:cursor-not-allowed disabled:opacity-40 motion-safe:active:translate-y-px"
          >
            Bắt đầu lần phỏng vấn mới
          </button>
        )}
        {(!active || expired) && chat && (
          <p role="status">
            Phiên đang ở trạng thái{" "}
            {expired ? "hết thời gian" : chat.session.status}. Bạn không thể gửi
            thêm câu trả lời.
          </p>
        )}
        <button
          disabled={busy || working}
          onClick={() => {
            void load();
            void reload();
          }}
          className="mt-4 flex items-center gap-2 rounded-control text-body text-primary transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-40"
        >
          <IconRefreshCw size={14} aria-hidden="true" />
          Tải lại trạng thái
        </button>
      </div>
    </section>
  );
}
