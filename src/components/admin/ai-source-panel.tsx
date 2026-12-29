"use client";

import { useState, type FormEvent } from "react";
import { request } from "@/lib/api/client";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import { SketchCard } from "@/ui-ux/components/notebook/ui";
import { useApi } from "@/ui-ux/lib/use-api";
import { useApp } from "@/ui-ux/lib/store";
import { LocalAiConfiguration } from "./local-ai-configuration";

const labels = {
  deployment: "Theo cấu hình máy chủ",
  ollama: "Ollama · chạy tại chỗ",
  gemini: "Google Gemini",
  openai: "OpenAI · dòng mô hình GPT",
  compatible: "Dịch vụ tương thích OpenAI",
  shopaikey: "ShopAIKey",
  mock: "Nguồn kiểm thử",
} as const;
type Source = "deployment" | "ollama" | "shopaikey" | "gemini" | "openai" | "compatible";
type SourceView = {
  configured: { version: number; provider: Source; model?: string; connection?: string; savedKeys: string[] } | null;
  activeProvider: keyof typeof labels | null;
  activeVersion: number;
  cloudAllowed: boolean;
  encryptionReady: boolean;
  configurationError: boolean;
  connections: { id: string; label: string }[];
};
const read = (value: unknown) => value as SourceView;
const inputClass = "min-h-11 w-full min-w-0 rounded-lg border border-[var(--ink)]/30 bg-[var(--paper)] px-3 py-2";
const instructions: Record<Source, readonly string[]> = {
  deployment: ["Dùng cấu hình đã được người vận hành chuẩn bị, ví dụ ShopAIKey.", "Nếu tên dịch vụ đang chạy đã đúng, bạn có thể tiếp tục sử dụng ngay."],
  ollama: ["Nhập địa chỉ và tên mô hình đã cài trên máy chủ Ollama.", "Kiểm tra mô hình và lưu cấu hình Ollama trước khi chọn Lưu dịch vụ AI."],
  shopaikey: ["Nhập khóa truy cập từ ShopAIKey. V-INTERN dùng các mô hình đã thiết lập cho từng chức năng.", "Chọn Lưu dịch vụ AI rồi khởi động lại dịch vụ để áp dụng."],
  gemini: ["Sao chép mã mô hình và khóa API của dự án từ Google AI Studio.", "Nhập thông tin hoặc để trống khóa nếu máy chủ đã có khóa Gemini, rồi chọn Lưu dịch vụ AI."],
  openai: ["Dùng khóa API của dự án trên OpenAI Platform và mã mô hình GPT được cấp quyền.", "Chọn mô hình hỗ trợ đọc PDF nếu cần chấm bố cục CV. Sau đó chọn Lưu dịch vụ AI."],
  compatible: ["Chọn một kết nối HTTPS đã được người vận hành cho phép.", "Nhập mã mô hình và khóa do dịch vụ cấp, rồi chọn Lưu dịch vụ AI."],
};

export function AiSourcePanel() {
  const editable = useApp(state => Boolean(state.user?.permissions?.includes("settings.update")));
  const query = useApi(() => request("/admin/ai-configuration/source", read), []);
  return <SketchCard as="section" hover={false} className="space-y-3 p-4 sm:p-5">
    <h2 className="text-lg font-extrabold">Dịch vụ AI</h2>
    {query.loading ? <p role="status">Đang tải cấu hình…</p> : query.error ? <p role="alert">{query.error} <InkButton onClick={query.reload}>Thử lại</InkButton></p> :
      query.data && <SourceForm initial={query.data} key={query.data.configured?.version ?? -1} editable={editable} />}
  </SketchCard>;
}

function SourceForm({ initial, editable }: { initial: SourceView; editable: boolean }) {
  const [view, setView] = useState(initial);
  const [selection, setSelection] = useState<Source>(initial.configured?.provider ?? "deployment");
  const [connection, setConnection] = useState(initial.configured?.connection ?? "");
  const [model, setModel] = useState(initial.configured?.model ?? "");
  const [apiKey, setApiKey] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const needsModel = selection === "gemini" || selection === "openai" || selection === "compatible";
  const cloud = needsModel || selection === "shopaikey";
  const pending = view.configured && view.configured.version !== view.activeVersion;
  const savedKey = view.configured?.savedKeys.includes(selection === "compatible" ? `compatible:${connection}` : selection);
  const standardChoices: Source[] = view.cloudAllowed ? ["deployment", "ollama", "shopaikey", "gemini", "openai", "compatible"] : ["deployment", "ollama"];

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      setView(await request("/admin/ai-configuration/source", read, { method: "PUT", body: {
        version: view.configured?.version ?? 0, provider: selection,
        ...(needsModel && { model: model.trim() }),
        ...(selection === "compatible" && { connection }),
        ...(cloud && apiKey && { apiKey: apiKey.trim() }),
      } }));
      setApiKey("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Chưa lưu được dịch vụ AI.");
    } finally { setBusy(false); }
  }

  return <>
    <p className="text-sm">Đang sử dụng <strong>{view.activeProvider ? labels[view.activeProvider] ?? view.activeProvider : "Chưa có dịch vụ hoạt động"}</strong></p>
    {pending && <p role="status" className="rounded-lg border border-current/25 p-3 text-sm">Đã lưu lựa chọn <strong>{labels[view.configured!.provider]}</strong>. Nhờ người vận hành khởi động lại dịch vụ V-INTERN để áp dụng.</p>}
    {view.configurationError && <p role="alert">Backend chưa áp dụng được cấu hình đã lưu. Kiểm tra thiết lập trên máy chủ.</p>}
    {editable && view.activeProvider !== "mock" && <>
      <form onSubmit={save} className="grid gap-3 rounded-xl border border-[var(--ink)]/25 p-3 sm:grid-cols-2">
      <div className="grid gap-1 text-sm font-semibold sm:col-span-2">
        <label htmlFor="ai-service-choice">Chọn dịch vụ</label>
        <select id="ai-service-choice" className={inputClass} value={selection} onChange={event => {
          const next = event.target.value as Source;
          setSelection(next);
          setModel(view.configured?.provider === next ? view.configured.model ?? "" : "");
          setConnection(view.configured?.provider === next ? view.configured.connection ?? "" : "");
          setApiKey("");
          setError("");
        }}>
          {standardChoices.map(option => <option key={option} value={option}>{labels[option]}</option>)}
        </select>
      </div>
      <div className="rounded-lg bg-[var(--paper)] p-3 sm:col-span-2">
        <h3 className="text-sm font-bold">Cách dùng {labels[selection]}</h3>
        <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm">{instructions[selection].map(line => <li key={line}>{line}</li>)}</ol>
      </div>
      {selection === "compatible" && <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Kết nối đã đăng ký
        <select className={inputClass} value={connection} onChange={event => { setConnection(event.target.value); setApiKey(""); }} required>
          <option value="">{view.connections.length ? "Chọn kết nối" : "Máy chủ chưa đăng ký kết nối tùy chỉnh"}</option>
          {view.connections.map(item => <option value={item.id} key={item.id}>{item.label}</option>)}
        </select>
      </label>}
      {cloud && <>
        {needsModel && <label className="grid gap-1 text-sm font-semibold">Mã mô hình
          <input maxLength={100} className={inputClass} value={model} onChange={event => setModel(event.target.value)} required />
        </label>}
        <label className="grid gap-1 text-sm font-semibold">Khóa truy cập
          <input type="password" autoComplete="new-password" className={inputClass} maxLength={512}
            placeholder={savedKey ? "Để trống để dùng khóa đã lưu" : "Nhập khóa hoặc dùng khóa máy chủ đã có"}
            value={apiKey} onChange={event => setApiKey(event.target.value)} disabled={!view.encryptionReady} />
        </label>
        {!view.encryptionReady && <p className="text-sm text-[var(--ink-soft)] sm:col-span-2">Muốn lưu khóa từ trang này, người vận hành cần thiết lập khóa mã hóa trên Backend.</p>}
      </>}
      {error && <p role="alert" className="text-sm text-[var(--danger)] sm:col-span-2">{error}</p>}
      <InkButton type="submit" variant="royal" className="w-fit" disabled={busy}>{busy ? "Đang lưu…" : "Lưu dịch vụ AI"}</InkButton>
      </form>
      {selection === "ollama" && <LocalAiConfiguration />}
    </>}
  </>;
}
