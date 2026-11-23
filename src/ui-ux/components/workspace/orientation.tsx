"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { SketchCard } from "@/ui-ux/components/notebook/ui";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import { useApi } from "@/ui-ux/lib/use-api";
import { request } from "@/lib/api/client";

type Question = { text: string; options: string[]; answer?: number };
type Orientation = { version: number; rules: string; questions: Question[] };
const read = (value: unknown) => value as Orientation | null;

export function StudentOrientation({ children }: { children: ReactNode }) {
  const state = useApi(() => request("/orientation/me", read), []);
  if (state.loading) return <p role="status">Đang kiểm tra yêu cầu nội quy…</p>;
  if (state.error) return <p role="alert">{state.error} <InkButton onClick={state.reload}>Thử lại</InkButton></p>;
  return state.data ? <OrientationQuiz key={state.data.version} content={state.data} /> : children;
}

function OrientationQuiz({ content }: { content: Orientation }) {
  const [acknowledged, setAcknowledged] = useState(false);
  const [answers, setAnswers] = useState<number[]>(Array(5).fill(-1));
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
    {result?.passed ? <p role="status">Đã đạt {result.correct}/5. Giảng viên có thể mời bạn vào dự án.</p> : <>
      <p className="text-sm font-semibold">Đã đậu phỏng vấn · Chờ hoàn thành nội quy</p>
      <p className="whitespace-pre-line">{content.rules}</p>
      <form className="space-y-4" onSubmit={submit}>
        <label className="flex items-center gap-2"><input type="checkbox" checked={acknowledged} onChange={event => setAcknowledged(event.target.checked)} />Tôi đã đọc nội quy</label>
        {content.questions.map((question, i) => <fieldset key={i} className="space-y-1">
          <legend className="font-semibold">{i + 1}. {question.text}</legend>
          {question.options.map((option, j) => <label key={j} className="flex items-center gap-2"><input type="radio" name={`orientation-${i}`} checked={answers[i] === j} onChange={() => setAnswers(previous => previous.map((value, index) => index === i ? j : value))} />{option}</label>)}
        </fieldset>)}
        {result && <p role="status">Bạn đúng {result.correct}/5 câu. Đọc lại nội quy và thử lại để đạt ít nhất 4/5.</p>}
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
  if (!state.data) return null;
  return <OrientationEditor key={state.data.version} initial={state.data} />;
}

function OrientationEditor({ initial }: { initial: Orientation }) {
  const [form, setForm] = useState(initial);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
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
      setNotice(`Đã lưu phiên bản ${result.version}.`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Chưa lưu được nội quy."); }
    finally { setBusy(false); }
  }
  return <SketchCard hover={false} className="p-5">
    <details>
      <summary className="cursor-pointer text-lg font-bold">Nội quy và bài kiểm tra</summary>
      <form className="mt-4 space-y-4" onSubmit={save}>
        <label className="block font-semibold">Nội quy<textarea rows={6} required maxLength={4000} className={field} value={form.rules} onChange={event => setForm({ ...form, rules: event.target.value })} /></label>
        {form.questions.map((question, i) => <fieldset key={i} className="space-y-2 rounded-lg border border-dashed p-3">
          <legend className="px-1 font-semibold">Câu {i + 1}</legend>
          <label className="block">Câu hỏi<input required maxLength={300} className={field} value={question.text} onChange={event => update(i, { text: event.target.value })} /></label>
          {question.options.map((option, j) => <label key={j} className="block">Lựa chọn {j + 1}<input required maxLength={200} className={field} value={option} onChange={event => update(i, { options: question.options.map((text, index) => index === j ? event.target.value : text) })} /></label>)}
          <label className="block">Đáp án đúng<select className={field} value={question.answer ?? 0} onChange={event => update(i, { answer: Number(event.target.value) })}>{[0, 1, 2].map(index => <option key={index} value={index}>Lựa chọn {index + 1}</option>)}</select></label>
        </fieldset>)}
        {notice && <p role="status">{notice}</p>}
        {error && <p role="alert">{error}</p>}
        <InkButton type="submit" disabled={busy}>{busy ? "Đang lưu…" : "Lưu nội quy"}</InkButton>
      </form>
    </details>
  </SketchCard>;
}
