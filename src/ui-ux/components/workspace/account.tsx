"use client";

import { useState } from "react";
import { githubStatus, connectGithub } from "@/lib/api/github";
import { getNotificationPreferences, setNotificationPreference, notificationCategories } from "@/lib/api/outcomes";
import { fetchMe, changePassword } from "@/ui-ux/lib/api/auth";
import type { SessionUser } from "@/ui-ux/lib/types";
import { VLogo } from "@/ui-ux/components/icons/v-icons";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import { InkBadge, SketchCard } from "@/ui-ux/components/notebook/ui";
import { PencilLines, SectionError, SketchInput, StaffPageHeader } from "@/ui-ux/components/staff/staff-kit";
import { useApi } from "@/ui-ux/lib/use-api";
import { ActionError, InkLink, useLiveAction } from "./live-actions";

function ChangePasswordForm() {
  const [mismatch, setMismatch] = useState(false);
  const action = useLiveAction();
  return <form className="space-y-3" onSubmit={(e) => {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    const next = String(fields.get("next"));
    if (next !== fields.get("repeat")) { setMismatch(true); return; }
    setMismatch(false);
    void action.run(async () => {
      await changePassword(String(fields.get("current")), next);
      window.location.replace("/login");
    }, "Đã đổi mật khẩu.");
  }}>
    <label className="grid gap-1 text-sm font-semibold">Mật khẩu hiện tại<SketchInput name="current" type="password" autoComplete="current-password" required /></label>
    <label className="grid gap-1 text-sm font-semibold">Mật khẩu mới<SketchInput name="next" type="password" autoComplete="new-password" minLength={12} maxLength={72} required /></label>
    <label className="grid gap-1 text-sm font-semibold">Nhập lại mật khẩu mới<SketchInput name="repeat" type="password" autoComplete="new-password" minLength={12} maxLength={72} required /></label>
    <ActionError message={mismatch ? "Hai mật khẩu mới chưa khớp." : action.error} />
    <InkButton type="submit" variant="royal" disabled={action.busy}>Đổi mật khẩu & đăng nhập lại</InkButton>
  </form>;
}

export function PasswordPage({ mode, signedIn }: { mode: "forgot" | "change"; signedIn: boolean }) {
  return <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-5 px-4 py-10">
    <a href="/" aria-label="Về trang chủ V-Intern"><VLogo size={32} /></a>
    <SketchCard hover={false} className="space-y-4 p-5 sm:p-7">
      <h1 className="text-2xl font-extrabold">{mode === "change" ? "Đổi mật khẩu" : "Khôi phục quyền đăng nhập"}</h1>
      {mode === "change" && signedIn ? <ChangePasswordForm /> : <>
        <p className="text-sm text-[var(--ink-soft)]">{mode === "forgot" ? "Nếu mật khẩu tạm đã hết hạn, liên hệ người phụ trách đợt tuyển để được kiểm tra hồ sơ và cấp lại qua email. Với tài khoản khác, liên hệ quản trị viên hỗ trợ." : "Đăng nhập bằng tài khoản hiện tại để tiếp tục đổi mật khẩu."}</p>
        <InkLink href="/login">Quay lại đăng nhập</InkLink>
      </>}
    </SketchCard>
  </main>;
}

export function AccountProfile({ user }: { user: SessionUser }) {
  const principal = useApi(fetchMe, []);
  const github = useApi(() => githubStatus(), []);
  const preferences = useApi(() => getNotificationPreferences(), []);
  const action = useLiveAction(preferences.reload);
  const connection = useLiveAction();

  return <div className="space-y-5">
    <StaffPageHeader eyebrow="Cá nhân" title="Hồ sơ & cài đặt" sub={user.role === "instructor" ? "Quản lý tài khoản, liên kết GitHub và chọn các thông báo muốn nhận." : undefined} />
    <div className={user.role !== "intern" ? "grid items-start gap-5 lg:grid-cols-2" : "grid items-start gap-4 md:grid-cols-2"}>
    <SketchCard hover={false} className="space-y-3 p-5">
      <div className="flex items-center gap-3"><span className="grid size-12 place-items-center rounded-full border-2 border-[var(--ink)] bg-[var(--blue-mist)] text-lg font-bold">{user.initials}</span><h2 className="text-xl font-bold">{principal.data?.displayName ?? user.name}</h2></div>
      <p className="break-all text-sm">{principal.data?.email ?? user.email}</p><InkBadge tone="blue">{user.title}</InkBadge>
      {principal.error && <SectionError message={principal.error} onRetry={principal.reload} />}
      <div className="flex flex-wrap gap-2"><InkButton variant="outline" size="sm" onClick={principal.reload}>Làm mới hồ sơ</InkButton><InkLink href="/change-password">Đổi mật khẩu</InkLink></div>
    </SketchCard>
    <SketchCard hover={false} className="space-y-3 p-5">
      <h2 className="text-lg font-bold">GitHub</h2>
      {github.loading ? <PencilLines rows={1} /> : github.error ? <SectionError message={github.error} onRetry={github.reload} /> : <p>{github.data?.login ? `Đã liên kết @${github.data.login}` : "Chưa liên kết"}</p>}
      {github.data?.configured && <InkButton variant="outline" disabled={connection.busy} onClick={() => void connection.run(async () => { window.location.assign(await connectGithub()); }, "Đang mở GitHub.")}>{github.data.connected ? "Kết nối lại GitHub" : "Kết nối GitHub"}</InkButton>}
      <ActionError message={connection.error} />
    </SketchCard>
    </div>
    <SketchCard hover={false} className="space-y-3 p-5">
      <h2 className="text-lg font-bold">Tùy chọn thông báo</h2>
      {preferences.loading ? <PencilLines rows={2} /> : preferences.error ? <SectionError message={preferences.error} onRetry={preferences.reload} /> : notificationCategories.map(category => {
        const item = preferences.data?.find(entry => entry.category === category);
        return <label key={category} className="flex min-h-11 items-center gap-3 text-sm"><input className="focus-ink size-5 accent-[var(--royal)]" type="checkbox" checked={item?.enabled ?? true} disabled={action.busy} onChange={e => { const enabled = e.target.checked; void action.run(() => setNotificationPreference(category, enabled), "Đã lưu tùy chọn."); }} />{category}</label>;
      })}
      <ActionError message={action.error} />
    </SketchCard>
  </div>;
}
