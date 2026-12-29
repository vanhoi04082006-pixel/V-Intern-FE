"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { SketchCard } from "@/ui-ux/components/notebook/ui";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import { useApi } from "@/ui-ux/lib/use-api";
import { request } from "@/lib/api/client";
import { useApp } from "@/ui-ux/lib/store";
import { StaffPageHeader } from "@/ui-ux/components/staff/staff-kit";

type Question = { text: string; options: string[]; answer?: number };
type Orientation = { version: number; rules: string; questions: Question[]; requiredCorrect?: number };
const read = (value: unknown) => value as Orientation | null;
const minimumCorrect = (content: Orientation) => content.requiredCorrect ?? Math.ceil(content.questions.length * 0.8);

export function StudentOrientation({ children, showLink = false }: { children: ReactNode; showLink?: boolean }) {
  const state = useApi(() => request("/orientation/me", read), []);
  const navigate = useApp(store => store.navigate);
  if (state.loading) return <p role="status">Đang kiểm tra yêu cầu nội quy…</p>;
  if (state.error) return <p role="alert">{state.error} <InkButton onClick={state.reload}>Thử lại</InkButton></p>;
  if (state.data && showLink) return <SketchCard hover={false} className="space-y-3 p-5">
    <h2 className="text-xl font-bold">Bạn cần hoàn thành trắc nghiệm nội quy</h2>
    <p role="status">Bạn đã qua vòng phỏng vấn. Hãy trả lời đúng ít nhất {minimumCorrect(state.data)}/{state.data.questions.length} câu để nhận dự án và mở các mục thực tập.</p>
    <InkButton onClick={() => navigate("overview")}>Làm bài trắc nghiệm</InkButton>
  </SketchCard>;
  return state.data ? <OrientationQuiz key={state.data.version} content={state.data} /> : children;
}

function OrientationQuiz({ content }: { content: Orientation }) {
  const [acknowledged, setAcknowledged] = useState(false);
  const [answers, setAnswers] = useState<number[]>(() => content.questions.map(() => -1));
  const [result, setResult] = useState<{ correct: number; passed: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      setResult(await request("/orientation/me", value => value as { correct: number; passed: boolean }, { method: "POST", body: { version: content.version, acknowledged, answers } }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Chưa gửi được bài kiểm tra.");
    } finally { setBusy(false); }
  }
  return <SketchCard hover={false} className="space-y-4 p-5">
    <h2 className="text-xl font-bold">Nội quy trước khi nhận dự án</h2>
    {result?.passed ? <p role="status">Đã đạt {result.correct}/{content.questions.length}. Giảng viên có thể mời bạn vào dự án.</p> : <>
      <p className="text-sm font-semibold">Đã đậu phỏng vấn · Chờ hoàn thành nội quy</p>
      <p className="whitespace-pre-line">{content.rules}</p>
      <form className="space-y-4" onSubmit={submit}>
        <label className="flex items-center gap-2"><input type="checkbox" checked={acknowledged} onChange={event => setAcknowledged(event.target.checked)} />Tôi đã đọc nội quy</label>
        {content.questions.map((question, i) => <fieldset key={i} className="space-y-1">
          <legend className="font-semibold">{i + 1}. {question.text}</legend>
          {question.options.map((option, j) => <label key={j} className="flex items-center gap-2"><input type="radio" name={`orientation-${i}`} checked={answers[i] === j} onChange={() => setAnswers(previous => previous.map((value, index) => index === i ? j : value))} />{option}</label>)}
        </fieldset>)}
        {result && <p role="status">Bạn đúng {result.correct}/{content.questions.length} câu. Đọc lại nội quy và thử lại để đạt ít nhất {minimumCorrect(content)} câu.</p>}
        {error && <p role="alert">{error}</p>}
        <InkButton type="submit" disabled={busy || !acknowledged || answers.includes(-1)}>{busy ? "Đang chấm…" : result ? "Nộp lại bài" : "Nộp bài"}</InkButton>
      </form>
    </>}
  </SketchCard>;
}

export function AdminOrientation() {
  const state = useApi(() => request("/orientation/admin", read), []);
  if (state.loading) return <p role="status">Đang tải nội quy…</p>;
  if (state.error) return <p role="alert">{state.error} <InkButton onClick={state.reload}>Thử lại</InkButton></p>;
  return <div className="space-y-4">
    <StaffPageHeader eyebrow="Nội quy và thư viện" title="Nội quy và bài kiểm tra" sub="Soạn nội quy và câu hỏi sinh viên cần hoàn thành trước khi nhận dự án." />
    <OrientationEditor key={state.data?.version ?? 0} initial={state.data ?? { version: 0, rules: "", questions: [] }} />
  </div>;
}

function OrientationEditor({ initial }: { initial: Orientation }) {
  const [form, setForm] = useState(initial);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadExample, setLoadExample] = useState(false);
  const field = "w-full rounded-lg border border-[var(--ink)] bg-[var(--paper)] p-2 text-sm";
  const update = (i: number, value: Partial<Question>) => setForm(previous => ({ ...previous, questions: previous.questions.map((question, index) => i === index ? { ...question, ...value } : question) }));
  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { rules, questions } = form;
      const result = await request("/orientation/admin", value => value as { version: number }, { method: "POST", body: { rules, questions } });
      setForm(current => ({ ...current, version: result.version }));
      setNotice(`Đã lưu phiên bản ${result.version}.`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Chưa lưu được nội quy."); }
    finally { setBusy(false); }
  }
  async function applyExample() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const sample = await request("/orientation/admin/example", value => value as Pick<Orientation, "rules" | "questions">);
      setForm(current => ({ ...current, ...sample }));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Chưa tải được bộ mẫu."); }
    finally { setBusy(false); setLoadExample(false); }
  }
  return <SketchCard hover={false} className="p-5">
      <p className="text-sm text-[var(--ink-soft)]">Lưu thay đổi để áp dụng cho sinh viên bắt đầu bài sau đó. Sinh viên đã mở bài tiếp tục làm theo phiên bản của mình.</p>
      <form className="admin-orientation-form mt-4 space-y-4" onSubmit={save}>
        <div className="flex flex-wrap items-center gap-2">
          <strong>{form.questions.length} câu hỏi · Cần đúng {Math.ceil(form.questions.length * 0.8)} câu</strong>
          <InkButton type="button" variant="outline" disabled={busy} onClick={() => setLoadExample(true)}>Dùng bộ mẫu 10 câu</InkButton>
          {loadExample && <>
            <span className="text-sm">Thay nội dung đang chỉnh bằng bộ mẫu?</span>
            <InkButton type="button" size="sm" disabled={busy} onClick={() => void applyExample()}>Dùng bộ mẫu</InkButton>
            <InkButton type="button" size="sm" variant="ghost" disabled={busy} onClick={() => setLoadExample(false)}>Hủy</InkButton>
          </>}
        </div>
        <label className="block font-semibold">Nội quy<textarea rows={6} required maxLength={4000} className={field} value={form.rules} onChange={event => setForm({ ...form, rules: event.target.value })} /></label>
        {form.questions.map((question, i) => <fieldset key={i} className="space-y-2 rounded-lg border border-dashed p-3">
          <legend className="px-1 font-semibold">Câu {i + 1}</legend>
          <label className="block">Câu hỏi<input required maxLength={300} className={field} value={question.text} onChange={event => update(i, { text: event.target.value })} /></label>
          {question.options.map((option, j) => <label key={j} className="block">Lựa chọn {j + 1}<input required maxLength={200} className={field} value={option} onChange={event => update(i, { options: question.options.map((text, index) => index === j ? event.target.value : text) })} /></label>)}
          <label className="block">Đáp án đúng<select className={field} value={question.answer ?? 0} onChange={event => update(i, { answer: Number(event.target.value) })}>{[0, 1, 2].map(index => <option key={index} value={index}>Lựa chọn {index + 1}</option>)}</select></label>
          <InkButton type="button" variant="outline" size="sm" disabled={busy} onClick={() => setForm(current => ({
            ...current, questions: current.questions.filter((_, index) => index !== i),
          }))}>Bỏ câu {i + 1}</InkButton>
        </fieldset>)}
        <InkButton type="button" variant="outline" disabled={busy || form.questions.length >= 20} onClick={() => setForm(current => ({
          ...current, questions: [...current.questions, { text: "", options: ["", "", ""], answer: 0 }],
        }))}>Thêm câu hỏi</InkButton>
        {notice && <p role="status">{notice}</p>}
        {error && <p role="alert">{error}</p>}
        <InkButton type="submit" disabled={busy || !form.questions.length}>{busy ? "Đang lưu…" : "Lưu nội quy"}</InkButton>
      </form>
  </SketchCard>;
}
