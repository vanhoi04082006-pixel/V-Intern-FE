"use client";

import { useState } from "react";
import { assignIntern, cancelAssignment, completeAssignment, getProjectSlots, listSessionAssignments, searchCandidates, sessionTransitions, transitionSession } from "@/lib/api/academic";
import { getSessionDetail } from "@/lib/api/sessions";
import { listSprints } from "@/lib/api/delivery";
import { saveSprint } from "@/lib/api/management";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import { InkBadge, SketchCard } from "@/ui-ux/components/notebook/ui";
import { EmptyState, PencilLines, SectionError, SketchInput, StaffPageHeader } from "@/ui-ux/components/staff/staff-kit";
import InstructorAiPlan from "@/ui-ux/components/staff-ext/instructor-ai-plan";
import { useApi } from "@/ui-ux/lib/use-api";
import { ActionError, InkLink, selectStyle, useLiveAction } from "./live-actions";

const statuses: Record<string, string> = {
  upcoming: "Sắp diễn ra", active: "Đang chạy", ending: "Đang tổng kết", completed: "Hoàn thành", cancelled: "Đã hủy",
};
const transitions: Record<string, string> = {
  active: "Bắt đầu phiên", ending: "Chuyển sang tổng kết", completed: "Hoàn thành phiên", cancelled: "Hủy phiên",
};

export function SessionSetup({ id, role, permissions, section }: { id: string; role: "admin" | "instructor"; permissions: string[]; section?: "overview" | "people" | "sprints" }) {
  const detail = useApi(() => getSessionDetail(id), [id]);
  const [page, setPage] = useState(1);
  const sprints = useApi(() => !section || section === "sprints" ? listSprints({ sessionId: id, page, pageSize: 10 }) : Promise.resolve(null), [id, page, section]);
  const [target, setTarget] = useState("");
  const [planOpen, setPlanOpen] = useState(false);
  const [sprintOpen, setSprintOpen] = useState(false);
  const action = useLiveAction(detail.reload);
  const data = detail.data;
  const projectId = data?.overview.project?.id;
  const available = data && permissions.includes("sessions.manage") ? sessionTransitions(data.status) : [];
  return <div className="space-y-5">
    {!section && <StaffPageHeader eyebrow={data?.code ?? "Tổ chức thực tập"} title={data?.name ?? "Thiết lập phiên"} sub={data && (statuses[data.status] ?? data.status)}
      actions={<InkLink href={`/${role}/sessions`}>Danh sách phiên</InkLink>} />}
    {detail.loading ? <PencilLines rows={3} /> : detail.error ? <SectionError message={detail.error} onRetry={detail.reload} /> : data && <>
      {(!section || section === "overview") && <SketchCard hover={false} className="space-y-3 p-5">
        <h2 className="font-extrabold">{data.overview.project?.name ?? "Chưa gắn dự án"}</h2>
        {data.description && <p className="whitespace-pre-wrap">{data.description}</p>}
        <p>{data.overview.memberCount} thành viên · {data.overview.taskDone}/{data.overview.taskTotal} nhiệm vụ hoàn thành</p>
        <div className="flex flex-wrap gap-2">
          {!section && <InkLink href={`/#/${role}/manage-session/${id}`}>Thành viên, mốc & GitHub</InkLink>}
          {available.map(status => <InkButton key={status} variant="outline" disabled={action.busy} onClick={() => setTarget(status)}>{transitions[status]}</InkButton>)}
        </div>
        {target && <div className="flex flex-wrap items-center gap-2">
          <span>{transitions[target]}?</span>
          <InkButton variant="royal" disabled={action.busy} onClick={() => void action.run(async () => { await transitionSession(id, target); setTarget(""); }, "Đã cập nhật trạng thái phiên.")}>Xác nhận</InkButton>
          <InkButton variant="ghost" disabled={action.busy} onClick={() => setTarget("")}>Quay lại</InkButton>
        </div>}
        <ActionError message={action.error} />
      </SketchCard>}
      {(!section || section === "people") && projectId && permissions.includes("assignments.view") && <SessionAssignments id={id} projectId={projectId} requireRole={data.projectSnapshot !== null} active={data.status === "upcoming" || data.status === "active"} members={data.members} permissions={permissions} reload={detail.reload} />}
      {(!section || section === "sprints") && <SketchCard hover={false} className="space-y-3 p-5">
        <h2 className="text-lg font-extrabold">Sprint trong phiên</h2>
        {sprints.loading ? <PencilLines rows={2} /> : sprints.error ? <SectionError message={sprints.error} onRetry={sprints.reload} />
          : sprints.data?.items.length ? <ul className="space-y-2">{sprints.data.items.map(sprint => <li key={sprint.id}><InkLink href={`/#/${role}/sprints/board/${id}/${sprint.id}`}>{sprint.code} · {sprint.name}</InkLink></li>)}</ul> : <p>Chưa có sprint.</p>}
        <InkLink href={`/#/${role}/sprints/board/${id}`}>Mở bảng sprint</InkLink>
        {(sprints.data?.totalPages ?? 0) > 1 && <div className="flex items-center gap-2">
          <InkButton variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>Trước</InkButton><span>Trang {page}</span>
          <InkButton variant="outline" disabled={page >= (sprints.data?.totalPages ?? 1)} onClick={() => setPage(page + 1)}>Sau</InkButton>
        </div>}
        {projectId && permissions.includes("sprints.manage") && (data.status === "upcoming" || data.status === "active") && <div className="flex flex-wrap gap-2">
          <InkButton variant="outline" onClick={() => setSprintOpen(!sprintOpen)}>{sprintOpen ? "Đóng biểu mẫu Sprint" : "Tạo Sprint cho phiên"}</InkButton>
          <InkButton variant="royal" onClick={() => setPlanOpen(!planOpen)}>{planOpen ? "Đóng lập kế hoạch" : "Lập kế hoạch tự động cho phiên"}</InkButton>
        </div>}
        {projectId && sprintOpen && <NewSessionSprint id={id} projectId={projectId} onCreated={() => { setSprintOpen(false); sprints.reload(); detail.reload(); }} />}
      </SketchCard>}
      {projectId && planOpen && permissions.includes("sprints.manage") && (data.status === "upcoming" || data.status === "active") && <InstructorAiPlan initialProjectId={projectId} initialSessionId={id} onConfirmed={() => { detail.reload(); sprints.reload(); }} />}
    </>}
  </div>;
}

function NewSessionSprint({ id, projectId, onCreated }: { id: string; projectId: string; onCreated: () => void }) {
  const action = useLiveAction(onCreated);
  return <form className="grid gap-3 border-t border-dashed pt-3" onSubmit={event => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    void action.run(() => saveSprint(undefined, {
      sessionId: id, projectId, code: String(fields.get("code")).trim(), name: String(fields.get("name")).trim(),
      goal: String(fields.get("goal")).trim(), startDate: String(fields.get("start")), endDate: String(fields.get("end")),
    }), "Đã tạo Sprint.");
  }}>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="grid gap-1">Mã Sprint<SketchInput name="code" maxLength={64} required /></label>
      <label className="grid gap-1">Tên Sprint<SketchInput name="name" maxLength={256} required /></label>
      <label className="grid gap-1">Bắt đầu Sprint<SketchInput type="date" name="start" required /></label>
      <label className="grid gap-1">Kết thúc Sprint<SketchInput type="date" name="end" required /></label>
    </div>
    <label className="grid gap-1">Mục tiêu Sprint<SketchInput name="goal" maxLength={512} /></label>
    <ActionError message={action.error} />
    <InkButton type="submit" variant="royal" className="w-fit" disabled={action.busy}>Lưu Sprint</InkButton>
  </form>;
}

function SessionAssignments({ id, projectId, requireRole, active, members, permissions, reload }: {
  id: string; projectId: string; requireRole: boolean; active: boolean; members: { userId: string; displayName: string }[]; permissions: string[]; reload: () => void;
}) {
  const slots = useApi(() => getProjectSlots(projectId), [projectId]);
  const assignments = useApi(() => listSessionAssignments(id, undefined, undefined, true), [id]);
  const [role, setRole] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const canAssign = active && permissions.includes("assignments.manage") && permissions.includes("recruitment.view");
  const availableSlots = slots.data?.filter(item => item.filledCount < item.requiredCount) ?? [];
  const roleSelected = !requireRole || availableSlots.some(slot => slot.roleCode === role);
  const candidates = useApi(() => canAssign && roleSelected ? searchCandidates({ page, pageSize: 10, search: query, role: role || undefined, eligibility: "available" }) : Promise.resolve(null), [page, query, role, canAssign, roleSelected]);
  const action = useLiveAction(() => { assignments.reload(); slots.reload(); candidates.reload(); reload(); });
  const [confirmation, setConfirmation] = useState<{ id: string; label: string; operation: "assign" | "cancel" | "complete" }>();
  const namedHolders = new Set(slots.data?.flatMap(slot => slot.members.map(member => member.userId.toLowerCase())));
  const activeAssignments = (assignments.data ?? []).filter(item => item.status === "active");
  const unplaced = activeAssignments.filter(item => !namedHolders.has(item.internId.toLowerCase()));
  return <SketchCard hover={false} className="space-y-4 p-5">
    <h2 className="text-lg font-extrabold">Phân công sinh viên</h2>
    {assignments.data && <p className="text-sm">Đang được phân công trong phiên <strong>{activeAssignments.length} sinh viên</strong>.</p>}
    <p className="text-sm text-[var(--ink-soft)]">Chỉ phân công đang hiệu lực được tính vào số vị trí đã có người. Lịch sử hoàn thành và hủy có ở bên dưới.</p>
    {slots.data?.length && unplaced.length > 0 ? <p className="text-sm">Có {unplaced.length} sinh viên đã được giao dự án nhưng chưa được tính vào vị trí cụ thể bên dưới.</p> : null}
    {slots.loading ? <PencilLines rows={1} /> : slots.error ? <SectionError message={slots.error} onRetry={slots.reload} /> :
      <div className="flex flex-wrap gap-2">{slots.data?.map(slot => <InkBadge key={slot.roleCode} tone="blue">{slot.roleCode} · {slot.filledCount}/{slot.requiredCount} vị trí của dự án đã có người</InkBadge>)}</div>}
    {assignments.error ? <SectionError message={assignments.error} onRetry={assignments.reload} /> : assignments.data?.map(item => <div key={item.id} className="flex flex-wrap items-center gap-2">
      <strong className="mr-auto">{item.internDisplayName ?? members.find(member =>
        member.userId.toLowerCase() === item.internId.toLowerCase())?.displayName ?? "Sinh viên"}</strong>
      <InkBadge tone={item.status === "cancelled" ? "neutral" : "green"}>
        {item.status === "completed" ? "Đã hoàn thành" : item.status === "cancelled" ? "Đã hủy phân công" : "Đang phân công"}
      </InkBadge>
      {item.status === "active" && permissions.includes("assignments.manage") && <>
        <InkButton variant="outline" size="sm" disabled={action.busy} onClick={() => setConfirmation({ id: item.id, label: "Hủy phân công", operation: "cancel" })}>Hủy phân công</InkButton>
        <InkButton variant="outline" size="sm" disabled={action.busy} onClick={() => setConfirmation({ id: item.id, label: "Hoàn tất phân công", operation: "complete" })}>Hoàn tất phân công</InkButton>
      </>}
    </div>)}
    {canAssign && <>
      <form className="flex flex-wrap items-end gap-2" onSubmit={event => { event.preventDefault(); setPage(1); setQuery(search.trim()); }}>
        <label className="grid gap-1 text-sm">Tìm ứng viên đã đạt<SketchInput value={search} onChange={event => setSearch(event.target.value)} /></label>
        <label className="grid gap-1 text-sm">Vị trí<select className={selectStyle} value={role} onChange={event => { setRole(event.target.value); setPage(1); setConfirmation(undefined); }}>
          <option value="">{requireRole ? "Chọn vị trí còn trống" : "Không chỉ định vị trí"}</option>{availableSlots.map(slot => <option key={slot.roleCode}>{slot.roleCode}</option>)}
        </select></label>
        <InkButton variant="outline" type="submit">Tìm ứng viên</InkButton>
      </form>
      {!roleSelected ? <p className="text-sm text-[var(--ink-soft)]">{availableSlots.length ? "Chọn vị trí để tìm ứng viên đã đạt phỏng vấn đúng vai trò." : "Phiên chưa có vị trí còn trống."}</p>
        : candidates.loading ? <PencilLines rows={2} /> : candidates.error ? <SectionError message={candidates.error} onRetry={candidates.reload} />
        : candidates.data?.items.length ? candidates.data.items.map(candidate => <div key={candidate.userId} className="flex flex-wrap items-center gap-2 border-t border-dashed pt-2">
          <span className="mr-auto">{candidate.displayName ?? candidate.email ?? "Ứng viên"} · {candidate.selectedRole ?? "Chưa có vai trò"}</span>
          <InkButton variant="outline" size="sm" disabled={candidate.hasActiveAssignment || action.busy || slots.loading || Boolean(slots.error)} onClick={() => setConfirmation({ id: candidate.userId, label: `Phân công ${candidate.displayName ?? candidate.email ?? "ứng viên"}`, operation: "assign" })}>Phân công</InkButton>
        </div>) : <EmptyState title="Chưa có ứng viên phù hợp" />}
      {(candidates.data?.totalPages ?? 0) > 1 && <nav className="flex items-center gap-2" aria-label="Trang ứng viên">
        <InkButton variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>Trước</InkButton><span>Trang {page}</span>
        <InkButton variant="outline" size="sm" disabled={page >= (candidates.data?.totalPages ?? 1)} onClick={() => setPage(page + 1)}>Sau</InkButton>
      </nav>}
    </>}
    {confirmation && <div className="flex flex-wrap items-center gap-2 rounded-lg border border-current p-3">
      <span>{confirmation.label}?</span>
      <InkButton variant="royal" disabled={action.busy || (confirmation.operation === "assign" && !roleSelected)} onClick={() => void action.run(async () => {
        if (confirmation.operation === "assign") await assignIntern({ internId: confirmation.id, projectId, sessionId: id, ...(role && { role }) });
        else if (confirmation.operation === "cancel") await cancelAssignment(confirmation.id);
        else await completeAssignment(confirmation.id);
        setConfirmation(undefined);
      }, "Đã cập nhật phân công.")}>Xác nhận</InkButton>
      <InkButton variant="ghost" disabled={action.busy} onClick={() => setConfirmation(undefined)}>Quay lại</InkButton>
    </div>}
    <ActionError message={action.error} />
  </SketchCard>;
}
