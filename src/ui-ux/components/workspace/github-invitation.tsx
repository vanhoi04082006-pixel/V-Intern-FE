"use client";

import { githubStatus, sessionRepository } from "@/lib/api/github";
import { VLogo } from "@/ui-ux/components/icons/v-icons";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import { InkBadge, SketchCard } from "@/ui-ux/components/notebook/ui";
import { PencilLines, SectionError } from "@/ui-ux/components/staff/staff-kit";
import { useApp } from "@/ui-ux/lib/store";
import type { SessionUser } from "@/ui-ux/lib/types";
import { useApi } from "@/ui-ux/lib/use-api";
import { InkLink } from "./live-actions";

const accessLabels = {
  pending: "Đang chờ chấp nhận lời mời",
  accepted: "Đã xác nhận quyền truy cập",
  expired: "Lời mời đã hết hạn",
  failed: "Lời mời chưa được gửi thành công",
  not_connected: "Chưa kết nối GitHub",
};

function InvitationStatus({ id, user }: { id: string; user: SessionUser }) {
  const github = useApi(() => githubStatus(), []);
  const access = useApi(() => sessionRepository(id), [id]);
  if (github.loading || access.loading) return <PencilLines rows={3} />;
  if (github.error) return <SectionError message={github.error} onRetry={github.reload} />;
  if (access.error) return <SectionError message={access.error} onRetry={access.reload} />;
  const member = access.data?.members.find(item => item.userId.toLowerCase() === user.id.toLowerCase());
  const repository = access.data?.repository;
  const repositoryPath = repository?.status === "ready" ? [repository.owner, repository.name].map(encodeURIComponent).join("/") : null;
  const canOpen = github.data?.connected && !github.data.reconnectRequired && repositoryPath;
  return <div className="space-y-4">
    <p>Tài khoản GitHub <strong>{github.data?.login ?? "Chưa liên kết"}</strong></p>
    <p>Kho mã <strong>{repository ? `${repository.owner}/${repository.name}` : "Đang chờ cấp kho mã"}</strong></p>
    <InkBadge tone={member?.status === "accepted" ? "green" : "amber"}>{member ? accessLabels[member.status] : "Chưa có trạng thái lời mời của bạn"}</InkBadge>
    <div className="flex flex-wrap gap-2">
      {canOpen && member?.status === "pending" && <InkLink href={`https://github.com/${repositoryPath}/invitations`}>Mở lời mời GitHub</InkLink>}
      {canOpen && member?.status === "accepted" && <InkLink href={`https://github.com/${repositoryPath}`}>Mở kho mã</InkLink>}
      {(!github.data?.connected || github.data.reconnectRequired) && <InkLink href={`/${user.role}/profile`}>Kết nối GitHub</InkLink>}
      <InkButton variant="outline" onClick={() => { github.reload(); access.reload(); }}>Kiểm tra lại</InkButton>
    </div>
  </div>;
}

export function GithubInvitation({ user }: { user: SessionUser | null }) {
  const enterAuth = useApp(s => s.enterAuth);
  const session = new URLSearchParams(window.location.search).get("session");
  const valid = session && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(session);
  return <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-5 px-4 py-10">
    <VLogo size={32} />
    <SketchCard hover={false} className="space-y-4 p-5 sm:p-7">
      <h1 className="text-2xl font-extrabold">Lời mời cộng tác dự án</h1>
      {!valid ? <p role="alert">Liên kết thiếu mã phiên hợp lệ. Hãy mở liên kết từ thông báo mới nhất.</p>
        : user ? <InvitationStatus id={session} user={user} />
          : <InkButton variant="royal" onClick={enterAuth}>Đăng nhập để xem lời mời</InkButton>}
    </SketchCard>
    <InkLink href={user ? `/${user.role}` : "/"}>{user ? "Về không gian làm việc" : "Về trang chủ"}</InkLink>
  </main>;
}
