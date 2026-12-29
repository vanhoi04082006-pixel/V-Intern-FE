"use client";

import { useState } from "react";
import { getManagedSprint, saveManagedTask, saveSprint, transitionSprint, type Sprint } from "@/lib/api/management";
import { listMemberOptions } from "@/lib/api/delivery";
import { getSprintCompletion, priorities } from "@/lib/api/work";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import { InkBadge, SketchCard, formatDateVN } from "@/ui-ux/components/notebook/ui";
import { PencilLines, SectionError, SketchInput, SketchTextarea, StaffPageHeader } from "@/ui-ux/components/staff/staff-kit";
import { useApi } from "@/ui-ux/lib/use-api";
import { ActionError, InkLink, selectStyle, useLiveAction } from "./live-actions";
import { TaskList } from "./task-list";

const states = { planned: "Đã lập kế hoạch", active: "Đang chạy", completed: "Hoàn thành", cancelled: "Đã hủy" };
const commands = { active: "Bắt đầu sprint", completed: "Hoàn thành sprint", cancelled: "Hủy sprint" };
type Command = keyof typeof commands;

export function SprintDetail({ id, role, permissions }: { id: string; role: "admin" | "instructor"; permissions: string[] }) {
  const sprint = useApi(() => getManagedSprint(id), [id]);
  const completion = useApi(() => getSprintCompletion(id), [id]);
  const [revision, setRevision] = useState(0);
  if (sprint.loading) return <PencilLines rows={4} />;
  if (!sprint.data) return <SectionError message={sprint.error ?? "Không tìm thấy sprint."} onRetry={sprint.reload} />;
  const data = sprint.data;
  const terminal = data.status === "completed" || data.status === "cancelled";
  return <div className="space-y-5">
    <StaffPageHeader eyebrow={data.code} title={data.name} sub={states[data.status]} actions={role === "instructor" && data.sessionId
      ? <InkLink href={`/#/instructor/sprints/board/${data.sessionId}/${id}`}>Mở bảng sprint</InkLink>
      : <InkLink href={`/${role}/sprints`}>Danh sách sprint</InkLink>} />
    <SketchCard hover={false} className="space-y-3 p-5">
      <p>{formatDateVN(data.startDate)} → {formatDateVN(data.endDate)}</p>
      {data.goal && <p className="whitespace-pre-wrap font-semibold">{data.goal}</p>}
      {data.description && <p className="whitespace-pre-wrap">{data.description}</p>}
      {completion.error ? <SectionError message={completion.error} onRetry={completion.reload} />
        : completion.data ? <div className="space-y-2">
          <InkBadge tone="blue">{completion.data.done}/{completion.data.total} nhiệm vụ hoàn thành</InkBadge>
          {role === "instructor" && completion.data.total > 0 && <progress className="instructor-completion" aria-label="Số nhiệm vụ hoàn thành" value={completion.data.done} max={completion.data.total} />}
        </div> : <p role="status">Đang tải tiến độ…</p>}
      {data.sessionId && <div><InkLink href={`/${role}/sessions/${data.sessionId}`}>Xem phiên thực tập</InkLink></div>}
    </SketchCard>
    {!terminal && permissions.includes("sprints.manage") && <SprintControls key={`${id}:${data.status}:${data.name}:${data.startDate}:${data.endDate}:${data.goal}:${data.description}`} sprint={data} reload={sprint.reload} />}
    {!terminal && permissions.includes("tasks.manage") && <CreateSprintTask sprint={data} reload={() => { setRevision(prev => prev + 1); completion.reload(); }} />}
    <TaskList key={revision} role={role} sprintId={id} />
  </div>;
}

function SprintControls({ sprint, reload }: { sprint: Sprint; reload: () => void }) {
  const action = useLiveAction(reload);
  const [command, setCommand] = useState<Command>();
  const [editing, setEditing] = useState(false);
  const available: Command[] = sprint.status === "planned" ? ["active", "cancelled"] : ["completed", "cancelled"];
  return <SketchCard hover={false} className="space-y-4 p-5">
    <h2 className="text-lg font-bold">Điều hành sprint</h2>
    <ActionError message={action.error} />
    <div className="flex flex-wrap gap-2">
      <InkButton variant="outline" disabled={action.busy} onClick={() => { setEditing(!editing); setCommand(undefined); }}>{editing ? "Đóng chỉnh sửa" : "Sửa thông tin"}</InkButton>
      {available.map(item => <InkButton key={item} variant="outline" disabled={action.busy} onClick={() => { setEditing(false); setCommand(item); }}>{commands[item]}</InkButton>)}
    </div>
    {command && <div className="flex flex-wrap items-center gap-2">
      <p>Bạn muốn {commands[command].toLowerCase()}?</p>
      <InkButton variant="royal" disabled={action.busy} onClick={() => void action.run(async () => { await transitionSprint(sprint.id, command); setCommand(undefined); }, "Đã cập nhật trạng thái sprint.")}>Xác nhận</InkButton>
      <InkButton variant="ghost" disabled={action.busy} onClick={() => setCommand(undefined)}>Quay lại</InkButton>
    </div>}
    {editing && <form className="grid gap-3" onSubmit={(event) => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      void action.run(async () => {
        await saveSprint(sprint.id, {
          name: String(fields.get("name")).trim(), description: String(fields.get("description")).trim(),
          goal: String(fields.get("goal")).trim(), startDate: String(fields.get("start")), endDate: String(fields.get("end")),
        });
        setEditing(false);
      }, "Đã lưu sprint.");
    }}>
      <label className="grid gap-1">Tên sprint<SketchInput name="name" required maxLength={200} defaultValue={sprint.name} /></label>
      <label className="grid gap-1">Mục tiêu<SketchTextarea name="goal" defaultValue={sprint.goal ?? ""} /></label>
      <label className="grid gap-1">Mô tả<SketchTextarea name="description" defaultValue={sprint.description ?? ""} /></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1">Bắt đầu<SketchInput name="start" type="date" defaultValue={sprint.startDate.slice(0, 10)} required /></label>
        <label className="grid gap-1">Kết thúc<SketchInput name="end" type="date" defaultValue={sprint.endDate.slice(0, 10)} required /></label>
      </div>
      <InkButton type="submit" variant="royal" className="w-fit" disabled={action.busy}>Lưu sprint</InkButton>
    </form>}
  </SketchCard>;
}

function CreateSprintTask({ sprint, reload }: { sprint: Sprint; reload: () => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [assignee, setAssignee] = useState("");
  const members = useApi(() => open ? listMemberOptions({ page, q: query, sessionId: sprint.sessionId ?? undefined, projectId: sprint.projectId }) : Promise.resolve(null), [open, sprint.id, page, query]);
  const action = useLiveAction(reload);
  return <SketchCard hover={false} className="space-y-3 p-5">
    <InkButton variant="outline" disabled={action.busy} onClick={() => setOpen(!open)}>{open ? "Đóng biểu mẫu" : "Tạo nhiệm vụ"}</InkButton>
    {open && <form className="grid gap-3" onSubmit={event => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      const due = String(fields.get("due"));
      const points = String(fields.get("points"));
      void action.run(async () => {
        await saveManagedTask(undefined, {
          title: String(fields.get("title")).trim(), description: String(fields.get("description")).trim(),
          projectId: sprint.projectId, sprintId: sprint.id, priority: String(fields.get("priority")),
          ...(assignee && { assigneeId: assignee }), ...(due && { dueDate: new Date(due).toISOString() }), ...(points && { storyPoints: Number(points) }),
        });
        setOpen(false);
        setAssignee("");
      }, "Đã tạo nhiệm vụ.");
    }}>
      <label className="grid gap-1">Tên nhiệm vụ<SketchInput name="title" maxLength={200} required /></label>
      <label className="grid gap-1">Mô tả<SketchTextarea name="description" /></label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1">Ưu tiên<select className={selectStyle} name="priority" defaultValue="medium">{priorities.map(priority => <option key={priority}>{priority}</option>)}</select></label>
        <label className="grid gap-1">Story points<SketchInput name="points" type="number" min={0} step={1} /></label>
        <label className="grid gap-1">Hạn nộp<SketchInput name="due" type="datetime-local" /></label>
      </div>
      <label className="grid gap-1">Tìm người trong phiên<SketchInput value={query} onChange={event => { setQuery(event.target.value); setPage(1); setAssignee(""); }} /></label>
      {members.error && <SectionError message={members.error} onRetry={members.reload} />}
      <label className="grid gap-1">Người phụ trách<select className={selectStyle} value={assignee} onChange={event => setAssignee(event.target.value)}>
        <option value="">Chưa phân công</option>{members.data?.items.map(member => <option value={member.userId} key={member.userId}>{member.displayName} · {member.email}</option>)}
      </select></label>
      <div className="flex items-center gap-2">
        <InkButton variant="outline" size="sm" disabled={page === 1} onClick={() => { setPage(page - 1); setAssignee(""); }}>Trước</InkButton>
        <span>Trang {page}</span>
        <InkButton variant="outline" size="sm" disabled={page >= (members.data?.totalPages ?? 1)} onClick={() => { setPage(page + 1); setAssignee(""); }}>Sau</InkButton>
      </div>
      <ActionError message={action.error} />
      <InkButton type="submit" variant="royal" className="w-fit" disabled={action.busy}>Lưu nhiệm vụ</InkButton>
    </form>}
  </SketchCard>;
}
