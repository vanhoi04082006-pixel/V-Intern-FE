"use client";

import { useEffect, useState } from "react";
import { request } from "@/lib/api/client";
import { InkButton } from "@/ui-ux/components/notebook/reveal";

export type StudentCvInfo = { format: "pdf" | "docx"; revision: number; roundName: string; roleCode: string; createdAt: string };

export function StudentCv({ id, cv }: { id: string; cv: StudentCvInfo | null }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  async function open() {
    if (!cv) return;
    setBusy(true);
    setError("");
    try {
      const bytes = await request(`/performance/interns/${encodeURIComponent(id)}/cv`, value => {
        if (!(value instanceof Blob)) throw new Error("Phản hồi CV không hợp lệ.");
        return value;
      }, { responseType: "cv" });
      setUrl(URL.createObjectURL(cv.format === "pdf" ? new Blob([bytes], { type: "application/pdf" }) : bytes));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Chưa mở được CV.");
    } finally { setBusy(false); }
  }

  return <section className="space-y-2 rounded-xl border border-dashed p-3">
    <h3 className="font-bold">CV ứng tuyển</h3>
    {cv ? <>
      <p className="text-sm">{cv.roundName} · {cv.roleCode} · Bản {cv.revision}{cv.createdAt ? ` · ${new Date(cv.createdAt).toLocaleDateString("vi-VN")}` : ""}</p>
      {!url ? <InkButton type="button" variant="outline" size="sm" onClick={open} disabled={busy}>{busy ? "Đang mở…" : cv.format === "pdf" ? "Xem CV" : "Mở tệp CV"}</InkButton> :
        <div className="space-y-2">
          <a className="font-semibold underline" href={url} download={`cv.${cv.format}`}>Tải CV</a>
          {cv.format === "pdf" && <iframe title="CV ứng tuyển" src={url} className="h-[30rem] w-full rounded-lg border" />}
        </div>}
      {error && <p role="alert">{error}</p>}
    </> : <p className="text-sm">Hồ sơ này chưa có tệp CV để xem.</p>}
  </section>;
}
