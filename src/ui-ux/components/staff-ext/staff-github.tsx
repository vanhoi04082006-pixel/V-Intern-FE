"use client";

/* =====================================================================
 * STAFF GITHUB — "Liên kết GitHub" (instructor/admin, route "github").
 * BE redirect sau OAuth về /instructor/github?connected=1 (staff) hoặc
 * /admin/settings?github=connected (admin) — hydrate() đưa về màn này và
 * bật cờ githubCallback để toast + reload status.
 * Endpoint BE cover (giống intern — liên kết danh tính cá nhân):
 *  · GET    /github/me                     — trạng thái liên kết
 *  · POST   /github/connect                — 201 { authorizeUrl } (OAuth)
 *  · DELETE /github/me                     — ngắt liên kết
 * Admin bổ sung (repositoryAdmin):
 *  · GET    /github/repository-account     — tài khoản tạo repo chung
 *  · POST   /github/repository-account     — chọn tài khoản tạo repo chung
 * ===================================================================== */

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  connectGithub,
  disconnectGithub,
  getGithubStatus,
  getRepositoryAccount,
  selectRepositoryAccount,
  type GithubStatus,
} from "@/ui-ux/lib/api/github";
import { errorMessage } from "@/ui-ux/lib/api/api-client";
import { useApi } from "@/ui-ux/lib/use-api";
import { useApp } from "@/ui-ux/lib/store";
import { githubConnectionStatus, repositoryAccountStatus } from './github-status';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/ui-ux/components/ui/dialog";
import { InkBadge, SketchCard, Tape } from "@/ui-ux/components/notebook/ui";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import {
  VCheck,
  VGithub,
  VKey,
  VLink,
  VLock,
  VRefresh,
} from "@/ui-ux/components/icons/v-icons";
import {
  EmptyState,
  PencilLines,
  SectionError,
  StaffPageHeader,
} from "../staff/staff-kit";

/* ------------------------------ màn hình ------------------------------ */

export default function StaffGithub({ repositoryAdmin = false }: { repositoryAdmin?: boolean }) {
  const githubCallback = useApp((s) => s.githubCallback);
  const clearGithubCallback = useApp((s) => s.clearGithubCallback);

  const statusQ = useApi<GithubStatus>(() => getGithubStatus(), []);
  const accountQ = useApi(() => (repositoryAdmin ? getRepositoryAccount() : Promise.resolve(null)), [repositoryAdmin]);
  const [busy, setBusy] = useState<"connect" | "disconnect" | "repo" | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  /* BE redirect về với ?connected=1 → toast + tải lại trạng thái liên kết. */
  useEffect(() => {
    if (!githubCallback) return;
    if (githubCallback === "connected") {
      toast.info("Đang kiểm tra trạng thái liên kết GitHub…");
      statusQ.reload();
      accountQ.reload();
    } else {
      toast.error("Liên kết GitHub chưa thành công — vui lòng thử lại.");
    }
    clearGithubCallback();
  }, [githubCallback, clearGithubCallback]);

  const connect = async () => {
    setBusy("connect");
    try {
      const res = await connectGithub();
      toast.success("Đang chuyển tới GitHub để cấp quyền…");
      window.location.href = res.authorizeUrl;
    } catch (error) {
      toast.error(errorMessage(error));
      setBusy(null);
    }
  };

  const disconnect = async () => {
    setBusy("disconnect");
    setConfirmOpen(false);
    try {
      await disconnectGithub();
      toast.success("Đã ngắt liên kết GitHub");
      statusQ.reload();
      accountQ.reload();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  const chooseRepositoryAccount = async () => {
    setBusy("repo");
    try {
      await selectRepositoryAccount();
      toast.success("Đã chọn tài khoản tạo repository chung.");
      accountQ.reload();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  const status = statusQ.data;
  const account = accountQ.data;
  const connectionState = status ? githubConnectionStatus(status) : null;
  const accountState = account ? repositoryAccountStatus(account) : null;

  return (
    <div className="space-y-5">
      <StaffPageHeader
        eyebrow="CÁ NHÂN · TÍCH HỢP GIT"
        title="Liên kết GitHub"
        note={
          repositoryAdmin
            ? "admin liên kết tài khoản GitHub có quyền tạo public repo, rồi chọn làm tài khoản tạo repository chung"
            : "giảng viên liên kết để đồng bộ repo phiên và hoạt động commit của sinh viên"
        }
      />

      {statusQ.loading && (
        <SketchCard hover={false} className="p-5">
          <p className="mb-3 text-[0.8rem] font-semibold text-[var(--ink-soft)]">
            Đang kiểm tra liên kết GitHub...
          </p>
          <PencilLines rows={2} />
        </SketchCard>
      )}
      {!statusQ.loading && statusQ.error && (
        <SectionError message={statusQ.error} onRetry={statusQ.reload} />
      )}
      {!statusQ.loading && !statusQ.error && status && (
        <SketchCard as="section" hover={false} className="relative p-5 pt-8 sm:p-6 sm:pt-9">
          <Tape variant="candy" rotate={-3} className="-top-2.5 left-8 !h-5 !w-24" />
          <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-4 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
            <span
              className="grid size-12 shrink-0 place-items-center rounded-full border-2 border-[var(--ink)] bg-[var(--coal)] text-[var(--chalk)]"
              aria-hidden="true"
            >
              <VGithub size={24} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-extrabold">
                  {status.reconnectRequired ? "Cần kết nối lại GitHub" : status.connected ? "Đã liên kết GitHub" : "Chưa liên kết GitHub"}
                </h2>
                <InkBadge tone={connectionState?.tone} dot>{connectionState?.label}</InkBadge>
                {status.connected && !status.reconnectRequired && status.canCreatePublicRepo && (
                  <InkBadge tone="blue">
                    <VCheck size={12} /> Có quyền tạo repo public
                  </InkBadge>
                )}
              </div>

              {status.connected ? (
                <dl className="mt-2.5 space-y-1 text-[0.82rem]">
                  <div className="grid gap-1 sm:flex sm:gap-2">
                    <dt className="font-semibold text-[var(--ink-soft)] sm:w-28 sm:shrink-0">Tài khoản</dt>
                    <dd className="font-geist-mono min-w-0 break-all font-bold">
                      @{status.login ?? "—"}
                    </dd>
                  </div>
                  <div className="grid gap-1 sm:flex sm:gap-2">
                    <dt className="font-semibold text-[var(--ink-soft)] sm:w-28 sm:shrink-0">GitHub ID</dt>
                    <dd className="text-[var(--ink-soft)]">{status.githubUserId ?? "—"}</dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-2 max-w-lg text-[0.82rem] leading-relaxed text-[var(--ink-soft)]">
                  {repositoryAdmin ? 'Liên kết GitHub và chọn làm tài khoản chung để tạo kho mã, gửi lời mời cho phiên thực tập. Cần quyền ' : 'Liên kết danh tính GitHub để nhận lời mời và đối chiếu hoạt động trong phiên thực tập. Cần quyền '}
                  <b>{repositoryAdmin ? 'public_repo và read:user' : 'read:user'}</b>.
                </p>
              )}
              {!status.configured && <p role="status" className="mt-3 text-sm text-[var(--warning)]">Quản trị viên cần hoàn tất cấu hình GitHub OAuth trên máy chủ trước khi kết nối.</p>}

              {status.reconnectRequired && (
                <p
                  role="alert"
                  className="mt-3 rounded-[10px] border-2 border-dashed border-[color-mix(in_srgb,var(--warning)_55%,transparent)] bg-[color-mix(in_srgb,var(--warning)_8%,transparent)] p-3 text-[0.78rem] font-semibold leading-relaxed"
                >
                  Token đã hết hiệu lực. Chọn Kết nối lại để cấp lại quyền GitHub.
                </p>
              )}
            </div>

            <div className="col-span-2 flex min-w-0 flex-wrap gap-2 sm:col-span-1 sm:flex-col">
              {status.connected ? (
                <InkButton
                  variant="outline"
                  size="sm"
                  className="min-h-11"
                  onClick={() => setConfirmOpen(true)}
                  disabled={busy !== null}
                >
                  <VLock size={15} /> Ngắt liên kết
                </InkButton>
              ) : (
                <InkButton variant="royal" size="sm" className="min-h-11" onClick={connect} disabled={busy !== null || !status.configured}>
                  {busy === "connect" ? (
                    <VRefresh size={15} className="animate-spin" />
                  ) : (
                    <VLink size={15} />
                  )}
                  Kết nối GitHub
                </InkButton>
              )}
              {status.connected && status.reconnectRequired && (
                <InkButton variant="outline" size="sm" className="min-h-11" onClick={connect} disabled={busy !== null || !status.configured}>
                  <VRefresh size={14} /> Kết nối lại
                </InkButton>
              )}
            </div>
          </div>
        </SketchCard>
      )}

      {/* Admin: chọn tài khoản tạo repository chung */}
      {repositoryAdmin && (
        <SketchCard hover={false} className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="eyebrow !text-[0.62rem]">QUẢN TRỊ · REPOSITORY</p>
              <h3 className="mt-1 text-base font-extrabold">Tài khoản tạo repository chung</h3>
              <p className="mt-1.5 max-w-xl text-[0.8rem] leading-relaxed text-[var(--ink-soft)]">
                Hệ thống dùng tài khoản GitHub này để tạo repo public cho từng phiên thực tập và
                gửi lời mời cho giảng viên, sinh viên. Cần quyền <b>public_repo</b>.
              </p>
              {accountQ.loading ? (
                <p className="mt-2 text-[0.78rem] text-[var(--ink-soft)]">Đang tải…</p>
              ) : accountQ.error ? (
                <p role="alert" className="mt-2 text-[0.78rem] font-semibold text-[var(--danger)]">
                  {accountQ.error}
                </p>
              ) : (
                <p className="mt-2 flex flex-wrap items-center gap-2 text-[0.8rem]">
                  <InkBadge tone={accountState?.tone ?? 'neutral'} dot>
                    {accountState?.label ?? 'Chưa xác định tài khoản chung'}
                  </InkBadge>
                  {account?.configured && account.login && <span>
                    Đã chọn: <b className="font-geist-mono">@{account.login}</b>
                  </span>}
                </p>
              )}
            </div>
            <InkButton
              variant={account?.configured ? "outline" : "royal"}
              size="sm"
              className="h-auto min-h-11 max-w-full whitespace-normal"
              onClick={chooseRepositoryAccount}
              disabled={busy !== null || !status?.connected || !status?.canCreatePublicRepo}
            >
              {busy === "repo" ? (
                <VRefresh size={15} className="animate-spin" />
              ) : (
                <VCheck size={15} />
              )}
              Dùng GitHub của tôi làm tài khoản chung
            </InkButton>
          </div>
          {status?.connected && !status.reconnectRequired && !status.canCreatePublicRepo && (
            <p className="mt-3 rounded-[10px] border-2 border-dashed border-[color-mix(in_srgb,var(--warning)_55%,transparent)] bg-[color-mix(in_srgb,var(--warning)_8%,transparent)] p-3 text-[0.78rem] font-semibold leading-relaxed">
              Tài khoản GitHub hiện tại chưa có quyền <b>public_repo</b>. Ngắt liên kết rồi kết nối
              lại để cấp quyền tạo repository public.
            </p>
          )}
        </SketchCard>
      )}

      {/* Hướng dẫn nhanh khi chưa liên kết */}
      {!statusQ.loading && !statusQ.error && status && !status.connected && (
        <SketchCard hover={false} className="p-5">
          <EmptyState
            icon={VKey}
            title="Ba bước liên kết ✎"
            note="Bấm Kết nối GitHub → đăng nhập & cấp quyền trên GitHub → hệ thống ghi nhận và đưa bạn về lại màn này."
          />
        </SketchCard>
      )}

      {/* Xác nhận ngắt kết nối */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent
          aria-describedby={undefined}
          className="max-w-sm border-2 border-[var(--ink)] bg-[var(--paper)] p-5 shadow-ink-6"
        >
          <DialogHeader className="text-left">
            <DialogTitle className="font-hand text-xl">Ngắt liên kết GitHub?</DialogTitle>
          </DialogHeader>
          <p className="text-[0.85rem] leading-relaxed text-[var(--ink-soft)]">
            V-Intern sẽ ngừng sử dụng liên kết GitHub này cho đến khi bạn kết nối lại.
            Các kho mã và dữ liệu đã tạo vẫn được giữ nguyên.
          </p>
          <div className="mt-4 flex flex-wrap justify-end gap-2.5">
            <InkButton variant="ghost" size="sm" className="min-h-11" onClick={() => setConfirmOpen(false)}>
              Giữ nguyên
            </InkButton>
            <InkButton
              variant="outline"
              size="sm"
              className="min-h-11"
              onClick={disconnect}
              disabled={busy === "disconnect"}
            >
              <VLock size={15} /> Ngắt kết nối
            </InkButton>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
