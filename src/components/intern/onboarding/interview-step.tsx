"use client";
import { useEffect, useState } from "react";
import { remainingSeconds, type InterviewSession } from "@/lib/api/recruitment";
import { useRecruitmentFlow } from "./recruitment-provider";
import { RecruitmentPolicy } from "./recruitment-policy";
import { roleLabel } from "@/lib/api/workspace";
import { ConversationInterview } from "./conversation-interview";
import { ScheduledInterview } from './scheduled-interview';
import { CheckDoodle, PaperclipDoodle, Tape } from "@/components/v-intern/doodles";
import { Sparkles } from "@/components/animate-ui/icons/sparkles";
import { NoteCard } from "@/components/workspace/notebook";
function InterviewCountdown({ session }: { session: InterviewSession }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const started = performance.now();
    const timer = setInterval(
      () => setElapsed(performance.now() - started),
      1000,
    );
    return () => clearInterval(timer);
  }, [session.serverNow]);
  const remaining = remainingSeconds(session, elapsed);
  return (
    <span
      aria-label="Thời gian còn lại"
      className="rounded-control border border-dashed border-muted-foreground/50 bg-card px-3 py-1.5 font-mono text-body font-semibold tabular-nums text-foreground"
    >
      {remaining === null
        ? "Không có thời gian còn lại"
        : `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`}
    </span>
  );
}
export function InterviewStep() {
  const {
    profile,
    interview,
    busy,
    evaluating,
    notice,
    saveAnswer,
    submit,
    start,
    reload,
  } = useRecruitmentFlow();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  if (!interview && profile.interviewSchedule) return <ScheduledInterview/>;
  if (evaluating) return (
    <section className="sketch-card mx-auto max-w-xl p-10 text-center" aria-busy="true">
      <div role="status" aria-label="Đang chấm bài phỏng vấn" aria-live="polite">
        <Sparkles
          size={48}
          animation="blink"
          animate
          loop
          aria-hidden="true"
          className="mx-auto mb-6 block text-primary"
        />
        <h1 className="text-page font-bold text-foreground">Đã kết thúc phỏng vấn</h1>
        <p className="mt-3 text-muted-foreground">Buổi phỏng vấn đã kết thúc. Vui lòng chờ hệ thống đánh giá kết quả.</p>
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button disabled className="rounded-control bg-primary px-5 py-3 font-semibold text-primary-foreground opacity-60 disabled:cursor-not-allowed">Đang chấm bài…</button>
        <button disabled className="rounded-control border border-border bg-card px-4 py-2 text-body font-semibold opacity-60 disabled:cursor-not-allowed">Tải lại trạng thái</button>
      </div>
    </section>
  );
  if (!interview)
    return (
      <div>
        <p className="eyebrow mb-1.5">PHỎNG VẤN</p>
        <h1 className="text-page font-bold text-foreground">
          Chưa có phiên phỏng vấn
        </h1>
        <RecruitmentPolicy attemptNumber={profile.attemptNumber} attemptsRemaining={profile.attemptsRemaining} />
        <button
          type="button"
          disabled={busy || profile.attemptsRemaining <= 0}
          onClick={() => void start()}
          className="mt-4 rounded-control bg-primary px-4 py-2 font-semibold text-primary-foreground transition-transform disabled:cursor-not-allowed disabled:opacity-50 motion-safe:active:translate-y-px"
        >
          Bắt đầu phỏng vấn
        </button>
        {notice && <p role="alert" className="mt-4 rounded-control bg-destructive-subtle p-3 text-body text-destructive">{notice}</p>}
      </div>
    );
  if (interview.session.questionCount === 10) return <ConversationInterview key={interview.session.id} />;
  const { session, questions } = interview;
  const question =
    questions.find((q) => q.id === selectedId) ??
    questions.find((q) => !q.answered) ??
    questions[0];
  const active = session.status === "in_progress";
  return (
    <div>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {/* v3: tem chương mono của bước 3 — nhãn mục lục phía trên tiêu đề. */}
          <p className="eyebrow mb-1.5">PHỎNG VẤN</p>
          <h1 className="text-page font-bold text-foreground">
            Phỏng vấn cùng người phỏng vấn ảo
          </h1>
          <p className="mt-2 text-body text-muted-foreground">
            {(profile.selectedRole === session.roleCode ? profile.selectedRoleLabel : null) ?? roleLabel(session.roleCode)} · Lần {session.attemptNumber} ·{" "}
            {questions.filter((q) => q.answered).length}/{session.questionCount}{" "}
            câu đã lưu
          </p>
        </div>
        <InterviewCountdown key={session.serverNow} session={session} />
      </header>
      {notice && (
        <p
          role="alert"
          className="mt-4 rounded-control bg-destructive-subtle p-3 text-body text-destructive"
        >
          {notice}
        </p>
      )}
      {!active && (
        <div role="status" className="mt-4 rounded-control bg-warning-subtle p-4">
          <p>Trạng thái phiên từ hệ thống: {session.status}</p>
          {(session.status === "expired" || session.status === "cancelled") && (
            <button
              type="button"
              disabled={busy || profile.attemptsRemaining <= 0}
              onClick={() => void start()}
              className="mt-3 rounded-control bg-primary px-4 py-2 font-semibold text-primary-foreground transition-transform disabled:cursor-not-allowed disabled:opacity-50 motion-safe:active:translate-y-px"
            >
              Bắt đầu lần phỏng vấn mới
            </button>
          )}
        </div>
      )}
      <div className="mt-6 grid gap-5 xl:grid-cols-[220px_minmax(0,1fr)]">
        <nav
          aria-label="Danh sách câu hỏi"
          className="sketch-card relative p-3"
        >
          <Tape className="-top-3 left-6" rotate={-4} variant="slate" />
          <p className="font-hand mb-2 px-1 text-[15px] leading-none text-muted-foreground">
            mục lục câu hỏi
          </p>
          {/* v5 Mượt: mục lục câu hỏi vào khung lần lượt (nb-stagger). */}
          <ol className="notebook-scroll max-h-[65vh] space-y-2 overflow-y-auto pr-1 nb-stagger">
            {questions.map((q) => (
              <li key={q.id}>
                <button
                  type="button"
                  disabled={busy}
                  aria-current={question?.id === q.id ? "step" : undefined}
                  onClick={() => {
                    setSelectedId(q.id);
                    setDraft("");
                  }}
                  className={`flex w-full items-center gap-2 rounded-control p-3 text-left text-body transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${question?.id === q.id ? "bg-accent text-primary" : "text-muted-foreground hover:text-foreground"}`}
                >
                  <span className="min-w-0 flex-1">
                    Câu {q.position} ·{" "}
                    {q.category === "technical" ? "Technical" : "Soft Skill"}{" "}
                    {q.answered ? "✓ Đã lưu" : ""}
                  </span>
                  {q.answered ? (
                    <CheckDoodle className="h-4 w-[22px] shrink-0 text-success" />
                  ) : null}
                </button>
              </li>
            ))}
          </ol>
        </nav>
        <section className="sketch-card relative p-5">
          <PaperclipDoodle className="absolute -top-2 right-6 z-10 h-9 w-6 text-muted-foreground/50" />
          {question ? (
            <>
              <h2 className="text-section font-bold text-foreground">
                Câu {question.position}
              </h2>
              <p className="mt-3 whitespace-pre-wrap leading-relaxed">
                {question.prompt}
              </p>
              {question.answered && (
                <p className="mt-3 border-l border-success pl-3 text-body text-success">
                  Câu trả lời đã được lưu trên hệ thống. Nội dung đã lưu không
                  được API trả về; bạn có thể nhập câu trả lời mới để cập nhật.
                </p>
              )}
              <form
                className="mt-5"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (await saveAnswer(question.id, draft)) {
                    setDraft("");
                    setSelectedId(null);
                  }
                }}
              >
                <label
                  htmlFor="interview-answer"
                  className="text-body font-semibold"
                >
                  Câu trả lời của bạn
                </label>
                <textarea
                  id="interview-answer"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  maxLength={5000}
                  required
                  disabled={busy || !active}
                  rows={8}
                  placeholder="Chia sẻ trải nghiệm, dự án đã làm hoặc cách bạn tiếp cận vấn đề…"
                  className="mt-2 w-full rounded-control border border-border bg-card p-3 text-body placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40 disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60"
                />
                <p className="mt-1 text-caption text-muted-foreground">
                  {draft.length}/5000 ký tự
                </p>
                <button
                  type="submit"
                  disabled={!draft.trim() || busy || !active}
                  className="mt-4 rounded-control bg-primary px-4 py-2 font-semibold text-primary-foreground transition-transform disabled:cursor-not-allowed disabled:opacity-50 motion-safe:active:translate-y-px"
                >
                  {busy ? "Đang lưu…" : "Lưu câu trả lời"}
                </button>
              </form>
            </>
          ) : (
            <p className="text-body text-muted-foreground">Chưa có câu hỏi được trả về.</p>
          )}
        </section>
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="button"
          disabled={
            busy ||
            !active ||
            !questions.length ||
            questions.some((q) => !q.answered)
          }
          onClick={() => void submit()}
          className="rounded-control bg-primary px-5 py-3 font-semibold text-primary-foreground transition-transform disabled:cursor-not-allowed disabled:opacity-50 motion-safe:active:translate-y-px"
        >
          Nộp bài phỏng vấn
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void reload()}
          className="rounded-control border border-border bg-card px-4 py-2 font-semibold transition-colors hover:bg-background disabled:cursor-not-allowed disabled:opacity-50 motion-safe:active:translate-y-px"
        >
          Tải lại trạng thái
        </button>
      </div>
      <NoteCard tape title="Lưu ý nhỏ" className="mt-5 max-w-xl">
        Đồng hồ chỉ hiển thị thời gian từ hệ thống. Hệ thống kiểm tra thời hạn
        khi lưu và nộp bài.
      </NoteCard>
    </div>
  );
}
