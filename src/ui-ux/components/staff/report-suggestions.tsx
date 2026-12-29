"use client";

import { useState, type FormEvent } from "react";
import { request } from "@/lib/api/client";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/ui-ux/components/ui/dialog";

type Audience = "instructor" | "leadership" | "administrator";
type Suggestion = { title: string; purpose: string; indicators: string[] };

export function ReportSuggestionButton() {
  const [audience, setAudience] = useState<Audience>("instructor");
  const [list, setList] = useState<Suggestion[]>([]);
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);

  async function generate(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(false);
    setList([]);
    try {
      const result = await request("/reports/suggestions", value => value as { suggestions: Suggestion[] },
        { method: "POST", body: { audience } });
      setList(result.suggestions);
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }

  return <Dialog>
    <DialogTrigger asChild><InkButton variant="outline">Gợi ý báo cáo</InkButton></DialogTrigger>
    <DialogContent className="max-h-[90dvh] overflow-auto bg-[var(--paper-raised)]">
      <DialogTitle>Gợi ý báo cáo</DialogTitle>
      <DialogDescription>Chọn người đọc để xem đề xuất nội dung phù hợp.</DialogDescription>
      <form onSubmit={generate} className="grid gap-3">
        <label className="grid gap-1 text-sm font-bold">Người nhận
          <select value={audience} disabled={pending} className="rounded-lg border border-current bg-[var(--paper)] px-3 py-2"
            onChange={event => { setAudience(event.target.value as Audience); setList([]); setError(false); }}>
            <option value="instructor">Giảng viên</option>
            <option value="leadership">Lãnh đạo</option>
            <option value="administrator">Quản trị viên</option>
          </select>
        </label>
        <InkButton type="submit" disabled={pending}>{pending ? "Đang chuẩn bị gợi ý…" : "Tạo gợi ý"}</InkButton>
      </form>
      {pending && <p role="status">Đang chuẩn bị gợi ý báo cáo.</p>}
      {error && <p role="alert">Chưa tạo được gợi ý báo cáo. Bạn có thể thử lại.</p>}
      {list.length > 0 && <ul className="space-y-3">
        {list.map((item, index) => <li key={`${item.title}:${index}`} className="rounded-lg border border-current/25 p-3 text-sm">
          <h3 className="font-bold">{item.title}</h3>
          <p className="mt-1">{item.purpose}</p>
          <ul className="mt-2 list-disc pl-5">{item.indicators.map(indicator => <li key={indicator}>{indicator}</li>)}</ul>
        </li>)}
      </ul>}
    </DialogContent>
  </Dialog>;
}
