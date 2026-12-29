"use client";

import { SystemIcon } from "@/ui-ux/components/icons/system-icons";

/* =====================================================================
 * STUDENT RECRUITMENT — "Phỏng vấn AI" (intern, route "recruitment").
 * Endpoint BE cover (16 op nhóm recruitment + career-roles):
 *  · GET   /recruitment/me                          — hub: status/vai trò/lượt thử
 *  · PATCH /recruitment/me/role {role}              — đổi vai trò ứng tuyển
 *  · GET   /career-roles                            — danh mục vai trò đang tuyển
 *  · GET   /recruitment/me/interviews               — {items} lịch sử phiên
 *  · POST  /recruitment/me/interviews               — tạo phiên phỏng vấn mới
 *  · GET   /recruitment/me/interviews/{id}          — chi tiết phiên
 *  · GET   /recruitment/me/interviews/{id}/questions      — bộ câu hỏi đã làm sạch
 *  · GET   /recruitment/me/interviews/{id}/conversation   — khung hội thoại
 *  · POST  /recruitment/me/interviews/{id}/conversation/clarify — xin làm rõ
 *  · POST  /recruitment/me/interviews/{id}/conversation/next    — câu tiếp theo
 *  · PUT   /recruitment/me/interviews/{id}/answers/{questionId} — lưu câu trả lời
 *  · PUT   /recruitment/me/interviews/{id}/follow-ups/{questionId} — trả lời follow-up
 *  · POST  /recruitment/me/interviews/{id}/submit   — nộp bài (AI chấm tổng)
 *  · POST  /recruitment/me/interviews/{id}/retry-evaluation — chấm lại khi lỗi
 *  · GET   /recruitment/me/result                   — kết quả chính thức (404 → trống)
 * ===================================================================== */

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import {
  clarifyInterviewQuestion,
  getInterviewConversation,
  getInterviewQuestions,
  getInterviewSession,
  getMyRecruitment,
  getMyRecruitmentResult,
  listMyInterviews,
  listPublicCareerRoles,
  nextInterviewQuestion,
  answerInterviewFollowUp,
  recruitmentResultFromRaw,
  retryInterviewEvaluation,
  saveInterviewAnswer,
  selectRecruitmentRole,
  startInterview,
  submitInterview,
  type CareerRole,
  type ConversationView,
  type InterviewHistoryItem,
  type InterviewQuestion,
  type InterviewSession,
  type InterviewSubmitResponse,
  type RecruitmentMe,
  type RecruitmentResult,
} from "@/ui-ux/lib/api/recruitment-interview";
import { ApiError, errorMessage } from "@/ui-ux/lib/api/api-client";
import { confirmMeetingTurn } from "@/ui-ux/lib/api/interview-meeting";
import { InterviewMeeting, type MeetingDraft, type MeetingQuestion } from "./interview-meeting";
import { InterviewFullscreenGate, useInterviewFullscreen } from "./interview-fullscreen";
import { InterviewCameraPreview, RequiredCameraGate, useRequiredInterviewCamera } from "./required-interview-camera";
import { useInterviewVideo } from "./use-interview-video";
import { useApi } from "@/ui-ux/lib/use-api";
import { cn } from "@/ui-ux/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ui-ux/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/ui-ux/components/ui/dialog";
import {
  InkBadge,
  MarginNote,
  NoteCard,
  SketchCard,
  StampMoc,
  formatDateTimeVN,
} from "@/ui-ux/components/notebook/ui";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import {
  VAlert,
  VArrowLeft,
  VBot,
  VCheck,
  VCircleCheck,
  VCircleDot,
  VCircleX,
  VChevronDown,
  VFlag,
  VGraduation,
  VHistory,
  VHourglass,
  VInfo,
  VMedal,
  VPlay,
  VRefresh,
  VSend,
  VSparkles,
  VStar,
  VTimer,
  VTrophy,
  VUser,
} from "@/ui-ux/components/icons/v-icons";
import {
  EmptyFigure,
  ErrorPanel,
  LoadingPanel,
  PageHeading,
  scoreColor,
} from "@/ui-ux/components/student/nb-kit-5c2";
import { CountUpNumber, shortTimeVN } from "@/ui-ux/components/student/student-shared";

/* ============================== meta maps ============================== */

const RECRUITMENT_STATUS_META: Record<
  string,
  { label: string; tone: string; desc: string }
> = {
  recruitment_in_progress: {
    label: "Đang tuyển dụng",
    tone: "amber",
    desc: "Bạn đã đăng ký ứng tuyển — chọn vai trò và bắt đầu phỏng vấn khi sẵn sàng.",
  },
  interview_in_progress: {
    label: "Đang phỏng vấn",
    tone: "blue",
    desc: "Bạn có một phiên phỏng vấn đang mở — vào ngay để không lỡ giờ.",
  },
  recruited: {
    label: "Đã trúng tuyển",
    tone: "green",
    desc: "Chúc mừng! Bạn đã trúng tuyển — chờ phân công dự án nhé.",
  },
  failed: {
    label: "Chưa đạt",
    tone: "red",
    desc: "Kết quả lần gần nhất chưa đạt — ôn tập thêm rồi thi lại nhé.",
  },
  rejected: {
    label: "Không duyệt",
    tone: "red",
    desc: "Hồ sơ chưa được duyệt ở vòng hiện tại.",
  },
  cooldown: {
    label: "Đang chờ thi lại",
    tone: "amber",
    desc: "Bạn cần chờ hết thời gian chờ trước khi thi lại.",
  },
};

function recruitStatusMeta(status: string) {
  return (
    RECRUITMENT_STATUS_META[status] ?? {
      label: status,
      tone: "neutral",
      desc: "Trạng thái hồ sơ đang được hệ thống cập nhật.",
    }
  );
}

const INTERVIEW_STATUS_META: Record<string, { label: string; tone: string }> = {
  in_progress: { label: "Đang làm", tone: "blue" },
  expired: { label: "Quá hạn", tone: "neutral" },
  submitted: { label: "Đã nộp", tone: "amber" },
  evaluating: { label: "Đang chấm", tone: "amber" },
  evaluated: { label: "Đã chấm", tone: "green" },
  completed: { label: "Đã có kết quả", tone: "green" },
  evaluation_failed: { label: "Lỗi chấm", tone: "red" },
};

function interviewStatusMeta(status: string) {
  return INTERVIEW_STATUS_META[status] ?? { label: status, tone: "neutral" };
}

const PHASE_META: Record<string, { label: string; tone: string }> = {
  introduction: { label: "Giới thiệu", tone: "blue" },
  technical: { label: "Chuyên môn", tone: "blue" },
  english: { label: "Tiếng Anh", tone: "pink" },
  communication: { label: "Giao tiếp", tone: "amber" },
};

function phaseMeta(phase: string | null) {
  if (!phase) return null;
  return PHASE_META[phase] ?? { label: phase, tone: "neutral" };
}

/** "2 ngày 3 giờ" / "45 phút" — đếm ngược tới mốc thi lại. */
function countdownVN(iso: string | null): string | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return null;
  const ms = t - Date.now();
  if (ms <= 0) return null;
  const hours = Math.floor(ms / 3_600_000);
  if (hours < 1) return `${Math.max(1, Math.ceil(ms / 60_000))} phút`;
  if (hours < 24) return `${hours} giờ`;
  return `${Math.floor(hours / 24)} ngày ${hours % 24} giờ`;
}

function clockLabel(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(s / 60);
  return `${m.toString().padStart(2, "0")}:${(s % 60).toString().padStart(2, "0")}`;
}

/* ============================== HUB ============================== */

function StatusHero({
  me,
  roles,
  onRoleChange,
  roleBusy,
  failedOnDeparture,
}: {
  me: RecruitmentMe;
  roles: CareerRole[];
  onRoleChange: (code: string) => void;
  roleBusy: boolean;
  failedOnDeparture: boolean;
}) {
  const passed = me.status === "passed" || me.status === "recruited";
  const meta = failedOnDeparture
    ? { label: "Không đạt phỏng vấn", tone: "red", desc: "Phiên đã kết thúc sau 4 lần rời tab hoặc thoát toàn màn hình." }
    : recruitStatusMeta(passed ? "recruited" : me.status);
  const wait = countdownVN(me.nextEligibleAt);
  return (
    <SketchCard as="section" className="relative p-5 pt-8">
      <div className="flex flex-wrap items-start gap-4">
        <span
          className="grid size-12 shrink-0 place-items-center rounded-full border-2 border-[var(--ink)] bg-[var(--blue-mist)] text-[var(--royal)]"
          aria-hidden="true"
        >
          <VSparkles size={24} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-extrabold">Hồ sơ ứng tuyển</h2>
            <InkBadge tone={meta.tone} dot>
              {meta.label}
            </InkBadge>
          </div>
          <p className="mt-1 max-w-xl text-[0.82rem] leading-relaxed text-[var(--ink-soft)]">
            {meta.desc}
            {me.recruitedAt && (
              <>
                {" "}
                Ngày trúng tuyển: <b className="tabular">{formatDateTimeVN(me.recruitedAt)}</b>.
              </>
            )}
          </p>
        </div>
      </div>

      <dl className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="sketch-border-thin rounded-[10px_12px_10px_12px] bg-[var(--paper)] p-3">
          <dt className="flex items-center gap-1.5 text-[0.68rem] font-bold uppercase tracking-wide text-[var(--ink-soft)]">
            <VGraduation size={13} /> Vai trò ứng tuyển
          </dt>
          <dd className="mt-1 text-[0.95rem] font-extrabold">{me.selectedRoleLabel ?? "Chưa chọn"}</dd>
        </div>
        <div className="sketch-border-thin rounded-[10px_12px_10px_12px] bg-[var(--paper)] p-3">
          <dt className="flex items-center gap-1.5 text-[0.68rem] font-bold uppercase tracking-wide text-[var(--ink-soft)]">
            <VStar size={13} /> Lượt thử
          </dt>
          <dd className="tabular mt-1 text-[0.95rem] font-extrabold">
            Lần {me.attemptNumber ?? 0} / 3
            <span className="ml-1.5 text-[0.78rem] font-semibold text-[var(--ink-soft)]">
              (còn {me.attemptsRemaining ?? 0})
            </span>
          </dd>
        </div>
        <div className="sketch-border-thin rounded-[10px_12px_10px_12px] bg-[var(--paper)] p-3">
          <dt className="flex items-center gap-1.5 text-[0.68rem] font-bold uppercase tracking-wide text-[var(--ink-soft)]">
            <VHourglass size={13} /> Thời gian chờ
          </dt>
          <dd className="mt-1 text-[0.95rem] font-extrabold">
            {wait ? (
              <span className="text-[var(--warning)]">{wait}</span>
            ) : (
              <span>{passed ? "Đã hoàn tất" : "Xem trạng thái lịch"}</span>
            )}
          </dd>
        </div>
      </dl>

      {/* Đổi vai trò ứng tuyển */}
      {!passed && roles.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-[10px_12px_10px_12px] border-2 border-dashed border-[color-mix(in_srgb,var(--ink)_25%,transparent)] bg-[var(--paper-raised)] p-3">
          <div className="min-w-0 flex-1">
            <p className="text-[0.8rem] font-bold">Đổi vai trò ứng tuyển</p>
            <p className="text-[0.72rem] leading-relaxed text-[var(--ink-soft)]">
              Vai trò quyết định bộ câu hỏi chuyên môn của buổi phỏng vấn.
            </p>
          </div>
          <Select
            value={me.selectedRole ?? undefined}
            onValueChange={(code) => {
              if (code && code !== me.selectedRole) onRoleChange(code);
            }}
            disabled={roleBusy || roles.length === 0}
          >
            <SelectTrigger
              aria-label="Chọn vai trò ứng tuyển"
              className="h-11 w-full min-w-44 rounded-[10px_12px_10px_12px] border-2 border-[var(--ink)] bg-[var(--paper)] font-semibold sm:w-60"
            >
              <SelectValue placeholder={roles.length === 0 ? "Chưa tải được danh mục" : "Chọn vai trò…"} />
            </SelectTrigger>
            <SelectContent className="border-2 border-[var(--ink)] bg-[var(--paper)]">
              {roles.map((r) => (
                <SelectItem key={r.code} value={r.code}>
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </SketchCard>
  );
}

function ResultCard({ result, failedOnDeparture = false }: { result: RecruitmentResult | null; failedOnDeparture?: boolean }) {
  if (failedOnDeparture) {
    return <NoteCard title="Kết quả tuyển dụng" tone="pink" rotate={-1}>
      <b>Không đạt.</b> Phiên kết thúc theo quy định phòng nên không có điểm chấm AI cho lượt này.
    </NoteCard>;
  }
  if (!result) {
    return (
      <NoteCard title="Kết quả tuyển dụng" tone="yellow" rotate={-1}>
        Chưa có kết quả chính thức — kết quả được chấm tự động sau khi bạn <b>nộp bài phỏng vấn</b>{" "}
        (đạt khi tổng điểm trên 70/100).
      </NoteCard>
    );
  }
  const passed = result.passed === true;
  const score = result.overallScore;
  return (
    <SketchCard as="section" className="relative p-5 pt-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex flex-wrap items-center gap-2 text-base font-extrabold">
            Kết quả tuyển dụng
            {passed ? <span className="inline-flex items-center gap-1 rounded-full bg-[#d9f8e4] px-3 py-1 text-lg font-extrabold text-[#14532d] dark:bg-[#143c29] dark:text-[#bbf7d0]">
              <span aria-hidden="true">✓</span> Trúng tuyển
            </span> : <InkBadge tone="red">Chưa đạt</InkBadge>}
          </h2>
          <p className="mt-1 text-[0.78rem] text-[var(--ink-soft)]">
            {result.roleCode ? `Vai trò ${result.roleCode}` : "Vai trò ứng tuyển"}
            {result.evaluatedAt ? ` · chấm ngày ${formatDateTimeVN(result.evaluatedAt)}` : ""}
          </p>
        </div>
        {typeof score === "number" && (
          <div className="text-right">
            <p className="text-[0.68rem] font-bold uppercase tracking-wide text-[var(--ink-soft)]">
              Tổng điểm
            </p>
            <p className="text-3xl font-extrabold leading-none" style={{ color: scoreColor(score / 10) }}>
              <CountUpNumber value={score} decimals={score % 1 === 0 ? 0 : 1} />
              <span className="text-base text-[var(--ink-soft)]">/100</span>
            </p>
          </div>
        )}
      </div>
      <dl className="mt-4 grid gap-3 sm:grid-cols-3">
        {[
          { label: "Chuyên môn (70%)", value: result.technicalScore },
          { label: "Kỹ năng mềm (30%)", value: result.softScore },
          { label: "Tiếng Anh", value: result.englishScore },
        ].map((item) => (
          <div key={item.label} className="sketch-border-thin rounded-[10px_12px_10px_12px] bg-[var(--paper)] p-3">
            <dt className="text-[0.68rem] font-bold uppercase tracking-wide text-[var(--ink-soft)]">
              {item.label}
            </dt>
            <dd className="tabular mt-1 text-[1.05rem] font-extrabold">
              {item.value === null ? "—" : <>{item.value.toLocaleString("vi-VN")}</>}
            </dd>
          </div>
        ))}
      </dl>
      <MarginNote className="mt-3">
        tổng điểm = 70% chuyên môn + 30% kỹ năng mềm — máy chủ tự chấm và ra quyết định
      </MarginNote>
    </SketchCard>
  );
}

function HistoryTable({
  items,
  onEnter,
}: {
  items: InterviewHistoryItem[];
  onEnter: (id: string) => void;
}) {
  return (
    <SketchCard as="section" hover={false} className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-full border-2 border-[var(--ink)] bg-[var(--paper-raised)] text-[var(--royal)]">
            <VHistory size={17} />
          </span>
          <div>
            <h2 className="text-base font-extrabold">Lịch sử phiên phỏng vấn</h2>
            <p className="text-[0.75rem] text-[var(--ink-soft)]">
              Mới nhất trước — mỗi phiên 10 câu hỏi (2 giới thiệu + 6 chuyên môn + 2 tiếng Anh).
            </p>
          </div>
        </div>
        <span className="tabular text-[0.7rem] font-semibold text-[var(--ink-soft)]">
          {items.length} phiên
        </span>
      </div>

      {items.length === 0 ? (
        <EmptyFigure
          image="/ui-ux/images/empty-states/open-notebook.png"
          alt="Trang sổ trống — chưa có phiên phỏng vấn nào"
          title="Chưa có phiên phỏng vấn nào — bấm “Bắt đầu phỏng vấn” để mở lượt đầu tiên"
        />
      ) : (
        <>
          <ul className="mt-4 space-y-2.5">
            {items.map((it) => {
              const fullscreenFailed = it.endReason === "FULLSCREEN_DEPARTURE_LIMIT";
              const meta = fullscreenFailed ? { label: "Không đạt", tone: "red" as const } : interviewStatusMeta(it.status);
              const live = it.status === "in_progress";
              return (
                <li
                  key={it.id}
                  className={cn(
                    "sketch-border-thin flex flex-wrap items-center gap-x-4 gap-y-2.5 bg-[var(--paper-raised)] p-3.5",
                    live && "border-[var(--royal)]",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-10 shrink-0 place-items-center rounded-full border-2 border-[var(--ink)]",
                      live ? "bg-[var(--royal)] text-white dark:text-[#101018]" : "bg-[var(--paper)] text-[var(--ink-soft)]",
                    )}
                    aria-hidden="true"
                  >
                    <VCircleDot size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-geist-mono text-[0.85rem] font-bold uppercase">
                        Lần {it.attemptNumber ?? "?"} · {it.roleCode ?? "—"}
                      </p>
                      <InkBadge tone={meta.tone} dot={live}>
                        {meta.label}
                      </InkBadge>
                      {it.result?.overallScore != null && (
                        <InkBadge tone={it.result.passed === true ? "green" : "red"}>
                          <VStar size={12} /> {it.result.overallScore.toLocaleString("vi-VN")} điểm
                        </InkBadge>
                      )}
                    </div>
                    {fullscreenFailed && <p className="mt-1 text-xs text-[var(--danger)]">Phiên kết thúc vì đã rời phòng 4 lần.</p>}
                    <p className="tabular mt-1 text-[0.72rem] leading-relaxed text-[var(--ink-soft)]">
                      Bắt đầu {it.startedAt ? formatDateTimeVN(it.startedAt) : "—"}
                      {it.submittedAt ? ` · nộp ${formatDateTimeVN(it.submittedAt)}` : ""}
                      {` · ${it.questionCount ?? "?"} câu hỏi`}
                    </p>
                  </div>
                  <InkButton
                    variant={live ? "royal" : "outline"}
                    size="sm"
                    onClick={() => onEnter(it.id)}
                  >
                    {live ? <VPlay size={14} /> : <VHistory size={14} />}
                    {live ? "Vào phỏng vấn" : "Xem chi tiết"}
                  </InkButton>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </SketchCard>
  );
}

/* ============================== PHÒNG PHỎNG VẤN ============================== */

/** Số giây còn lại tới mốc tuyệt đối (expiresAt) — tự chỉnh mỗi tick. */
function secondsLeftAt(expiresAt: string | null, nowMs: number): number | null {
  if (!expiresAt) return null;
  const end = new Date(expiresAt).getTime();
  if (!Number.isFinite(end)) return null;
  return Math.max(0, Math.round((end - nowMs) / 1000));
}

/** Đồng hồ tick mỗi giây (setState chỉ chạy trong callback interval). */
function useNowTick(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}

/* ------- Hiển thị nội dung chat an toàn: không dùng innerHTML ------- */

type MessageBlock =
  | { kind: "p"; text: string }
  | { kind: "ul"; items: string[] }
  | { kind: "ol"; items: string[] }
  | { kind: "code"; text: string };

const BULLET_LINE = /^\s*[-*•]\s+/;
const ORDERED_LINE = /^\s*\d+[.)]\s+/;
const INLINE_TOKEN = /(https?:\/\/[^\s<>"'`]+|`[^`\n]+`|\*\*[^*\n]+\*\*)/g;

/** Chia văn bản AI thành đoạn / danh sách / khối code — thuần dữ liệu. */
function splitMessageBlocks(text: string): MessageBlock[] {
  const blocks: MessageBlock[] = [];
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.trimStart().startsWith("```")) {
      const body: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trimStart().startsWith("```")) {
        body.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ kind: "code", text: body.join("\n") });
      continue;
    }
    if (BULLET_LINE.test(line)) {
      const items: string[] = [];
      while (i < lines.length && BULLET_LINE.test(lines[i])) {
        items.push(lines[i].replace(BULLET_LINE, ""));
        i += 1;
      }
      blocks.push({ kind: "ul", items });
      continue;
    }
    if (ORDERED_LINE.test(line)) {
      const items: string[] = [];
      while (i < lines.length && ORDERED_LINE.test(lines[i])) {
        items.push(lines[i].replace(ORDERED_LINE, ""));
        i += 1;
      }
      blocks.push({ kind: "ol", items });
      continue;
    }
    if (!line.trim()) {
      i += 1;
      continue;
    }
    const para: string[] = [line];
    i += 1;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trimStart().startsWith("```") &&
      !BULLET_LINE.test(lines[i]) &&
      !ORDERED_LINE.test(lines[i])
    ) {
      para.push(lines[i]);
      i += 1;
    }
    blocks.push({ kind: "p", text: para.join("\n") });
  }
  return blocks;
}

/** In đậm / code / liên kết — mọi thứ render bằng React, không chèn HTML. */
function renderInline(text: string, keyPrefix: string, inverted: boolean): ReactNode[] {
  const out: ReactNode[] = [];
  const re = new RegExp(INLINE_TOKEN.source, "g");
  let last = 0;
  let count = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text))) {
    const token = match[0];
    if (match.index > last) out.push(text.slice(last, match.index));
    if (token.startsWith("http")) {
      const trailing = /[.,;:!?)\]]+$/.exec(token)?.[0] ?? "";
      const href = trailing ? token.slice(0, -trailing.length) : token;
      out.push(
        <a
          key={`${keyPrefix}-l${count}`}
          href={href}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className={cn(
            "break-all font-semibold underline decoration-dotted underline-offset-2",
            inverted ? "text-white dark:text-[#101018]" : "text-[var(--royal)]",
          )}
        >
          {href}
        </a>,
      );
      if (trailing) out.push(trailing);
    } else if (token.startsWith("`")) {
      out.push(
        <code
          key={`${keyPrefix}-c${count}`}
          className={cn(
            "rounded px-1 py-0.5 font-geist-mono text-[0.9em]",
            inverted
              ? "bg-white/20"
              : "bg-[color-mix(in_srgb,var(--ink)_9%,transparent)]",
          )}
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else {
      out.push(<strong key={`${keyPrefix}-s${count}`}>{token.slice(2, -2)}</strong>);
    }
    last = match.index + token.length;
    count += 1;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function MessageBody({ text, inverted = false }: { text: string; inverted?: boolean }) {
  const blocks = useMemo(() => splitMessageBlocks(text), [text]);
  return (
    <div className="space-y-1.5">
      {blocks.map((block, index) => {
        if (block.kind === "code") {
          return (
            <pre
              key={`code-${index}`}
              className={cn(
                "max-w-full overflow-x-auto rounded-[8px_10px_8px_10px] p-2.5 text-[0.78rem] leading-relaxed",
                inverted
                  ? "bg-[color-mix(in_srgb,#000_35%,transparent)] text-white"
                  : "bg-[color-mix(in_srgb,var(--ink)_88%,transparent)] text-[var(--paper)]",
              )}
            >
              <code className="font-geist-mono">{block.text}</code>
            </pre>
          );
        }
        if (block.kind === "ul") {
          return (
            <ul key={`ul-${index}`} className="list-disc space-y-0.5 pl-5">
              {block.items.map((item, j) => (
                <li key={j}>{renderInline(item, `u${index}-${j}`, inverted)}</li>
              ))}
            </ul>
          );
        }
        if (block.kind === "ol") {
          return (
            <ol key={`ol-${index}`} className="list-decimal space-y-0.5 pl-5">
              {block.items.map((item, j) => (
                <li key={j}>{renderInline(item, `o${index}-${j}`, inverted)}</li>
              ))}
            </ol>
          );
        }
        return (
          <p key={`p-${index}`} className="whitespace-pre-wrap break-words">
            {renderInline(block.text, `p${index}`, inverted)}
          </p>
        );
      })}
    </div>
  );
}

function ChatBubble({
  from,
  text,
  at,
}: {
  from: "ai" | "me";
  text: string;
  at: string | null;
}) {
  const mine = from === "me";
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.21, 0.47, 0.32, 0.98] }}
      className={cn("flex items-end gap-2.5", mine && "flex-row-reverse")}
    >
      <span
        aria-hidden="true"
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-full border-2 border-[var(--ink)]",
          mine
            ? "bg-[var(--ink)] text-[var(--paper)]"
            : "bg-[var(--royal)] text-white dark:text-[#101018]",
        )}
      >
        {mine ? <VUser size={15} /> : <VBot size={15} />}
      </span>
      <div
        title={at ? `Lúc ${formatDateTimeVN(at)}` : undefined}
        className={cn(
          "min-w-0 max-w-[84%] border-2 border-[var(--ink)] px-4 py-3 text-[0.87rem] leading-relaxed shadow-ink-2 sm:max-w-[74%]",
          mine
            ? "rounded-[16px_16px_4px_16px] bg-[var(--royal)] text-white dark:text-[#101018]"
            : "rounded-[4px_16px_16px_16px] bg-[var(--paper-raised)] text-[var(--ink)]",
        )}
      >
        <div
          className={cn(
            "mb-1 flex items-center justify-between gap-3 text-[0.64rem] font-bold tracking-wide",
            mine ? "text-white/80 dark:text-[#101018]/70" : "text-[var(--ink-soft)]",
          )}
        >
          <span>{mine ? "Bạn" : "Người phỏng vấn"}</span>
          {at && <span className="tabular font-semibold">{shortTimeVN(at)}</span>}
        </div>
        <MessageBody text={text} inverted={mine} />
      </div>
    </motion.div>
  );
}

function TypingBubble() {
  return (
    <div className="flex items-end gap-2.5">
      <span
        aria-hidden="true"
        className="grid size-8 shrink-0 place-items-center rounded-full border-2 border-[var(--ink)] bg-[var(--royal)] text-white dark:text-[#101018]"
      >
        <VBot size={15} />
      </span>
      <div
        className="sketch-border-thin flex items-center gap-2.5 rounded-[4px_16px_16px_16px] bg-[var(--paper-raised)] px-4 py-3"
        role="status"
        aria-label="Người phỏng vấn đang soạn"
      >
        <span className="flex items-center gap-1" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="h-2 w-2 animate-blink-dot rounded-full bg-[var(--ink-soft)]"
              style={{ animationDelay: `${i * 0.22}s` }}
            />
          ))}
        </span>
        <span className="text-[0.74rem] font-medium text-[var(--ink-soft)]">Đang soạn câu hỏi…</span>
      </div>
    </div>
  );
}

/* ---------------- Luồng nộp bài → chấm điểm → kết quả ---------------- */

type FlowPhase = "submitting" | "evaluating" | "completed" | "evaluation_failed" | "expired";

interface SubmitFlow {
  phase: FlowPhase;
  backendStatus: string | null;
  startedAt: number;
  result: RecruitmentResult | null;
  errorCode: string | null;
  requestSettled: boolean;
  message: string | null;
}

function emptyFlow(
  overrides: Pick<SubmitFlow, "phase" | "backendStatus"> & Partial<SubmitFlow>,
): SubmitFlow {
  return {
    startedAt: Date.now(),
    result: null,
    errorCode: null,
    requestSettled: false,
    message: null,
    ...overrides,
  };
}

function interviewErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (
      error.code.startsWith("INTERVIEW_") ||
      error.code.startsWith("AI_") ||
      error.code === "RECRUITMENT_ALREADY_PASSED"
    ) {
      return error.message;
    }
  }
  return errorMessage(error);
}

/** Lỗi chắc chắn không được máy chủ ghi nhận (4xx nghiệp vụ) → quay lại chat. */
function isDefiniteRejection(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  const status = error.statusCode;
  return status >= 400 && status < 500 && status !== 408 && status !== 429;
}

/** Đọc kết quả đúng của phiên: ưu tiên lịch sử phiên, sau đó hồ sơ hiện tại. */
async function loadCompletedResult(sessionId: string): Promise<RecruitmentResult | null> {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const items = await listMyInterviews(1, 50);
      const item = items.find((it) => it.id.toLowerCase() === sessionId.toLowerCase());
      const raw = item?.result?.raw ?? null;
      if (raw) {
        const parsed = recruitmentResultFromRaw(raw);
        if (parsed) return parsed;
      }
    } catch {
      /* thử nguồn tiếp theo */
    }
    try {
      const me = await getMyRecruitment();
      if (me.currentInterviewSessionId?.toLowerCase() === sessionId.toLowerCase()) {
        const current = await getMyRecruitmentResult();
        if (current) return current;
      }
    } catch {
      /* giữ nhịp thử lại */
    }
    await new Promise((resolve) => setTimeout(resolve, 1200));
  }
  return null;
}

function InterviewWaitingScreen({
  flow,
  elapsed,
  onRefresh,
  onExit,
}: {
  flow: SubmitFlow;
  elapsed: number;
  onRefresh: () => void;
  onExit: () => void;
}) {
  const recorded = flow.backendStatus !== null && flow.backendStatus !== "in_progress";
  const steps: Array<{ label: string; state: "done" | "live" | "pending" }> = [
    { label: "Ghi nhận bài nộp và khóa câu trả lời", state: recorded ? "done" : "live" },
    { label: "Đánh giá tự động từng câu theo tiêu chí", state: recorded ? "live" : "pending" },
    { label: "Tổng hợp điểm và quyết định đạt/không đạt", state: "pending" },
  ];
  return (
    <div className="mx-auto w-full max-w-xl py-4">
      <SketchCard hover={false} className="p-6 text-center">
        <div className="relative mx-auto grid size-20 place-items-center">
          <span className="absolute inset-0 animate-ping rounded-full bg-[color-mix(in_srgb,var(--royal)_18%,transparent)]" />
          <span className="relative grid size-16 place-items-center rounded-full border-2 border-[var(--ink)] bg-[var(--royal)] text-white shadow-ink-3 dark:text-[#101018]">
            <VBot size={28} />
          </span>
        </div>
        <h2 className="mt-4 text-xl font-extrabold">
          {flow.phase === "submitting" || !recorded ? "Đang nộp bài…" : "Hệ thống đang chấm bài…"}
        </h2>
        <p className="mx-auto mt-1 max-w-md text-[0.85rem] leading-relaxed text-[var(--ink-soft)]">
          Bài làm đã được khóa. Giữ tab này mở để xem kết quả ngay khi máy chủ chấm xong — bạn
          không cần nộp lại.
        </p>
        <p className="tabular mt-3 text-[0.8rem] font-semibold text-[var(--ink-soft)]">
          Đã chờ {clockLabel(elapsed)}
        </p>

        <ol className="mx-auto mt-4 max-w-sm space-y-2 text-left">
          {steps.map((step) => (
            <li key={step.label} className="flex items-start gap-2.5 text-[0.8rem]">
              <span
                className={cn(
                  "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2",
                  step.state === "done"
                    ? "border-[var(--success)] bg-[var(--success)] text-white"
                    : step.state === "live"
                      ? "border-[var(--royal)] bg-[var(--blue-mist)] text-[var(--royal)]"
                      : "border-[color-mix(in_srgb,var(--ink)_25%,transparent)] text-[var(--ink-faint)]",
                )}
                aria-hidden="true"
              >
                {step.state === "done" ? <VCheck size={12} /> : <VCircleDot size={10} />}
              </span>
              <span
                className={cn(
                  "min-w-0 flex-1",
                  step.state === "pending" ? "text-[var(--ink-faint)]" : "font-semibold",
                )}
              >
                {step.label}
              </span>
            </li>
          ))}
        </ol>

        {flow.message && (
          <p className="mx-auto mt-3 max-w-md rounded-[10px_12px_10px_12px] border-2 border-dashed border-[color-mix(in_srgb,var(--amber)_55%,transparent)] bg-[color-mix(in_srgb,var(--amber)_9%,transparent)] p-2.5 text-left text-[0.75rem] leading-relaxed">
            Kết nối bị ngắt giữa lúc gửi bài. Hệ thống đang đối chiếu trạng thái thật trên máy
            chủ — <b>không nộp lại</b>, chỉ cần chờ hoặc bấm “Kiểm tra lại”.
          </p>
        )}

        <div className="mt-5 flex flex-wrap justify-center gap-2.5">
          <InkButton variant="outline" size="sm" onClick={onRefresh}>
            <VRefresh size={14} /> Kiểm tra lại
          </InkButton>
          <InkButton variant="ghost" size="sm" onClick={onExit}>
            Về hub
          </InkButton>
        </div>
        <p className="mt-3 text-[0.7rem] leading-relaxed text-[var(--ink-faint)]">
          Nếu lỡ đóng tab, mở lại phiên này — trạng thái được khôi phục từ máy chủ, không mất bài.
        </p>
      </SketchCard>
    </div>
  );
}

function ScoreMeter({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="rounded-[10px_12px_10px_12px] border-2 border-[var(--ink)] bg-[var(--paper)] p-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[0.66rem] font-bold uppercase tracking-wide text-[var(--ink-soft)]">
          {label}
        </p>
        <p className="tabular text-[0.95rem] font-extrabold">
          {value === null ? "—" : value.toLocaleString("vi-VN")}
        </p>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full border-2 border-[var(--ink)] bg-[var(--paper-raised)]">
        <div
          className="h-full rounded-full transition-[width] duration-700"
          style={{
            width: `${Math.max(0, Math.min(100, value ?? 0))}%`,
            background: scoreColor((value ?? 0) / 10),
          }}
        />
      </div>
    </div>
  );
}

function InterviewResultScreen({
  result,
  session,
  onExit,
  onReview,
  onReload,
}: {
  result: RecruitmentResult | null;
  session: InterviewSession;
  onExit: () => void;
  onReview: () => void;
  onReload: () => void;
}) {
  if (!result) {
    return (
      <div className="mx-auto w-full max-w-xl py-4">
        <SketchCard hover={false} className="p-6">
          <div className="flex items-start gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-full border-2 border-[var(--ink)] bg-[var(--paper)] text-[var(--amber)]">
              <VHourglass size={22} />
            </span>
            <div>
              <h2 className="text-xl font-extrabold">Phiên đã chấm xong</h2>
              <p className="mt-1 text-[0.85rem] leading-relaxed text-[var(--ink-soft)]">
                Máy chủ báo phiên đã hoàn tất nhưng chưa tải được bảng điểm. Bài làm vẫn an toàn —
                bấm tải lại kết quả.
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <InkButton variant="royal" size="sm" onClick={onReload}>
              <VRefresh size={15} /> Tải lại kết quả
            </InkButton>
            <InkButton variant="ghost" size="sm" onClick={onExit}>
              Về hub
            </InkButton>
          </div>
        </SketchCard>
      </div>
    );
  }

  const passed = result.passed === true || (result.passed === null && result.decision === "passed");
  const overall = result.overallScore;
  const recommendation = !passed ? result.recommendedRole : null;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-3 pb-2">
      <SketchCard hover={false} className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start gap-4">
          <span
            className={cn(
              "grid size-16 shrink-0 place-items-center rounded-full border-2 border-[var(--ink)] shadow-ink-3",
              passed ? "bg-[var(--success)] text-[var(--paper)]" : "bg-[var(--danger)] text-white",
            )}
            aria-hidden="true"
          >
            {passed ? <VTrophy size={30} /> : <VCircleX size={30} />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="eyebrow">
              KẾT QUẢ PHỎNG VẤN · LẦN {session.attemptNumber ?? "?"} · VAI TRÒ{" "}
              {(result.roleCode ?? session.roleCode ?? "—").toUpperCase()}
            </p>
            <h2 className="mt-1 text-2xl font-extrabold leading-tight">
              {passed ? "Chúc mừng — bạn đã đạt!" : "Chưa đạt lần này"}
            </h2>
            <p className="mt-1 max-w-xl text-[0.85rem] leading-relaxed text-[var(--ink-soft)]">
              {passed
                ? "Hồ sơ của bạn đã vượt ngưỡng đạt của vai trò này. Theo dõi trang tuyển dụng để nhận các bước tiếp theo."
                : "Kết quả dựa trên chính câu trả lời của bạn — không phải lỗi kỹ thuật. Xem phần cần cải thiện bên dưới trước khi dùng lượt thử tiếp theo."}
            </p>
          </div>
          {overall !== null && (
            <div className="text-right">
              <p className="text-[0.66rem] font-bold uppercase tracking-wide text-[var(--ink-soft)]">
                Tổng điểm
              </p>
              <p
                className="tabular text-[2.2rem] font-extrabold leading-none"
                style={{ color: scoreColor(overall / 10) }}
              >
                <CountUpNumber value={overall} decimals={overall % 1 === 0 ? 0 : 1} />
                <span className="text-base text-[var(--ink-soft)]">/100</span>
              </p>
            </div>
          )}
        </div>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
          <ScoreMeter label="Chuyên môn (70%)" value={result.technicalScore} />
          <ScoreMeter label="Kỹ năng mềm (30%)" value={result.softScore} />
          <ScoreMeter label="Tiếng Anh" value={result.englishScore} />
        </div>

        {result.criteria.length > 0 && (
          <div className="mt-4">
            <h3 className="text-sm font-extrabold">Điểm theo tiêu chí</h3>
            <ul className="mt-2 space-y-1.5">
              {result.criteria.map((criterion, index) => (
                <li
                  key={`${criterion.code}-${index}`}
                  className="sketch-border-thin rounded-[10px_12px_10px_12px] bg-[var(--paper)] p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-geist-mono text-[0.72rem] font-bold uppercase tracking-wide">
                      {criterion.code || `Tiêu chí ${index + 1}`}
                    </p>
                    <p className="tabular text-[0.82rem] font-extrabold">
                      {criterion.score.toLocaleString("vi-VN")}
                    </p>
                  </div>
                  {criterion.feedback && (
                    <p className="mt-1 text-[0.78rem] leading-relaxed text-[var(--ink-soft)]">
                      {criterion.feedback}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {(result.strengths.length > 0 || result.weaknesses.length > 0) && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {result.strengths.length > 0 && (
              <div className="rounded-[10px_12px_10px_12px] border-2 border-[color-mix(in_srgb,var(--success)_45%,transparent)] bg-[color-mix(in_srgb,var(--success)_7%,transparent)] p-3">
                <p className="flex items-center gap-1.5 text-[0.7rem] font-bold uppercase tracking-wide text-[var(--success)]">
                  <VStar size={13} /> Điểm mạnh
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[0.8rem] leading-relaxed">
                  {result.strengths.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
            {result.weaknesses.length > 0 && (
              <div className="rounded-[10px_12px_10px_12px] border-2 border-[color-mix(in_srgb,var(--danger)_40%,transparent)] bg-[color-mix(in_srgb,var(--danger)_6%,transparent)] p-3">
                <p className="flex items-center gap-1.5 text-[0.7rem] font-bold uppercase tracking-wide text-[var(--danger)]">
                  <VAlert size={13} /> Cần cải thiện
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[0.8rem] leading-relaxed">
                  {result.weaknesses.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {result.feedback && (
          <blockquote className="mt-4 rounded-[10px_12px_10px_12px] border-l-4 border-[var(--royal)] bg-[var(--paper)] p-3 text-[0.82rem] leading-relaxed">
            {result.feedback}
          </blockquote>
        )}

        {recommendation && (
          <p className="mt-3 rounded-[10px_12px_10px_12px] border-2 border-dashed border-[color-mix(in_srgb,var(--royal)_45%,transparent)] bg-[var(--blue-mist)] p-3 text-[0.8rem] leading-relaxed">
            Hệ thống gợi ý bạn phù hợp hơn với vai trò <b>{recommendation}</b>.
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t-2 border-dashed border-[color-mix(in_srgb,var(--ink)_20%,transparent)] pt-3">
          <p className="text-[0.68rem] text-[var(--ink-faint)]">
            {result.evaluatedAt ? `Chấm lúc ${formatDateTimeVN(result.evaluatedAt)}` : "Đã chấm tự động"}
            {result.evaluationSource ? ` · nguồn ${result.evaluationSource}` : ""}
          </p>
          <div className="flex flex-wrap gap-2">
            <InkButton variant="outline" size="sm" onClick={onReview}>
              <VHistory size={14} /> Xem lại hội thoại
            </InkButton>
            <InkButton variant="royal" size="sm" onClick={onExit}>
              Về hub tuyển dụng
            </InkButton>
          </div>
        </div>
      </SketchCard>
    </div>
  );
}

function InterviewErrorScreen({
  flow,
  onRetry,
  onExit,
  retrying,
}: {
  flow: SubmitFlow;
  onRetry: () => void;
  onExit: () => void;
  retrying: boolean;
}) {
  return (
    <div className="mx-auto w-full max-w-xl py-4">
      <SketchCard hover={false} className="p-6">
        <div className="flex items-start gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-full border-2 border-[var(--ink)] bg-[color-mix(in_srgb,var(--danger)_10%,transparent)] text-[var(--danger)]">
            <VAlert size={22} />
          </span>
          <div className="min-w-0">
            <h2 className="text-xl font-extrabold">Chấm điểm gặp sự cố kỹ thuật</h2>
            <p className="mt-1 text-[0.85rem] leading-relaxed text-[var(--ink-soft)]">
              Đây <b>không phải lỗi của bạn</b> và <b>không phải kết quả không đạt</b>. Toàn bộ câu
              trả lời đã được lưu trên máy chủ. Bạn có thể yêu cầu chấm lại — lần chấm lại
              <b> không tính thêm lượt thử</b> và không làm mất bài.
            </p>
          </div>
        </div>
        {flow.errorCode && (
          <p className="mt-3 font-geist-mono text-[0.7rem] text-[var(--ink-faint)]">
            Mã lỗi: {flow.errorCode}
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-2.5">
          <InkButton variant="royal" size="sm" onClick={onRetry} disabled={retrying}>
            <VRefresh size={15} /> {retrying ? "Đang gửi…" : "Chấm lại ngay"}
          </InkButton>
          <InkButton variant="ghost" size="sm" onClick={onExit}>
            Về hub
          </InkButton>
        </div>
      </SketchCard>
    </div>
  );
}

function InterviewExpiredScreen({
  flow,
  onExit,
}: {
  flow: SubmitFlow;
  onExit: () => void;
}) {
  return (
    <div className="mx-auto w-full max-w-xl py-4">
      <SketchCard hover={false} className="p-6">
        <div className="flex items-start gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-full border-2 border-[var(--ink)] bg-[var(--paper)] text-[var(--ink-soft)]">
            <VTimer size={22} />
          </span>
          <div className="min-w-0">
            <h2 className="text-xl font-extrabold">Phiên đã hết thời gian</h2>
            <p className="mt-1 text-[0.85rem] leading-relaxed text-[var(--ink-soft)]">
              Đồng hồ máy chủ đã đóng phiên trước khi bài được nộp, nên lần này không có điểm.
              Liên hệ giảng viên phụ trách nếu bạn cần xếp lịch mới.
            </p>
            {flow.message && (
              <p className="mt-2 text-[0.78rem] text-[var(--ink-faint)]">{flow.message}</p>
            )}
          </div>
        </div>
        <div className="mt-4">
          <InkButton variant="ghost" size="sm" onClick={onExit}>
            Về hub
          </InkButton>
        </div>
      </SketchCard>
    </div>
  );
}

export function InterviewRoom({
  sessionId,
  onExit,
  onFinished,
}: {
  sessionId: string;
  onExit: () => void;
  /** Báo hub tải lại (nộp bài / tạo mới làm đổi trạng thái). */
  onFinished: () => void;
}) {
  const convQ = useApi<ConversationView>(() => getInterviewConversation(sessionId), [sessionId]);
  const questionsQ = useApi(() => getInterviewQuestions(sessionId), [sessionId]);

  const [viewOverride, setViewOverride] = useState<ConversationView | null>(null);
  /* view = phản hồi gần nhất của hành động (ưu tiên) hoặc lần tải đầu. */
  const view = viewOverride ?? convQ.data ?? null;
  const session = view?.session ?? null;

  const [answerText, setAnswerText] = useState("");
  const [pendingAnswer, setPendingAnswer] = useState<{ text: string; saved: boolean } | null>(null);
  const answerInFlight = useRef(false);
  const [clarifyText, setClarifyText] = useState("");
  const [clarifyOpen, setClarifyOpen] = useState(false);
  const [busy, setBusy] = useState<"next" | "save" | "clarify" | "submit" | "retry" | null>(null);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [flow, setFlow] = useState<SubmitFlow | null>(null);
  const [atBottom, setAtBottom] = useState(true);
  const [review, setReview] = useState(false);
  const [pollNonce, setPollNonce] = useState(0);
  const [mobileRailOpen, setMobileRailOpen] = useState(false);
  const [meetingOpen, setMeetingOpen] = useState(false);
  useEffect(() => {
    try { setMeetingOpen(sessionStorage.getItem(`vintern:interview-view:${sessionId}`) === 'meeting'); } catch { /* View preference is optional. */ }
  }, [sessionId]);
  const toggleMeeting = () => {
    const next = !meetingOpen; setMeetingOpen(next);
    try { sessionStorage.setItem(`vintern:interview-view:${sessionId}`, next ? 'meeting' : 'chat'); } catch { /* SQL remains the state authority. */ }
  };

  const taRef = useRef<HTMLTextAreaElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const forceScrollRef = useRef(true);
  const finishedRef = useRef(onFinished);

  const autoGrowComposer = () => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  };

  useEffect(() => {
    finishedRef.current = onFinished;
  }, [onFinished]);

  const status = session?.status ?? null;
  const flowPhase = flow?.phase ?? null;
  const live = status === "in_progress" && flow === null;
  const fullscreen = useInterviewFullscreen(sessionId, live, status === "cancelled");
  const policyEnded = fullscreen.departures?.ended === true;
  useEffect(() => { if (policyEnded) finishedRef.current(); }, [policyEnded]);
  const camera = useRequiredInterviewCamera(live && (!fullscreen.locked || fullscreen.permissionExit !== null), fullscreen.beginDevicePermission);
  const video = useInterviewVideo(sessionId, live, camera.stream);
  const cameraLocked = live && !fullscreen.locked && !camera.stream;
  const roomLocked = fullscreen.locked || cameraLocked;
  const meetingSuspended = roomLocked && fullscreen.permissionExit !== 'waiting';
  const flowRunning =
    flow !== null &&
    flow.phase !== "completed" &&
    flow.phase !== "expired" &&
    flow.phase !== "evaluation_failed";
  /* Đồng hồ đếm ngược + đồng hồ chờ chấm dùng chung một tick. */
  const now = useNowTick(live || flowRunning);

  /* Khôi phục trạng thái nộp/chấm/kết quả từ máy chủ sau khi tải lại. */
  useEffect(() => {
    if (!status) return;
    setFlow((prev) => {
      if (prev) return prev;
      if (status === "submitted" || status === "evaluating" || status === "completed") {
        return emptyFlow({ phase: "evaluating", backendStatus: status, requestSettled: true });
      }
      if (status === "evaluation_failed") {
        return emptyFlow({ phase: "evaluation_failed", backendStatus: status, requestSettled: true });
      }
      if (status === "expired") {
        return emptyFlow({ phase: "expired", backendStatus: status, requestSettled: true });
      }
      return null;
    });
  }, [status]);

  /* Poll trạng thái thật của phiên khi đang nộp / đang chấm. */
  useEffect(() => {
    if (flowPhase !== "submitting" && flowPhase !== "evaluating") return;
    let cancelled = false;

    const settle = async () => {
      const result = await loadCompletedResult(sessionId);
      if (cancelled) return;
      setFlow((prev) =>
        prev ? { ...prev, phase: "completed", backendStatus: "completed", result } : prev,
      );
      finishedRef.current();
    };

    const check = async () => {
      try {
        const current = await getInterviewSession(sessionId);
        if (cancelled) return;
        if (current.status === "completed") {
          await settle();
          return;
        }
        if (current.status === "evaluation_failed") {
          setFlow((prev) =>
            prev ? { ...prev, phase: "evaluation_failed", backendStatus: current.status } : prev,
          );
          return;
        }
        if (current.status === "expired") {
          setFlow((prev) =>
            prev ? { ...prev, phase: "expired", backendStatus: current.status } : prev,
          );
          return;
        }
        setFlow((prev) =>
          prev ? { ...prev, phase: "evaluating", backendStatus: current.status } : prev,
        );
      } catch {
        /* mạng chập chờn — giữ nguyên và thử lại vòng sau */
      }
    };

    void check();
    const timer = setInterval(() => {
      void check();
    }, 4000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [flowPhase, sessionId, pollNonce]);

  const applyView = (next: ConversationView | null) => {
    if (next) {
      setViewOverride(next);
      setPendingAnswer(null);
    }
  };

  const refreshAll = async () => {
    try {
      const next = await getInterviewConversation(sessionId);
      setViewOverride(next);
      setPendingAnswer(null);
    } catch {
      /* giữ khung hiện tại — useApi reload ở hub */
    }
    questionsQ.reload();
  };

  const askNext = async () => {
    if (busy || !live) return;
    setBusy("next");
    try {
      applyView(await nextInterviewQuestion(sessionId));
    } catch (error) {
      toast.error(interviewErrorMessage(error));
      void refreshAll();
    } finally {
      setBusy(null);
    }
  };

  const askClarify = async (request: string) => {
    if (busy || !live) return false;
    setBusy("clarify");
    try {
      applyView(await clarifyInterviewQuestion(sessionId, request.trim() || undefined));
      setClarifyText("");
      setClarifyOpen(false);
      toast.success("Đã gửi yêu cầu làm rõ");
      return true;
    } catch (error) {
      toast.error(interviewErrorMessage(error));
      return false;
    } finally {
      setBusy(null);
    }
  };

  const applySubmitResponse = (response: InterviewSubmitResponse) => {
    const backendStatus = response.session?.status ?? null;
    if (response.result) {
      setFlow((prev) => ({
        ...(prev ?? emptyFlow({ phase: "evaluating", backendStatus: backendStatus ?? "completed" })),
        phase: "completed",
        backendStatus: backendStatus ?? "completed",
        result: response.result,
        errorCode: response.errorCode,
        requestSettled: true,
      }));
      finishedRef.current();
      return;
    }
    if (backendStatus === "evaluation_failed") {
      setFlow((prev) => ({
        ...(prev ?? emptyFlow({ phase: "evaluating", backendStatus })),
        phase: "evaluation_failed",
        backendStatus,
        errorCode: response.errorCode,
        requestSettled: true,
      }));
      return;
    }
    if (backendStatus === "expired") {
      setFlow((prev) => ({
        ...(prev ?? emptyFlow({ phase: "evaluating", backendStatus })),
        phase: "expired",
        backendStatus,
        requestSettled: true,
      }));
      return;
    }
    setFlow((prev) => ({
      ...(prev ?? emptyFlow({ phase: "evaluating", backendStatus: "submitted" })),
      phase: "evaluating",
      backendStatus: backendStatus ?? "submitted",
      errorCode: response.errorCode,
      requestSettled: true,
    }));
  };

  const submitAll = async () => {
    if (flow || busy) return;
    setSubmitOpen(false);
    setBusy("submit");
    try {
      await video.flush();
      setFlow(emptyFlow({ phase: "submitting", backendStatus: "in_progress" }));
      applySubmitResponse(await submitInterview(sessionId));
    } catch (error) {
      const code = error instanceof ApiError ? error.code : null;
      if (code === "INTERVIEW_EXPIRED") {
        setFlow((prev) =>
          prev
            ? {
                ...prev,
                phase: "expired",
                backendStatus: "expired",
                requestSettled: true,
                message: interviewErrorMessage(error),
              }
            : prev,
        );
      } else if (isDefiniteRejection(error)) {
        setFlow(null);
        toast.error(interviewErrorMessage(error));
        void refreshAll();
      } else {
        /* Không rõ máy chủ đã nhận bài chưa → chuyển sang dò trạng thái thật. */
        setFlow((prev) =>
          prev
            ? {
                ...prev,
                phase: "evaluating",
                requestSettled: true,
                message: interviewErrorMessage(error),
              }
            : prev,
        );
      }
    } finally {
      setBusy(null);
    }
  };

  const retryEvaluation = async () => {
    if (busy) return;
    setBusy("retry");
    setFlow(emptyFlow({ phase: "submitting", backendStatus: "evaluation_failed" }));
    try {
      applySubmitResponse(await retryInterviewEvaluation(sessionId));
    } catch (error) {
      if (isDefiniteRejection(error)) {
        setFlow(
          emptyFlow({
            phase: "evaluation_failed",
            backendStatus: "evaluation_failed",
            requestSettled: true,
            errorCode: error instanceof ApiError ? error.code : null,
          }),
        );
        toast.error(interviewErrorMessage(error));
      } else {
        setFlow((prev) =>
          prev
            ? {
                ...prev,
                phase: "evaluating",
                requestSettled: true,
                message: interviewErrorMessage(error),
              }
            : prev,
        );
      }
    } finally {
      setBusy(null);
    }
  };

  const messages = view?.messages ?? [];
  const msgCount = messages.length;
  const questions = useMemo<InterviewQuestion[]>(
    () => questionsQ.data?.questions ?? [],
    [questionsQ.data],
  );
  const answered = view?.answeredCount ?? 0;
  const totalQ = session?.questionCount ?? questions.length;
  const currentQ = view?.currentQuestion ?? null;
  const currentPhase = phaseMeta(currentQ?.phase ?? null);
  const isFollowUp = currentQ?.kind === "follow_up";
  const aiFailed = currentQ?.status === "failed";
  const questionReady = currentQ?.status === "ready";
  const allAnswered = totalQ > 0 && answered >= totalQ;
  const needQuestion = live && !allAnswered && (!currentQ || currentQ.status === "not_started");
  const secondsLeft = live ? secondsLeftAt(session?.expiresAt ?? null, now) : null;
  const progressPct = totalQ > 0 ? Math.round((answered / totalQ) * 100) : 0;
  const followUpCount = Math.max(0, messages.filter((m) => m.from === "me").length - answered);
  const busyAny = busy !== null;
  const canSend = questionReady && answerText.trim().length > 0 && !busyAny;

  /* Bản đồ câu hỏi: dùng dữ liệu phiên; nếu chưa tải được thì hiện đúng số ô thật. */
  const questionRows = useMemo(() => {
    return Array.from({ length: Math.max(0, totalQ) }, (_, index) => {
      const q = questions.find((item) => item.position === index + 1);
      const active = currentQ?.position === index + 1;
      return {
        key: q?.id ?? `slot-${index + 1}`,
        position: index + 1,
        label: index < answered ? "Đã trả lời" : active ? "Đang hỏi" : "Chưa mở",
        answered: index < answered,
        active,
      };
    });
  }, [questions, totalQ, answered, currentQ?.position]);

  const persistAnswer = async (text: string, persist: () => Promise<unknown>): Promise<boolean> => {
    if (!currentQ || !text || busy || !live || answerInFlight.current) return false;
    answerInFlight.current = true;
    setBusy("save");
    setPendingAnswer({ text, saved: false });
    forceScrollRef.current = true;
    try {
      await persist();
    } catch (error) {
      setPendingAnswer(null);
      toast.error(interviewErrorMessage(error));
      setBusy(null);
      answerInFlight.current = false;
      return false;
    }
    /* Hiển thị ngay; xác nhận lưu độc lập với việc AI tạo câu tiếp theo. */
    setAnswerText("");
    if (taRef.current) taRef.current.style.height = "auto";
    setPendingAnswer({ text, saved: true });
    setBusy("next");
    questionsQ.reload();
    try {
      const saved = await getInterviewConversation(sessionId);
      applyView(saved);
      if (saved.answeredCount < totalQ || saved.currentQuestion) {
        applyView(await nextInterviewQuestion(sessionId));
      }
    } catch (error) {
      toast.error(interviewErrorMessage(error));
      void refreshAll();
    } finally {
      setBusy(null);
      answerInFlight.current = false;
      if (!meetingOpen) taRef.current?.focus();
    }
    return true;
  };
  const saveAnswer = async () => {
    if (!currentQ) return;
    const text = answerText.trim();
    await persistAnswer(text, () => isFollowUp ? answerInterviewFollowUp(sessionId, currentQ.id, text) : saveInterviewAnswer(sessionId, currentQ.id, text));
  };
  const saveMeetingAnswer = async (turn: MeetingDraft, text: string) => {
    if (!currentQ || turn.questionId.toLowerCase() !== currentQ.id.toLowerCase() || turn.kind !== currentQ.kind) return false;
    return persistAnswer(text, () => confirmMeetingTurn(sessionId, turn.id, { expectedVersion: turn.roomVersion, transcriptHash: turn.transcriptHash }));
  };

  const scrollToLatest = (behavior: ScrollBehavior = "smooth") => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
    setAtBottom(true);
  };

  /* Chỉ tự cuộn khi người học đang ở cuối — không giật khi đang đọc lại. */
  useEffect(() => {
    if (msgCount === 0 && !pendingAnswer) return;
    if (!forceScrollRef.current && !atBottom) return;
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: forceScrollRef.current ? "smooth" : "auto",
    });
    forceScrollRef.current = false;
  }, [msgCount, busy, currentQ?.status, atBottom, pendingAnswer]);

  /* Phiên mới: tự mở câu hỏi đầu tiên (lời chào do máy chủ sinh một lần duy nhất). */
  const autoKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!live || roomLocked || busy || !needQuestion) return;
    const key = currentQ?.id ?? "first";
    if (autoKeyRef.current === key) return;
    autoKeyRef.current = key;
    void (async () => {
      setBusy("next");
      try {
        setViewOverride(await nextInterviewQuestion(sessionId));
      } catch (error) {
        toast.error(interviewErrorMessage(error));
      } finally {
        setBusy(null);
      }
    })();
  }, [live, roomLocked, busy, needQuestion, currentQ?.id, sessionId]);

  /* Câu hỏi đang được máy chủ sinh (kể cả câu phụ) → dò lại trạng thái thật. */
  const questionGenerating =
    live && currentQ !== null && (currentQ.status === "generating" || currentQ.status === "not_started");
  useEffect(() => {
    if (!questionGenerating || busy) return;
    let cancelled = false;
    let ticks = 0;
    const timer = setInterval(() => {
      ticks += 1;
      void (async () => {
        try {
          const next = await getInterviewConversation(sessionId);
          if (cancelled) return;
          setViewOverride(next);
          const q = next.currentQuestion;
          if (!q || (q.status !== "generating" && q.status !== "not_started") || ticks >= 24) {
            clearInterval(timer);
          }
        } catch {
          if (ticks >= 24) clearInterval(timer);
        }
      })();
    }, 2500);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [questionGenerating, sessionId, busy]);

  if (convQ.loading && !view) return <LoadingPanel rows={2} label="Đang mở phòng phỏng vấn..." />;
  if (convQ.error && !view) return <ErrorPanel message={convQ.error} onRetry={convQ.reload} />;
  if (!session) return <ErrorPanel message="Không đọc được phiên phỏng vấn." onRetry={convQ.reload} />;

  if (flow && !review) {
    if (flow.phase === "completed") {
      return (
        <InterviewResultScreen
          result={flow.result}
          session={session}
          onExit={onExit}
          onReview={() => setReview(true)}
          onReload={() => {
            setFlow(emptyFlow({ phase: "evaluating", backendStatus: "completed", requestSettled: true }));
            setPollNonce((n) => n + 1);
          }}
        />
      );
    }
    if (flow.phase === "evaluation_failed") {
      return (
        <InterviewErrorScreen
          flow={flow}
          retrying={busy === "retry"}
          onRetry={retryEvaluation}
          onExit={onExit}
        />
      );
    }
    if (flow.phase === "expired") {
      return <InterviewExpiredScreen flow={flow} onExit={onExit} />;
    }
    return (
      <InterviewWaitingScreen
        flow={flow}
        elapsed={Math.max(0, Math.round((now - flow.startedAt) / 1000))}
        onRefresh={() => setPollNonce((n) => n + 1)}
        onExit={onExit}
      />
    );
  }

  const meta = interviewStatusMeta(session.status);
  const meetingMessages = meetingOpen && questionReady && currentQ
    ? messages.filter(message => message.from === 'ai' && message.questionId?.toLowerCase() === currentQ.id.toLowerCase())
    : [];
  // For an unanswered main question the conversation returns its prompt,
  // followed by its saved clarification, if one exists.
  const meetingQuestion: MeetingQuestion | null = questionReady && currentQ && (currentQ.kind === 'main' || currentQ.kind === 'follow_up') ? {
    id: currentQ.id,
    kind: currentQ.kind,
    text: (isFollowUp ? meetingMessages.at(-1)?.text : meetingMessages[0]?.text) ?? '',
    clarification: currentQ.kind === 'main' ? meetingMessages[1]?.text : undefined,
  } : null;

  return (
    <>
    {fullscreen.locked && <InterviewFullscreenGate {...fullscreen} onExit={onExit} />}
    {cameraLocked && <RequiredCameraGate {...camera} videoPolicy={video.policy} videoError={video.error} reloadPolicy={video.reload} onExit={onExit} />}
    <div hidden={roomLocked} inert={roomLocked} className={cn(roomLocked ? "!hidden" : "flex", "flex-col gap-3.5 lg:min-h-[34rem]", !meetingOpen && "lg:h-[calc(100dvh-9.5rem)]")}>
      {/* Thanh tiêu đề phòng */}
      <header className="sticky top-0 z-10 flex shrink-0 flex-wrap items-center gap-3 bg-[var(--paper)] py-2">
        <InkButton variant="ghost" size="sm" onClick={onExit} aria-label="Về hub phỏng vấn">
          <VArrowLeft size={16} /> Hub
        </InkButton>
        <div className="order-first w-full min-w-0 sm:order-none sm:w-auto sm:flex-1">
          <p className="eyebrow">PHÒNG PHỎNG VẤN TRỰC TUYẾN · LẦN {session.attemptNumber ?? "?"}</p>
          <h1 className="flex flex-wrap items-center gap-2 text-lg font-extrabold leading-tight sm:text-xl">
            <SystemIcon name="interview" size={21} className="shrink-0 text-[var(--royal)]" />
            Vai trò {session.roleCode ?? "—"}
            <InkBadge tone={meta.tone} dot={live}>
              {meta.label}
            </InkBadge>
          </h1>
        </div>
        {review && (
          <InkButton variant="outline" size="sm" onClick={() => setReview(false)}>
            <VArrowLeft size={14} /> Về kết quả
          </InkButton>
        )}
        {live && <InkButton variant="outline" size="sm" aria-pressed={meetingOpen} onClick={toggleMeeting}>{meetingOpen ? 'Chuyển về chat' : 'Chuyển sang meeting'}</InkButton>}
        {live && <InkButton variant="royal" size="sm" onClick={() => setSubmitOpen(true)}
          disabled={!allAnswered || !!currentQ || busyAny}
          title={!allAnswered || currentQ ? "Trả lời đủ các câu hỏi để nộp bài" : undefined}>
          <VFlag size={14} /> Nộp bài
        </InkButton>}
        {live && secondsLeft !== null && (
          <div
            className={cn(
              "tabular flex items-center gap-2 rounded-full border-2 px-3.5 py-1.5 text-[0.88rem] font-extrabold shadow-ink-2",
              secondsLeft <= 300
                ? "border-[var(--danger)] bg-[color-mix(in_srgb,var(--danger)_10%,transparent)] text-[var(--danger)]"
                : "border-[var(--ink)] bg-[var(--paper-raised)]",
            )}
            aria-label={`Còn ${clockLabel(secondsLeft)} cho phiên phỏng vấn`}
          >
            <VTimer size={16} />
            {clockLabel(secondsLeft)}
          </div>
        )}
      </header>

      {!meetingOpen && camera.stream && <InterviewCameraPreview stream={camera.stream} compact />}
      {video.policy?.enabled && camera.stream && <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-soft)]">
        <p role={video.error ? "alert" : "status"}>{video.error ?? (video.recording ? "Đang ghi hình camera" : "Đang lưu đoạn video")}</p>
        {video.error && <button type="button" className="underline" onClick={video.reload}>Thử ghi hình lại</button>}
      </div>}
      {meetingOpen && live && <InterviewMeeting key={sessionId} sessionId={sessionId} live={live} disabled={busyAny || meetingSuspended} suspended={meetingSuspended} cameraStream={camera.stream}
        onDevicePermission={fullscreen.beginDevicePermission}
        question={meetingQuestion} messages={messages.map(message => ({ id: message.id, from: message.from === 'me' ? 'me' : 'ai', text: message.text, questionId: message.questionId }))}
        onConfirm={saveMeetingAnswer} onClarify={askClarify} />}
      {meetingOpen && live && <div className="flex flex-wrap items-center gap-3">
        {(needQuestion || aiFailed) && <InkButton variant="royal" size="sm" onClick={askNext} disabled={busyAny}>{aiFailed ? 'Thử tạo lại câu hỏi' : messages.length ? 'Nhận câu hỏi tiếp theo' : 'Nhận câu hỏi đầu tiên'}</InkButton>}
        {busyAny && <p role="status" className="text-sm text-[var(--ink-soft)]">Đang xử lý hội thoại…</p>}
        {aiFailed && <p role="alert" className="text-sm text-[var(--danger)]">Chưa tải được câu hỏi mới. Câu trả lời trước đã được giữ. Bạn có thể thử lại.</p>}
        {allAnswered && !currentQ && <p className="text-sm">Đã trả lời {answered}/{totalQ} câu. Nộp bài để nhận kết quả.</p>}
      </div>}

      {!(meetingOpen && live) && <>
      {/* Thanh tiến độ gọn trên mobile/tablet nhỏ */}
      <div className="flex items-center justify-between gap-3 rounded-[12px_14px_12px_14px] border-2 border-[var(--ink)] bg-[var(--paper-raised)] px-3.5 py-2.5 shadow-ink-2 lg:hidden">
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between text-[0.74rem] font-bold">
            <span className="text-[var(--ink-soft)]">Tiến độ câu hỏi</span>
            <span className="tabular">{answered}/{totalQ || "?"}</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full border border-[var(--ink)] bg-[var(--paper)]">
            <div className="h-full rounded-full bg-[var(--royal)] transition-[width] duration-500" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
        <InkButton
          variant="outline"
          size="sm"
          onClick={() => setMobileRailOpen((open) => !open)}
          aria-expanded={mobileRailOpen}
        >
          {mobileRailOpen ? "Ẩn danh sách" : "Xem câu hỏi"}
        </InkButton>
      </div>

      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(0,1fr)_18.5rem]">
        {/* ------------------------- Cột chat ------------------------- */}
        <section className="flex min-h-[28rem] min-w-0 flex-col overflow-hidden rounded-[16px_18px_16px_18px] border-2 border-[var(--ink)] bg-[var(--paper-raised)] shadow-ink-2 lg:min-h-0">
          <div className="flex shrink-0 items-center gap-2.5 border-b-2 border-dashed border-[color-mix(in_srgb,var(--ink)_22%,transparent)] bg-[var(--paper)] px-4 py-3">
            <span
              aria-hidden="true"
              className="grid size-8 shrink-0 place-items-center rounded-full border-2 border-[var(--ink)] bg-[var(--royal)] text-white dark:text-[#101018]"
            >
              <VBot size={15} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[0.82rem] font-extrabold">Người phỏng vấn trực tuyến</p>
              <p className="truncate text-[0.68rem] text-[var(--ink-soft)]">
                {!live
                  ? "Phiên đã đóng — chỉ xem lại"
                  : allAnswered && !currentQ
                    ? "Đã đủ câu — sẵn sàng nộp bài"
                  : aiFailed
                    ? "Đang gặp sự cố tạo câu hỏi"
                    : busy === "save" || busy === "next"
                      ? "Đang chuẩn bị câu tiếp theo…"
                      : questionReady
                        ? "Đang chờ câu trả lời của bạn"
                        : "Đang soạn câu hỏi…"}
              </p>
            </div>
            {live && currentQ ? (
              <InkBadge tone={isFollowUp ? "amber" : "blue"}>
                {isFollowUp ? "Hỏi thêm" : `Câu ${currentQ.position ?? "?"}/${totalQ || "?"}`}
              </InkBadge>
            ) : (
              <InkBadge tone={allAnswered ? "green" : "neutral"}>
                {allAnswered ? "Đủ câu" : `${answered}/${totalQ || "?"}`}
              </InkBadge>
            )}
          </div>

          <div className="relative min-h-0 flex-1">
            <div
              ref={scrollRef}
              role="log"
              aria-live="polite"
              aria-label="Hội thoại phỏng vấn trực tuyến"
              onScroll={(event) => {
                const el = event.currentTarget;
                setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 64);
              }}
              className="paper-grid h-full space-y-4 overflow-y-auto p-4 [scrollbar-width:thin] sm:p-5"
            >
              <AnimatePresence initial={false}>
                {messages.map((m) => (
                  <ChatBubble key={m.id} from={m.from} text={m.text} at={m.at} />
                ))}
              </AnimatePresence>
              {pendingAnswer && (
                <div>
                  <ChatBubble from="me" text={pendingAnswer.text} at={null} />
                  <p role="status" className="mt-1 text-right text-[0.7rem] text-[var(--ink-soft)]">
                    {pendingAnswer.saved ? "Đã lưu câu trả lời" : "Đang lưu câu trả lời…"}
                  </p>
                </div>
              )}

              {(busy === "save" || busy === "next" || currentQ?.status === "generating") && (
                <TypingBubble />
              )}

              {needQuestion && (
                <div className="flex flex-col items-center gap-3 py-10 text-center">
                  <span className="grid size-14 place-items-center rounded-[14px_17px_15px_16px] border-2 border-[var(--ink)] bg-[var(--royal)] text-white shadow-ink-3 dark:text-[#101018]">
                    <VBot size={26} />
                  </span>
                  <p className="max-w-72 font-hand text-xl leading-snug text-[var(--ink-soft)]">
                    {messages.length === 0
                      ? "Sẵn sàng chưa? Bấm để nhận câu hỏi đầu tiên — đồng hồ đã chạy từ lúc mở phiên."
                      : "Câu hỏi trước đã lưu. Bấm để nhận câu hỏi tiếp theo."}
                  </p>
                  <InkButton variant="royal" size="md" onClick={askNext} disabled={busyAny}>
                    <VPlay size={16} />
                    {messages.length === 0 ? "Nhận câu hỏi đầu tiên" : "Nhận câu hỏi tiếp theo"}
                  </InkButton>
                </div>
              )}

              {aiFailed && live && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[10px_12px_10px_12px] border-2 border-dashed border-[color-mix(in_srgb,var(--danger)_55%,transparent)] bg-[color-mix(in_srgb,var(--danger)_7%,transparent)] p-3.5"
                >
                  <VAlert size={16} className="shrink-0 text-[var(--danger)]" />
                  <p className="min-w-0 flex-1 text-[0.8rem] font-semibold leading-relaxed">
                    Câu hỏi chưa tạo được
                    {currentQ?.errorCode ? ` (mã ${currentQ.errorCode})` : ""} — dịch vụ tạo câu
                    hỏi đang bận. Câu trả lời trước của bạn vẫn được giữ.
                  </p>
                  <InkButton variant="outline" size="sm" onClick={askNext} disabled={busyAny}>
                    <VRefresh size={14} /> Thử lại
                  </InkButton>
                </div>
              )}
            </div>

            {!atBottom && (
              <button
                type="button"
                onClick={() => scrollToLatest()}
                className="focus-ink absolute bottom-3.5 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 rounded-full border-2 border-[var(--ink)] bg-[var(--paper-raised)] px-3.5 py-1.5 text-[0.75rem] font-bold shadow-ink-2 transition-transform hover:-translate-y-0.5"
              >
                <VChevronDown size={14} /> Về mới nhất
              </button>
            )}
          </div>

          {/* Ô trả lời + hành động */}
          <div className="shrink-0 border-t-2 border-dashed border-[color-mix(in_srgb,var(--ink)_22%,transparent)] bg-[var(--paper)] p-3 sm:p-4">
            {live && questionReady && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <InkBadge tone={isFollowUp ? "amber" : "blue"}>
                    {isFollowUp ? "Hỏi thêm" : `Câu ${currentQ?.position ?? "?"}/${totalQ || "?"}`}
                  </InkBadge>
                  {currentPhase && <InkBadge tone={currentPhase.tone}>{currentPhase.label}</InkBadge>}
                  <span
                    className={cn(
                      "tabular ml-auto text-[0.68rem] font-semibold",
                      answerText.length >= 4500 ? "text-[var(--warning)]" : "text-[var(--ink-faint)]",
                    )}
                  >
                    {answerText.length}/5000
                  </span>
                </div>
                <div className="flex items-end gap-2.5">
                  <textarea
                    ref={taRef}
                    value={answerText}
                    onChange={(event) => {
                      setAnswerText(event.target.value.slice(0, 5000));
                      autoGrowComposer();
                    }}
                    disabled={busyAny}
                    onKeyDown={(event) => {
                      if (
                        event.key === "Enter" &&
                        !event.shiftKey &&
                        !event.nativeEvent.isComposing
                      ) {
                        event.preventDefault();
                        if (canSend) void saveAnswer();
                      }
                    }}
                    rows={2}
                    maxLength={5000}
                    placeholder={
                      isFollowUp
                        ? "Trả lời ngắn gọn, đúng trọng tâm câu hỏi thêm…"
                        : "Viết câu trả lời của bạn — càng cụ thể càng tốt…"
                    }
                    aria-label="Ô câu trả lời phỏng vấn"
                    className="focus-ink max-h-44 min-h-[3.25rem] w-full min-w-0 flex-1 resize-none overflow-y-auto rounded-[12px_14px_12px_14px] border-2 border-[var(--ink)] bg-[var(--paper-raised)] px-3.5 py-2.5 text-[0.87rem] leading-relaxed outline-none placeholder:text-[var(--ink-faint)] disabled:cursor-wait disabled:opacity-70 [scrollbar-width:thin]"
                  />
                  <InkButton
                    variant="royal"
                    size="md"
                    onClick={saveAnswer}
                    disabled={!canSend}
                    aria-label="Gửi câu trả lời"
                    className="min-h-[3.25rem] shrink-0 px-4"
                  >
                    {busy === "save" || busy === "next" ? (
                      <span className="spinner-ink" aria-hidden="true" />
                    ) : (
                      <VSend size={16} />
                    )}
                    <span className="hidden sm:inline">
                      {busy === "save" ? "Đang lưu…" : busy === "next" ? "Đang gửi…" : "Gửi"}
                    </span>
                  </InkButton>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.68rem] text-[var(--ink-faint)]">
                  <span>
                    <b>Enter</b> gửi · <b>Shift+Enter</b> xuống dòng
                  </span>
                  {!meetingOpen && !isFollowUp && (
                    <button
                      type="button"
                      onClick={() => setClarifyOpen((open) => !open)}
                      className="ml-auto font-semibold text-[var(--royal)] underline decoration-dotted underline-offset-2"
                    >
                      {clarifyOpen ? "Đóng phần làm rõ" : "Chưa rõ câu hỏi?"}
                    </button>
                  )}
                </div>
                {!meetingOpen && clarifyOpen && !isFollowUp && (
                  <div className="flex flex-wrap items-end gap-2 rounded-[10px_12px_10px_12px] border-2 border-dashed border-[color-mix(in_srgb,var(--ink)_38%,transparent)] bg-[var(--paper-raised)] p-2.5">
                    <input
                      value={clarifyText}
                      onChange={(event) => setClarifyText(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Escape") {
                          setClarifyOpen(false);
                        } else if (event.key === "Enter" && !busyAny) {
                          event.preventDefault();
                          void askClarify(clarifyText);
                        }
                      }}
                      maxLength={300}
                      placeholder="Nhập phần bạn chưa rõ (không bắt buộc)…"
                      aria-label="Nhập yêu cầu làm rõ câu hỏi"
                      className="focus-ink min-h-9 w-full min-w-0 flex-1 rounded-[8px_10px_8px_10px] border-2 border-[var(--ink)] bg-[var(--paper)] px-3 py-1.5 text-[0.8rem] leading-snug outline-none placeholder:text-[var(--ink-faint)]"
                    />
                    <InkButton variant="outline" size="sm" onClick={() => { void askClarify(clarifyText); }} disabled={busyAny}>
                      <VInfo size={14} /> {busy === "clarify" ? "Đang hỏi…" : "Làm rõ"}
                    </InkButton>
                  </div>
                )}
              </div>
            )}

            {live && allAnswered && !currentQ && (
              <div className="flex flex-wrap items-center gap-3">
                <p className="min-w-0 flex-1 text-[0.82rem] font-semibold leading-relaxed">
                  Bạn đã trả lời đủ{" "}
                  <b className="tabular">
                    {answered}/{totalQ}
                  </b>{" "}
                  câu. Nộp bài để hệ thống đánh giá tự động.
                </p>
              </div>
            )}

            {live && !questionReady && !allAnswered && !needQuestion && (
              <p className="flex items-center gap-2 text-[0.78rem] text-[var(--ink-soft)]">
                <span className="inline-flex items-center gap-1" aria-hidden="true">
                  <span className="h-1.5 w-1.5 animate-blink-dot rounded-full bg-[var(--ink-soft)]" />
                  <span
                    className="h-1.5 w-1.5 animate-blink-dot rounded-full bg-[var(--ink-soft)]"
                    style={{ animationDelay: "0.2s" }}
                  />
                  <span
                    className="h-1.5 w-1.5 animate-blink-dot rounded-full bg-[var(--ink-soft)]"
                    style={{ animationDelay: "0.4s" }}
                  />
                </span>
                {aiFailed
                  ? "Không tạo được câu hỏi — bấm “Thử lại” ở trên."
                  : "Đang chuẩn bị câu hỏi tiếp theo…"}
              </p>
            )}

            {!live && (
              <p className="flex flex-wrap items-center gap-2 text-[0.78rem] font-semibold text-[var(--ink-soft)]">
                <VInfo size={14} /> Phiên đã đóng — bạn chỉ xem lại được hội thoại.
              </p>
            )}
          </div>
        </section>

        {/* ------------------------- Sidebar phải ------------------------- */}
        <aside
          className={cn(
            "min-h-0 overflow-y-auto rounded-[16px_18px_16px_18px] border-2 border-[var(--ink)] bg-[var(--paper)] p-4 shadow-ink-2 [scrollbar-width:thin] lg:block",
            mobileRailOpen ? "block" : "hidden",
          )}
        >
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-[0.68rem] font-bold uppercase tracking-wide text-[var(--ink-soft)]">
              Tiến độ câu chính
            </p>
            <p className="tabular text-[0.85rem] font-extrabold">
              {answered}/{totalQ || "?"}
            </p>
          </div>
          {followUpCount > 0 && (
            <p className="mt-2 text-[0.72rem] text-[var(--ink-soft)]">{followUpCount} câu hỏi thêm đã trả lời (ngoài {totalQ} câu chính).</p>
          )}
          <div className="mt-1.5 h-2 overflow-hidden rounded-full border-2 border-[var(--ink)] bg-[var(--paper-raised)]">
            <div
              className="h-full rounded-full bg-[var(--royal)] transition-[width] duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {questionRows.length > 0 ? (
            <ol className="mt-3 space-y-1">
              {questionRows.map((row) => (
                <li
                  key={row.key}
                  className={cn(
                    "flex items-center gap-2 rounded-[8px_10px_8px_10px] border-2 px-2 py-1.5 text-[0.74rem] font-semibold",
                    row.active
                      ? "border-[var(--royal)] bg-[var(--blue-mist)] text-[var(--ink)]"
                      : "border-transparent text-[var(--ink-soft)]",
                  )}
                  aria-current={row.active ? "step" : undefined}
                >
                  {row.answered ? (
                    <VCircleCheck size={13} className="shrink-0 text-[var(--success)]" />
                  ) : (
                    <VCircleDot size={13} className="shrink-0 text-[var(--ink-faint)]" />
                  )}
                  <span className="tabular shrink-0">#{row.position || "?"}</span>
                  <span className="min-w-0 truncate">{row.label}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-3 text-[0.72rem] text-[var(--ink-faint)]">Chưa có bộ câu hỏi.</p>
          )}

          <div className="mt-3 space-y-2 border-t-2 border-dashed border-[color-mix(in_srgb,var(--ink)_20%,transparent)] pt-3">
            {live && !allAnswered && (
                  <p className="text-[0.68rem] leading-relaxed text-[var(--ink-faint)]">
                    Còn <b>{Math.max(0, totalQ - answered)}</b> câu chưa trả lời — trả lời đủ mới
                    nộp được.
                  </p>
            )}
            {review && (
              <InkButton
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => setReview(false)}
              >
                Về kết quả
              </InkButton>
            )}
            <p className="flex items-start gap-1.5 text-[0.65rem] leading-relaxed text-[var(--ink-faint)]">
              <VInfo size={12} className="mt-0.5 shrink-0" /> Sau khi nộp bài, bạn có thể xem lại câu trả lời và kết quả.
            </p>
          </div>
        </aside>
      </div>

      </>}
      {/* Xác nhận nộp bài — số liệu thật từ phiên hiện tại */}
      <Dialog open={submitOpen && !roomLocked} onOpenChange={setSubmitOpen}>
        <DialogContent
          aria-describedby={undefined}
          className="rounded-[16px_18px_16px_18px] border-2 border-[var(--ink)] bg-[var(--paper)] p-6 shadow-ink-6 sm:max-w-lg"
        >
          <DialogHeader className="text-left">
            <DialogTitle className="font-hand text-2xl">Nộp bài phỏng vấn?</DialogTitle>
          </DialogHeader>
          <dl className="mt-2 grid grid-cols-3 gap-2.5 text-center">
            {[
              { label: "Đã trả lời", value: `${answered}/${totalQ || "?"}` },
              { label: "Hỏi thêm", value: String(followUpCount) },
              { label: "Còn lại", value: secondsLeft !== null ? clockLabel(secondsLeft) : "—" },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-[10px_12px_10px_12px] border-2 border-dashed border-[color-mix(in_srgb,var(--ink)_26%,transparent)] bg-[var(--paper-raised)] p-2"
              >
                <dt className="text-[0.62rem] font-bold uppercase tracking-wide text-[var(--ink-soft)]">
                  {item.label}
                </dt>
                <dd className="tabular mt-0.5 text-[0.95rem] font-extrabold">{item.value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-[0.82rem] leading-relaxed text-[var(--ink-soft)]">
            Sau khi nộp, bạn <b>không thể sửa</b> câu trả lời. Máy chủ chấm tự động (tổng = 70%
            chuyên môn + 30% kỹ năng mềm; đạt khi tổng <b>trên 70</b>). Bạn sẽ thấy màn hình chờ
            chấm và kết quả ngay sau đó.
          </p>
          {secondsLeft !== null && secondsLeft <= 300 && (
            <p className="mt-2 flex items-center gap-1.5 text-[0.78rem] font-semibold text-[var(--danger)]">
              <VAlert size={14} /> Chỉ còn {clockLabel(secondsLeft)} — nộp ngay trước khi hết giờ.
            </p>
          )}
          <div className="mt-4 flex flex-wrap justify-end gap-2.5">
            <InkButton variant="ghost" size="sm" onClick={() => setSubmitOpen(false)}>
              Xem lại đã
            </InkButton>
            <InkButton variant="royal" size="sm" onClick={submitAll} disabled={busy === "submit"}>
              <VFlag size={15} /> Nộp bài
            </InkButton>
          </div>
        </DialogContent>
      </Dialog>
    </div>
    </>
  );
}

/* ============================== MÀN CHÍNH ============================== */

export default function StudentRecruitment() {
  const meQ = useApi<RecruitmentMe>(() => getMyRecruitment(), []);
  const historyQ = useApi<InterviewHistoryItem[]>(() => listMyInterviews(), []);
  const rolesQ = useApi<CareerRole[]>(() => listPublicCareerRoles(), []);
  const resultQ = useApi<RecruitmentResult | null>(() => getMyRecruitmentResult(), []);

  const [activeId, setActiveId] = useState<string | null>(null);
  const [roleBusy, setRoleBusy] = useState(false);
  const [startBusy, setStartBusy] = useState(false);
  const [startOpen, setStartOpen] = useState(false);

  const me = meQ.data;
  const roles = rolesQ.data ?? [];
  const nextEligibleAt = me?.nextEligibleAt;
  const reloadRecruitment = meQ.reload;
  useEffect(() => {
    if (!nextEligibleAt) return;
    const remaining = Date.parse(nextEligibleAt) - Date.now();
    if (!Number.isFinite(remaining) || remaining <= 0) return;
    const timer = setTimeout(reloadRecruitment, Math.min(remaining + 250, 2_147_483_647));
    return () => clearTimeout(timer);
  }, [nextEligibleAt, reloadRecruitment]);
  const failedOnDeparture = me?.interviewEndReason === 'FULLSCREEN_DEPARTURE_LIMIT' ||
    (me?.status === 'interview_in_progress' && !!historyQ.data?.some(item => item.status === 'cancelled' &&
      item.endReason === 'FULLSCREEN_DEPARTURE_LIMIT' && item.id.toLowerCase() === me.currentInterviewSessionId?.toLowerCase()));

  /* Vào thẳng phiên đang mở khi có currentInterviewSessionId (chọn theo history). */
  const liveSession = useMemo(
    () => failedOnDeparture ? null : (historyQ.data ?? []).find((it) => it.status === "in_progress") ?? null,
    [failedOnDeparture, historyQ.data],
  );

  /* Tải lại trang giữa phiên: tự vào lại phiên đang mở / đang chấm (trạng thái từ BE). */
  const [resumeDismissed, setResumeDismissed] = useState<string | null>(null);
  const [latchedId, setLatchedId] = useState<string | null>(null);
  const resumedId = useMemo(() => {
    const current = me?.currentInterviewSessionId;
    if (failedOnDeparture || !current || current === resumeDismissed) return null;
    const item = (historyQ.data ?? []).find(
      (it) => it.id.toLowerCase() === current.toLowerCase(),
    );
    return item && ["in_progress", "submitted", "evaluating", "evaluation_failed"].includes(item.status)
      ? current
      : null;
  }, [failedOnDeparture, me?.currentInterviewSessionId, historyQ.data, resumeDismissed]);
  const roomId = activeId ?? latchedId ?? resumedId;

  /* Giữ phòng đang mở kể cả khi dữ liệu hub đổi trạng thái (nộp/chấm xong). */
  useEffect(() => {
    if (!resumedId || latchedId === resumedId) return;
    const id = resumedId;
    void Promise.resolve().then(() => setLatchedId(id));
  }, [resumedId, latchedId]);

  const changeRole = async (code: string) => {
    setRoleBusy(true);
    try {
      await selectRecruitmentRole(code);
      const role = roles.find((r) => r.code === code);
      toast.success(`Đã đổi vai trò ứng tuyển thành ${role?.label ?? code}`);
      meQ.reload();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setRoleBusy(false);
    }
  };

  const startNew = async () => {
    setStartBusy(true);
    setStartOpen(false);
    try {
      const session = await startInterview();
      toast.success("Đã mở phiên phỏng vấn mới — đồng hồ đang chạy!");
      setActiveId(session.id);
      historyQ.reload();
      meQ.reload();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setStartBusy(false);
    }
  };

  /* ------------------------- Màn phòng phỏng vấn ------------------------- */
  if (roomId) {
    return (
      <InterviewRoom
        sessionId={roomId}
        onExit={() => {
          setResumeDismissed(roomId);
          setActiveId(null);
          setLatchedId(null);
          historyQ.reload();
          meQ.reload();
          resultQ.reload();
        }}
        onFinished={() => {
          historyQ.reload();
          meQ.reload();
          resultQ.reload();
        }}
      />
    );
  }

  /* ------------------------------ Màn hub ------------------------------ */
  const schedule = me?.interviewSchedule;
  const managed = schedule?.managed === true;
  const phase = typeof schedule?.phase === "string" ? schedule.phase : null;
  const begins = typeof schedule?.startsAt === "string" ? schedule.startsAt : null;
  const deadline = typeof schedule?.deadlineAt === "string" ? schedule.deadlineAt : null;
  const scheduleFailed = phase === "started" && failedOnDeparture;
  const scheduleLabels: Record<string, string> = { waiting: "Chờ đến giờ", ready: "Có thể vào phỏng vấn", started: "Đã bắt đầu", cancelled: "Lịch đã hủy", no_show: "Đã quá giờ vào phòng" };
  const passed = me?.status === "recruited" || me?.status === "passed";
  const retryWait = me?.nextEligibleAt && countdownVN(me.nextEligibleAt);
  const canStart = Boolean(me && !passed &&
    (me.attemptsRemaining == null || me.attemptsRemaining > 0) &&
    !retryWait && (managed ? phase === "ready" : me.selectedRole));

  return (
    <div className="space-y-5">
      <PageHeading
        eyebrow="Tuyển dụng"
        title="Phỏng vấn trực tuyến"
        sub="Xem lịch, vào phòng đúng giờ và theo dõi kết quả từng lượt."
      />

      {managed && <SketchCard hover={false} className="space-y-2 p-5">
        <h2 className="text-lg font-bold">Lịch phỏng vấn</h2>
        {phase && <InkBadge tone={scheduleFailed ? "red" : phase === "ready" ? "green" : "blue"}>{scheduleFailed ? "Đã kết thúc — Không đạt" : scheduleLabels[phase] ?? phase}</InkBadge>}
        {begins && <p>Bắt đầu {formatDateTimeVN(begins)}</p>}
        {deadline && !scheduleFailed && <p>Hạn vào phòng {formatDateTimeVN(deadline)}</p>}
        {scheduleFailed && (me?.attemptsRemaining ?? 0) > 0 && <p>{retryWait && nextEligibleAt
          ? `Có thể phỏng vấn lại từ ${formatDateTimeVN(nextEligibleAt)} khi có lịch hẹn mới.`
          : "Bạn còn lượt phỏng vấn. Lượt tiếp theo cần lịch hẹn mới từ người phụ trách."}</p>}
        {typeof schedule?.roleName === "string" && <p>Vị trí {schedule.roleName}</p>}
        <InkButton variant="outline" size="sm" onClick={meQ.reload}>Kiểm tra lại lịch</InkButton>
      </SketchCard>}

      {meQ.loading && <LoadingPanel rows={2} label="Đang mở hồ sơ ứng tuyển..." />}
      {!meQ.loading && meQ.error && <ErrorPanel message={meQ.error} onRetry={meQ.reload} />}
      {!meQ.loading && !meQ.error && me && (
        <StatusHero me={me} roles={managed ? [] : roles} onRoleChange={changeRole} roleBusy={roleBusy} failedOnDeparture={failedOnDeparture} />
      )}

      {/* CTA vào phiên đang mở / bắt đầu phiên mới */}
      {!meQ.loading && !meQ.error && !historyQ.loading && me && (
        <div className="flex flex-wrap items-center gap-3">
          {liveSession ? (
            <InkButton variant="royal" size="lg" onClick={() => setActiveId(liveSession.id)}>
              <VPlay size={17} /> Vào phiên đang mở (lần {liveSession.attemptNumber ?? "?"})
            </InkButton>
          ) : scheduleFailed ? null : (
            <InkButton
              variant="royal"
              size="lg"
              onClick={() => setStartOpen(true)}
              disabled={startBusy || !canStart}
              title={canStart ? undefined : "Đang chờ thời gian thi lại hoặc đã hết lượt"}
            >
              {startBusy ? null : <VSparkles size={17} />} Bắt đầu
              phỏng vấn mới
            </InkButton>
          )}
          {retryWait && (
            <InkBadge tone="amber">
              <VHourglass size={13} /> chờ {retryWait} trước khi thi lại
            </InkBadge>
          )}
          {passed && (
            <span className="inline-flex rotate-[-4deg]">
              <StampMoc tone="blue" rotate={-4} className="!text-[0.8rem]">
                <VMedal size={13} className="mr-1 inline" /> TRÚNG TUYỂN
              </StampMoc>
            </span>
          )}
        </div>
      )}

      {/* Kết quả */}
      {(failedOnDeparture || (!resultQ.loading && !resultQ.error)) && (
        <ResultCard result={resultQ.data ?? null} failedOnDeparture={failedOnDeparture} />
      )}
      {!failedOnDeparture && !resultQ.loading && resultQ.error && (
        <NoteCard title="Kết quả tuyển dụng" tone="yellow" rotate={-1}>
          Chưa đọc được kết quả từ máy chủ — thử tải lại trang.
        </NoteCard>
      )}

      {/* Lịch sử phiên */}
      {historyQ.loading && <LoadingPanel rows={1} label="Đang lật sổ lịch sử..." />}
      {!historyQ.loading && historyQ.error && (
        <ErrorPanel message={historyQ.error} onRetry={historyQ.reload} />
      )}
      {!historyQ.loading && !historyQ.error && historyQ.data && (
        <HistoryTable
          items={historyQ.data}
          onEnter={(id) => setActiveId(id)}
        />
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <NoteCard title="Mẹo cho buổi phỏng vấn" tone="mint" tapeVariant="mint" rotate={-0.8}>
          Đọc kỹ câu hỏi, trả lời đúng trọng tâm và kèm ví dụ. Nếu chưa hiểu, bấm{" "}
          <b>Làm rõ</b> — hệ thống sẽ diễn giải lại thay vì để bạn đoán mò.
        </NoteCard>
        <NoteCard title="Đồng hồ & lượt thử" tone="pink" rotate={0.7}>
          Phiên kéo dài <b>30 phút</b> theo đồng hồ máy chủ — quá hạn là mất lượt. Bạn có{" "}
          <b>3 lượt thử</b> cho toàn bộ hành trình ứng tuyển, dùng sau khi ôn kỹ nhé!
        </NoteCard>
      </div>

      {/* Xác nhận bắt đầu phiên mới */}
      <Dialog open={startOpen} onOpenChange={setStartOpen}>
        <DialogContent
          aria-describedby={undefined}
          className="rounded-[16px_18px_16px_18px] border-2 border-[var(--ink)] bg-[var(--paper)] p-6 shadow-ink-6 sm:max-w-md"
        >
          <DialogHeader className="text-left">
            <DialogTitle className="font-hand text-2xl">Bắt đầu phiên phỏng vấn mới?</DialogTitle>
          </DialogHeader>
          <p className="mt-1 text-[0.86rem] leading-relaxed text-[var(--ink-soft)]">
            Mỗi phiên mở là <b>1 lượt thử</b> (bạn còn{" "}
            <b className="tabular">{me?.attemptsRemaining ?? "?"}</b> lượt sau lần này) và đồng hồ
            30 phút bắt đầu chạy ngay. Đảm bảo mạng ổn định và sẵn sàng trước khi bấm.
          </p>
          <div className="mt-5 flex flex-wrap justify-end gap-2.5">
            <InkButton variant="ghost" size="sm" onClick={() => setStartOpen(false)}>
              Để sau
            </InkButton>
            <InkButton variant="royal" size="sm" onClick={startNew} disabled={startBusy}>
              {startBusy ? null : <VTrophy size={15} />} Bắt đầu ngay
            </InkButton>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
