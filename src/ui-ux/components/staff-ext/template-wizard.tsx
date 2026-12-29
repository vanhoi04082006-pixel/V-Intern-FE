"use client";

import { cloneElement, useId, useState, type ReactElement } from "react";
import { createTemplate } from "@/ui-ux/lib/api/projects";
import { errorMessage } from "@/ui-ux/lib/api/api-client";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui-ux/components/ui/dialog";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import { SketchInput, SketchTextarea } from "@/ui-ux/components/staff/staff-kit";
import { selectStyle } from "@/ui-ux/components/workspace/live-actions";

const steps = ["Sản phẩm và người dùng", "Chức năng và tiêu chí đạt", "Cấu trúc và cách chạy", "Đội hình và chia việc", "Kiểm thử và bàn giao", "Xem trước và lưu"];
type RoleCode = "frontend" | "backend";
type ProjectKind = RoleCode | "fullstack";
type TaskDraft = { key: string; role: RoleCode; feature: string; title: string; spec: string; output: string; checks: string; dependsOn: string[] };
const roleLabel = { frontend: "Giao diện", backend: "Máy chủ" } as const;
const blank = {
  name: "", purpose: "", scenario: "", level: "beginner", features: "", failures: "", excluded: "", stack: "",
  layout: "", contract: "", setup: "", run: "", sampleData: "", checks: "", handover: "",
  kind: "fullstack" as ProjectKind, frontend: 1, backend: 1, days: 7, integrationOwner: "backend" as RoleCode,
  tasks: [] as TaskDraft[], serial: 0,
};
type Draft = typeof blank;
const lines = (text: string) => [...new Set(text.split("\n").map(line => line.trim()).filter(Boolean))];
const roles = (draft: Draft): RoleCode[] => draft.kind === "fullstack" ? ["frontend", "backend"] : [draft.kind];
const taskByFeature = (draft: Draft, feature: string) => draft.tasks.filter(task => task.feature === feature);

function problems(draft: Draft, page: number) {
  const errors: string[] = [];
  if (page === 0 && (draft.name.trim().length < 2 || draft.purpose.trim().length < 10 || !draft.scenario.trim())) errors.push("Điền tên, mô tả mục tiêu và một luồng sử dụng đầy đủ.");
  if (page === 1 && (!lines(draft.features).length || lines(draft.features).length > 20 || lines(draft.features).some(item => item.length > 256) || !draft.failures.trim())) errors.push("Nhập 1–20 chức năng bắt buộc, mỗi dòng tối đa 256 ký tự, và mô tả ít nhất một trường hợp lỗi.");
  if (page === 2 && (!lines(draft.stack).length || lines(draft.stack).length > 20 || lines(draft.stack).some(item => item.length > 64) || !draft.layout.trim() || !draft.setup.trim() || !draft.run.trim() || !draft.sampleData.trim() || (draft.kind === "fullstack" && !lines(draft.contract).length))) errors.push("Điền công nghệ, cấu trúc, cách cài, cách chạy và dữ liệu thử. Với dự án FE + BE, điền thêm hợp đồng API.");
  if (page === 3) {
    if (!Number.isInteger(draft.days) || draft.days < 1 || draft.days > 90 || roles(draft).some(role => !Number.isInteger(draft[role]) || draft[role] < 1 || draft[role] > 25)) errors.push("Chọn 1–90 ngày và 1–25 người cho mỗi vai trò.");
    if (!draft.tasks.length || draft.tasks.length > 29 || draft.tasks.some(task => !task.title.trim() || task.spec.trim().length < 10 || !task.output.trim() || !task.checks.trim() || !roles(draft).includes(task.role))) errors.push("Nhập 1–29 việc. Mỗi việc cần tên, yêu cầu, đầu ra, người làm và cách kiểm tra.");
    const missing = lines(draft.features).filter(feature => !taskByFeature(draft, feature).length);
    if (missing.length) errors.push(`Chưa có việc cho: ${missing.join(", ")}.`);
  }
  if (page === 4 && (!lines(draft.checks).length || !lines(draft.handover).length || lines(draft.checks).some(item => item.length > 256))) errors.push("Điền kiểm thử phải đạt và bằng chứng bàn giao. Mỗi tiêu chí kiểm thử tối đa 256 ký tự.");
  return errors;
}

function definition(draft: Draft) {
  const selectedRoles = roles(draft);
  const checks = lines(draft.checks);
  const deliverables = lines(draft.handover);
  const finalTask = {
    key: "ban-giao", title: "Tích hợp, kiểm thử và bàn giao", role: selectedRoles.length === 1 ? selectedRoles[0] : draft.integrationOwner,
    requirements: `Ghép các phần bắt buộc. Chạy lại sản phẩm theo tài liệu và chứng minh luồng thành công cùng trường hợp lỗi. ${draft.failures}`.slice(0, 4000),
    expectedOutput: deliverables.join("; ").slice(0, 1000), dod: checks.slice(0, 20), storyPoints: 3,
    dependsOn: draft.tasks.filter(task => !draft.tasks.some(other => other.dependsOn.includes(task.key))).map(task => task.key),
  };
  const tasks = draft.tasks.map(task => ({
    key: task.key, title: task.title.trim(), role: task.role, storyPoints: 3,
    requirements: `Chức năng: ${task.feature || "Công việc dùng chung"}\n${task.spec.trim()}`.slice(0, 4000),
    expectedOutput: task.output.trim(), dod: lines(task.checks).slice(0, 20), dependsOn: task.dependsOn,
  }));
  return {
    name: draft.name.trim(), description: draft.purpose.trim(), difficulty: draft.level,
    deliveryMode: draft.kind,
    techStack: lines(draft.stack), roles: selectedRoles, recommendedTeamSize: selectedRoles.reduce((sum, role) => sum + draft[role], 0),
    estimatedDurationDays: draft.days, modules: lines(draft.features), functionalRequirements: lines(draft.features),
    scopeIn: lines(draft.features), scopeOut: lines(draft.excluded).slice(0, 20), businessRules: lines(draft.failures).slice(0, 30),
    objectives: { business: draft.purpose.trim().slice(0, 2000), product: [draft.scenario.slice(0, 512)] },
    roleDetails: selectedRoles.map(code => ({ code, title: roleLabel[code], countMin: draft[code], countMax: draft[code] })),
    architecture: { overview: `Cấu trúc dự án: ${draft.layout.trim()}`.slice(0, 2000),
      entities: lines(draft.sampleData).map(line => line.slice(0, 512)).slice(0, 30),
      apiSuggestions: lines(draft.contract).map(line => line.slice(0, 512)).slice(0, 40),
      frontendPages: draft.kind === "backend" ? ["Kiểm tra bằng ứng dụng gửi yêu cầu API"] : lines(draft.scenario).map(line => line.slice(0, 512)).slice(0, 30) },
    sprints: [{ name: "Xây dựng và bàn giao sản phẩm", goal: "Hoàn thành các chức năng và chạy thử bản tích hợp", durationDays: draft.days, tasks: [...tasks, finalTask] }],
    milestones: [{ title: "Nghiệm thu bản tích hợp", day: draft.days, taskKeys: [finalTask.key], acceptance: `Chạy bản bàn giao theo README. ${checks.join("; ")}`.slice(0, 1000) }],
    dod: checks.slice(0, 20), scenarios: [draft.scenario.slice(0, 2000), draft.failures.slice(0, 2000)],
    expectedOutputs: { deliverables: deliverables.map(line => line.slice(0, 512)).slice(0, 30) },
    acceptance: { qualityGates: checks.slice(0, 20) }, rubricVersion: "task-review-v1",
    documentation: [
      "Cài đặt: " + draft.setup, "Chạy và kiểm thử: " + draft.run, "Dữ liệu thử: " + draft.sampleData, "Cấu trúc kho: " + draft.layout,
      draft.contract && "Hợp đồng API: " + draft.contract,
      "GitHub: Tạo một nhánh cho mỗi việc, mở PR vào nhánh mặc định và nộp PR khi còn mở. Nếu đổi commit, chạy lại kiểm tra.",
      "Bàn giao: " + draft.handover,
    ].filter(Boolean).join("\n\n").slice(0, 12000),
  };
}

function Field({ children, label }: { children: ReactElement<{ id?: string; "aria-labelledby"?: string }>; label: string }) {
  const id = useId();
  return <div className="grid min-w-0 gap-1 text-sm font-semibold">
    <label htmlFor={id} id={`${id}-label`}>{label}</label>
    {cloneElement(children, { id, "aria-labelledby": `${id}-label` })}
  </div>;
}

export function CreateTemplateWizard({ userId, onClose, onCreated }: { userId: string; onClose: () => void; onCreated: () => void }) {
  const key = `vintern:template-draft:v1:${userId}`;
  const [draft, setDraft] = useState<Draft>(() => {
    try { const value = localStorage.getItem(key); return value ? { ...blank, ...JSON.parse(value) } : blank; } catch { return blank; }
  });
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const change = (fields: Partial<Draft>) => { setDraft(current => ({ ...current, ...fields })); setError(""); setNotice(""); };
  const text = (field: keyof Pick<Draft, "name" | "purpose" | "scenario" | "features" | "failures" | "excluded" | "stack" | "layout" | "contract" | "setup" | "run" | "sampleData" | "checks" | "handover">, label: string, example: string, limit = 1200) =>
    <Field label={label}>{field === "name" ? <SketchInput maxLength={256} value={draft.name} onChange={event => change({ name: event.target.value })} placeholder={example} /> :
      <SketchTextarea rows={2} maxLength={limit} value={draft[field]} onChange={event => change({ [field]: event.target.value })} placeholder={example} />}</Field>;
  const editTask = (id: string, fields: Partial<TaskDraft>) => change({ tasks: draft.tasks.map(task => task.key === id ? { ...task, ...fields } : task) });
  const addTask = () => change({ serial: draft.serial + 1, tasks: [...draft.tasks, { key: `viec-${draft.serial + 1}`, role: roles(draft)[0], feature: "", title: "", spec: "", output: "", checks: "", dependsOn: [] }] });
  async function publish() {
    const invalid = steps.slice(0, -1).findIndex((_, index) => problems(draft, index).length > 0);
    if (invalid >= 0) { setStep(invalid); setError(problems(draft, invalid).join(" ")); return; }
    if (draft.tasks.filter(task => !draft.tasks.some(other => other.dependsOn.includes(task.key))).length > 20) {
      setStep(3); setError("Việc bàn giao chỉ có thể phụ thuộc trực tiếp vào tối đa 20 việc. Thêm quan hệ giữa các việc liên quan."); return;
    }
    setBusy(true);
    try {
      await createTemplate(definition(draft));
      try { localStorage.removeItem(key); } catch { /* publishing already succeeded */ }
      onCreated();
      onClose();
    } catch (failure) { setError(errorMessage(failure)); } finally { setBusy(false); }
  }
  function save() {
    try { localStorage.setItem(key, JSON.stringify(draft)); setNotice("Đã lưu nháp trên trình duyệt này."); } catch { setError("Trình duyệt chưa lưu được bản nháp."); }
  }
  const preview = step === steps.length - 1 ? definition(draft) : null;
  const previewProblems = preview ? steps.slice(0, -1).flatMap((_, index) => problems(draft, index)) : [];
  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
      <DialogHeader><DialogTitle>Tạo mẫu dự án</DialogTitle><DialogDescription>Bước {step + 1}/{steps.length} · {steps[step]}</DialogDescription></DialogHeader>
      <nav aria-label="Các bước tạo mẫu" className="flex flex-wrap gap-2">{steps.map((label, index) => <button type="button" key={label} onClick={() => { setStep(index); setError(""); }} aria-current={step === index ? "step" : undefined}
        className="focus-ink sketch-border-thin p-2 text-xs font-semibold aria-[current=step]:bg-[var(--blue-mist)]">{index + 1}. {label}</button>)}</nav>
      <div className="space-y-3">
        {step === 0 && <>{text("name", "Tên sản phẩm", "Quản lý công việc nhóm")}{text("purpose", "Ai dùng và để làm gì?", "Nhóm cần giao, tìm và theo dõi công việc.")}{text("scenario", "Một luồng hoàn chỉnh", "Tạo việc → lọc theo trạng thái → tải lại và đọc lại việc đã lưu.")}
          <Field label="Độ khó"><select className={selectStyle} value={draft.level} onChange={event => change({ level: event.target.value })}><option value="beginner">Cơ bản</option><option value="intermediate">Trung bình</option><option value="advanced">Nâng cao</option></select></Field></>}
        {step === 1 && <>{text("features", "Chức năng bắt buộc, mỗi dòng một mục", "Tạo công việc\nLọc công việc theo trạng thái")}{text("failures", "Lỗi và cách sản phẩm phản hồi", "Tiêu đề rỗng: báo lỗi cạnh ô nhập, giữ dữ liệu đã nhập.")}{text("excluded", "Ngoài phạm vi", "Thông báo qua email")}</>}
        {step === 2 && <><Field label="Loại dự án"><select className={selectStyle} value={draft.kind} onChange={event => change({ kind: event.target.value as ProjectKind })}><option value="fullstack">Giao diện và máy chủ</option><option value="frontend">Chỉ giao diện</option><option value="backend">Chỉ máy chủ</option></select></Field>
          {text("stack", "Công nghệ, mỗi dòng một mục", "React\nNestJS\nSQL Server")}{text("layout", "Thư mục và phần dùng chung", "apps/web cho giao diện, apps/api cho máy chủ, docs cho hợp đồng API.")}{draft.kind === "fullstack" && text("contract", "Hợp đồng giao diện–máy chủ", "POST /tasks: nhận title, trả 201 với id; 400 khi title rỗng. GET /tasks trả danh sách.")}
          {text("setup", "Cài đặt từ bản mới tải về", "Phiên bản Node, cách cài phụ thuộc, tạo cơ sở dữ liệu và cấu hình mẫu.")}{text("run", "Cách chạy và tự kiểm thử", "Các lệnh khởi động, địa chỉ giao diện, lệnh kiểm thử và thứ tự thực hiện.")}{text("sampleData", "Dữ liệu thử không chứa thông tin thật", "Hai việc mẫu, một đang làm và một đã hoàn thành.")}</>}
        {step === 3 && <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Số ngày"><SketchInput type="number" min={1} max={90} value={draft.days} onChange={event => change({ days: Number(event.target.value) })} /></Field>
            {roles(draft).map(role => <Field key={role} label={`Số người làm ${roleLabel[role].toLowerCase()}`}><SketchInput type="number" min={1} max={25} value={draft[role]} onChange={event => change({ [role]: Number(event.target.value) })} /></Field>)}
          </div>
          {roles(draft).length > 1 && <Field label="Vai trò phụ trách tích hợp"><select className={selectStyle} value={draft.integrationOwner} onChange={event => change({ integrationOwner: event.target.value as RoleCode })}>{roles(draft).map(role => <option value={role} key={role}>{roleLabel[role]}</option>)}</select></Field>}
          {draft.tasks.map((task, index) => <fieldset key={task.key} className="sketch-border-thin grid gap-2 p-3">
            <legend className="px-2 text-sm font-bold">Việc {index + 1}</legend>
            <Field label="Tên việc"><SketchInput value={task.title} maxLength={256} onChange={event => editTask(task.key, { title: event.target.value })} /></Field>
            <Field label="Chức năng phụ trách"><select className={selectStyle} value={task.feature} onChange={event => editTask(task.key, { feature: event.target.value })}><option value="">Việc dùng chung</option>{lines(draft.features).map(feature => <option key={feature}>{feature}</option>)}</select></Field>
            <Field label="Vai trò"><select className={selectStyle} value={task.role} onChange={event => editTask(task.key, { role: event.target.value as RoleCode })}>{roles(draft).map(role => <option value={role} key={role}>{roleLabel[role]}</option>)}</select></Field>
            <Field label="Yêu cầu và phần code phụ trách"><SketchTextarea rows={2} maxLength={3200} value={task.spec} onChange={event => editTask(task.key, { spec: event.target.value })} /></Field>
            <Field label="Đầu ra"><SketchInput maxLength={1000} value={task.output} onChange={event => editTask(task.key, { output: event.target.value })} /></Field>
            <Field label="Cách kiểm tra"><SketchInput maxLength={256} value={task.checks} onChange={event => editTask(task.key, { checks: event.target.value })} /></Field>
            {index > 0 && <fieldset className="grid gap-1"><legend className="text-sm font-semibold">Việc phải xong trước</legend>{draft.tasks.slice(0, index).map((prior, at) => <label key={prior.key} className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={task.dependsOn.includes(prior.key)} onChange={event => editTask(task.key, { dependsOn: event.target.checked ? [...task.dependsOn, prior.key] : task.dependsOn.filter(id => id !== prior.key) })} />{prior.title || `Việc ${at + 1}`}
            </label>)}</fieldset>}
            <div><InkButton variant="outline" size="sm" onClick={() => change({ tasks: draft.tasks.filter(row => row.key !== task.key).map(row => ({ ...row, dependsOn: row.dependsOn.filter(id => id !== task.key) })) })}>Bỏ việc {index + 1}</InkButton></div>
          </fieldset>)}
          <InkButton variant="outline" onClick={addTask} disabled={draft.tasks.length >= 29}>Thêm việc</InkButton>
          <p className="text-sm text-[var(--ink-soft)]">Khi tạo mẫu, hệ thống thêm một việc tích hợp, kiểm thử và bàn giao.</p>
        </>}
        {step === 4 && <>{text("checks", "Kiểm thử bắt buộc, mỗi dòng một mục", "Tạo việc thành công; tải lại vẫn thấy việc đã lưu.\nTiêu đề rỗng hiển thị đúng lỗi.")}{text("handover", "Bằng chứng bàn giao", "README, commit bàn giao, dữ liệu demo và kết quả kiểm thử.")}</>}
        {preview && <section className="sketch-border-thin space-y-4 p-4" aria-label="Đề bài sinh viên sẽ nhận">
          <div><p className="text-xs font-bold text-[var(--royal-deep)]">Đề bài sinh viên sẽ nhận</p>
            <h3 className="mt-1 text-lg font-extrabold">{draft.name || "Mẫu chưa đặt tên"}</h3><p>{draft.purpose}</p><p className="mt-1 text-sm">{draft.scenario}</p></div>
          <h4 className="font-bold">Chức năng cần hoàn thành</h4>
          <ul className="list-disc space-y-1 pl-5">{lines(draft.features).map(feature => <li key={feature}>{feature} · {taskByFeature(draft, feature).length} việc</li>)}</ul>
          <h4 className="font-bold">Phân công và bàn giao</h4>
          <ul className="grid gap-2 text-sm">{preview.sprints[0].tasks.map(task => <li key={task.key} className="rounded-lg border border-[var(--ink-faint)] p-3">
            <p className="font-bold">{task.title || "Việc chưa đặt tên"}</p>
            <p>{roleLabel[task.role]}{task.expectedOutput && ` · ${task.expectedOutput}`}</p>
            {task.dod.length > 0 && <ul className="mt-1 list-disc pl-4">{task.dod.map(check => <li key={check}>{check}</li>)}</ul>}
          </li>)}</ul>
          <details className="rounded-lg border border-[var(--ink-faint)] p-3"><summary className="cursor-pointer font-bold">Cài đặt, chạy và kiểm thử</summary>
            <p className="mt-2 whitespace-pre-wrap text-sm">{preview.documentation}</p></details>
          {previewProblems.map(message => <p key={message} className="text-sm text-[var(--danger)]">{message}</p>)}
        </section>}
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-[var(--danger)]">{error}</p>}
      {notice && <p role="status" className="text-sm">{notice}</p>}
      <DialogFooter>
        <InkButton variant="outline" disabled={busy} onClick={save}>Lưu nháp</InkButton>
        {step > 0 && <InkButton variant="outline" disabled={busy} onClick={() => { setStep(step - 1); setError(""); }}>Quay lại</InkButton>}
        {step < steps.length - 1 ? <InkButton variant="royal" onClick={() => {
          const missing = problems(draft, step); if (missing.length) setError(missing.join(" ")); else { setStep(step + 1); setError(""); }
        }}>Tiếp theo</InkButton> : <InkButton variant="royal" disabled={busy} onClick={() => void publish()}>{busy ? "Đang lưu…" : "Lưu mẫu sẵn sàng dùng"}</InkButton>}
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
