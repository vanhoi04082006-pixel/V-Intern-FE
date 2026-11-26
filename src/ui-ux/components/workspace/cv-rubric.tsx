"use client";

import { useState } from "react";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import { number, record, string } from "@/ui-ux/lib/api/parse";
import { useApi } from "@/ui-ux/lib/use-api";
import { request } from "@/lib/api/client";

const labels = { content: "Nội dung", layout: "Bố cục", presentation: "Trình bày", readability: "Khả năng trích xuất" } as const;
type Key = keyof typeof labels;
const keys = Object.keys(labels) as Key[];
type Rules = { threshold: number; criteria: Record<Key, { weight: number; instructions: string }>; examples: string };
type Preview = { score: number | null; assessments: Record<Key, { reason: string }> };

function parsePreview(value: unknown): Preview {
  const body = record(value);
  const assessments = record(body.assessments);
  const assessment = (key: Key) => ({ reason: string(record(assessments[key]).reason) });
  return {
    score: body.score === null ? null : number(body.score),
    assessments: { content: assessment("content"), layout: assessment("layout"), presentation: assessment("presentation"), readability: assessment("readability") },
  };
}
const defaults: Rules = {
  threshold: 60,
  criteria: {
    content: { weight: 45, instructions: "Kiểm tra thông tin liên hệ, đào tạo, kỹ năng và dự án hoặc kinh nghiệm. Ưu tiên đóng góp cá nhân có bằng chứng. Chấp nhận dự án học tập." },
    layout: { weight: 25, instructions: "Kiểm tra thứ tự đọc, phân cấp và phân chia các mục." },
    presentation: { weight: 15, instructions: "Kiểm tra độ dễ đọc, căn chỉnh, độ tương phản và tính nhất quán." },
    readability: { weight: 15, instructions: "Kiểm tra phần chữ bị thiếu, sai ký tự và thứ tự khi trích xuất." },
  },
  examples: "",
};

export function CvRubric({ roundId }: { roundId: string }) {
  const url = `/recruitment-rounds/${roundId}/cv-rubric`;
  const state = useApi(() => request(url, raw => raw as Partial<Rules> & { version?: number }), [url]);
  return <details className="rounded-xl border border-dashed border-[var(--ink)] p-4">
    <summary className="cursor-pointer font-bold">Quy chuẩn sàng lọc CV</summary>
    {state.error ? <p role="alert">{state.error} <InkButton onClick={state.reload}>Thử lại</InkButton></p> :
      state.loading || !state.data ? <p role="status">Đang tải…</p> :
      <Editor key={state.data.version ?? "new"} url={url} saved={state.data} />}
  </details>;
}

function Editor({ url, saved }: { url: string; saved: Partial<Rules> & { version?: number } }) {
  const [rules, setRules] = useState<Rules>({ threshold: saved.threshold ?? defaults.threshold, criteria: saved.criteria ?? defaults.criteria, examples: saved.examples ?? "" });
  const [version, setVersion] = useState(saved.version);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const weight = keys.reduce((sum, key) => sum + rules.criteria[key].weight, 0);
  const valid = weight === 100 && rules.threshold >= 1 && rules.threshold <= 100 && keys.every(key => rules.criteria[key].weight > 0 && rules.criteria[key].instructions.trim().length >= 8);
  const control = "w-full rounded-lg border border-[var(--ink)] bg-[var(--paper)] p-2";
  async function action(previewOnly: boolean) {
    setBusy(true);
    setError("");
    setPreview(null);
    try {
      if (previewOnly && file) {
        const formData = new FormData();
        formData.append("cv", file);
        formData.append("rubric", JSON.stringify(rules));
        setPreview(await request(url + "/preview", parsePreview, { method: "POST", formData }));
      } else {
        const response = await request(url, raw => raw as { version: number }, { method: "POST", body: rules });
        setVersion(response.version);
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Chưa xử lý được quy chuẩn."); }
    finally { setBusy(false); }
  }
  return <form className="mt-3 space-y-3 text-sm" onSubmit={event => { event.preventDefault(); void action(false); }}>
    <p role="status">{version ? `Đang áp dụng phiên bản ${version}.` : "Đợt này chưa bật chấm chất lượng CV."}</p>
    <label className="block">Ngưỡng đạt (trên 100)<input type="number" min={1} max={100} className={control} value={rules.threshold} onChange={event => setRules({ ...rules, threshold: Number(event.target.value) })} /></label>
    {keys.map(key => <fieldset key={key} className="grid gap-2 rounded-lg border border-dashed p-3 sm:grid-cols-[7rem_1fr]">
      <legend className="px-1 font-bold">{labels[key]}</legend>
      <label>Trọng số<input type="number" min={1} max={100} className={control} value={rules.criteria[key].weight} onChange={event => setRules({ ...rules, criteria: { ...rules.criteria, [key]: { ...rules.criteria[key], weight: Number(event.target.value) } } })} /></label>
      <label>Hướng dẫn chấm<textarea required maxLength={1200} rows={2} className={control} value={rules.criteria[key].instructions} onChange={event => setRules({ ...rules, criteria: { ...rules.criteria, [key]: { ...rules.criteria[key], instructions: event.target.value } } })} /></label>
    </fieldset>)}
    <label className="block">Ví dụ chấm<textarea maxLength={2400} rows={3} className={control} value={rules.examples} onChange={event => setRules({ ...rules, examples: event.target.value })} /></label>
    <p>Tổng trọng số {weight}/100</p>
    <label className="block">CV mẫu<input type="file" accept=".pdf,.docx" className={control} onChange={event => setFile(event.target.files?.[0] ?? null)} /></label>
    {preview && <div className="space-y-2" role="status">
      <p className="font-bold">{preview.score === null ? "Chưa đủ dữ liệu để chấm." : `Điểm thử ${preview.score}/100, ${preview.score >= rules.threshold ? "đạt" : "chưa đạt"}.`}</p>
      <ul>{keys.map(key => <li key={key}><strong>{labels[key]}</strong> · {preview.assessments[key].reason}</li>)}</ul>
    </div>}
    {error && <p role="alert">{error}</p>}
    <div className="flex flex-wrap gap-2">
      <InkButton type="button" variant="outline" disabled={busy || !valid || !file} onClick={() => void action(true)}>Chấm thử</InkButton>
      <InkButton type="submit" disabled={busy || !valid}>Công bố quy chuẩn</InkButton>
      {busy && <p role="status">Đang xử lý…</p>}
    </div>
  </form>;
}
