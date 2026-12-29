"use client";

import { downloadStarter, type LearningPackage } from "@/lib/api/template-materials";
import type { TemplateDefinition } from "@/ui-ux/lib/api/projects";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import { SketchCard } from "@/ui-ux/components/notebook/ui";
import { taskTeamStarter } from "./task-team-starter";
import { templateDeliveryKit } from "./template-delivery-kit";

function Items({ label, items }: { label: string; items: string[] }) {
  if (!items.length) return null;
  return <div className="space-y-1">
    <p className="font-bold">{label}</p>
    <ul className="list-disc space-y-1 pl-5">{items.map((item, index) => <li key={index} className="break-words">{item}</li>)}</ul>
  </div>;
}

export function LearningFiles({ material, code, guideOnly = false }: { material: LearningPackage; code: string; guideOnly?: boolean }) {
  const files = [...material.starterFiles, ...(material.sampleData ?? [])];
  return <section aria-label="Tài liệu khởi động" className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-lg font-extrabold">{guideOnly ? "Hợp đồng mẫu và dữ liệu thử" : "Tài liệu khởi động"}</h3>
      <InkButton variant="royal" size="sm" onClick={() => downloadStarter(material, code)}>{guideOnly ? "Tải tài liệu và dữ liệu thử (ZIP)" : "Tải bộ khởi tạo ZIP"}</InkButton>
    </div>
    <Items label="Kiến thức và công cụ cần có" items={material.prerequisites} />
    <p className="whitespace-pre-wrap"><strong>Cài đặt</strong> · {material.setup}</p>
    <p className="whitespace-pre-wrap"><strong>Chạy và kiểm thử</strong> · {material.run}</p>
    <div className="space-y-2">
      {files.map(file => <details key={file.path} className="rounded-lg border border-dashed border-[var(--ink)] p-2">
        <summary className="focus-ink cursor-pointer break-all font-mono text-sm">{file.path}</summary>
        <pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap break-words bg-[var(--paper)] p-3 text-xs">{file.content}</pre>
      </details>)}
    </div>
  </section>;
}

export function TemplateGuide({ definition, code, learningPackage }: { definition: TemplateDefinition; code: string; learningPackage?: LearningPackage | null }) {
  const d = definition;
  const fullstack = d.roleDetails.some(role => role.code === "frontend") && d.roleDetails.some(role => role.code === "backend");
  const absent = [
    !d.documentation?.trim() && "hướng dẫn cài, chạy và kiểm thử",
    !d.sprints.some(sprint => sprint.tasks.length > 0) && "nhiệm vụ có thể giao",
    !d.scenarios.length && "kịch bản chạy thử",
    (!d.dod.length && !d.qualityGates.length) && "tiêu chí bàn giao",
    (fullstack && !d.architecture?.apiSuggestions.length) && "hợp đồng giao diện–máy chủ",
  ].filter(Boolean);
  const bullets = (items: string[]) => items.map(item => `- ${item}`).join("\n");
  const text = [
    `# ${d.name || code}`, d.description, "## Phạm vi", bullets(d.scopeIn.length ? d.scopeIn : d.functionalRequirements),
    "## Cài đặt, chạy và kiểm thử", d.documentation,
    "## Thiết kế và hợp đồng", d.architecture?.overview ?? "", bullets(d.architecture?.apiSuggestions ?? []),
    "## Quy trình GitHub", fullstack ? "Dùng một kho chung. Giao diện và máy chủ làm ở thư mục riêng. Chốt hợp đồng API trước khi chia việc." : "Dùng kho được giao trong phiên thực tập.",
    "Tạo một nhánh và PR cho từng việc, nộp PR khi còn mở. Nếu xung đột, cập nhật nhánh đích, giải quyết cùng người liên quan và chạy lại kiểm thử.",
    "## Kiểm thử và bàn giao", bullets(d.scenarios), bullets(d.dod), bullets(d.deliverables), bullets(d.artifacts),
  ].filter(Boolean).join("\n\n");
  const material = learningPackage ?? d.learningPackage ?? (fullstack && code === "LEARN-TASKS-V1" ? taskTeamStarter(text) : null);
  const deliveryKit = material ? null : templateDeliveryKit(code, d.name || code);
  function downloadGuide() {
    const url = URL.createObjectURL(new Blob([text], { type: "text/markdown;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url; link.download = `README-${code.replace(/[^a-z0-9_-]/gi, "-")}.md`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
  const taskNames = new Map(d.sprints.flatMap(sprint => sprint.tasks.flatMap(task => task.key ? [[task.key, task.title] as const] : [])));
  return <div className="space-y-4 text-sm">
    <SketchCard hover={false} className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-extrabold">Tổng quan và phạm vi</h3>
        <InkButton variant="outline" size="sm" onClick={downloadGuide}>Tải tài liệu dự án</InkButton>
      </div>
      {absent.length > 0 && <p className="rounded-lg border border-[var(--warning)] p-2"><strong>Cần bổ sung:</strong> {absent.join(", ")}.</p>}
      {d.description && <p className="whitespace-pre-wrap">{d.description}</p>}
      {d.business && d.business !== d.description && <p className="whitespace-pre-wrap">{d.business}</p>}
      {d.estimatedDurationDays !== null && <p>Thời lượng ước tính {d.estimatedDurationDays} ngày</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Items label="Mục tiêu học tập" items={d.learningObjectives} />
        <Items label="Mục tiêu sản phẩm" items={d.productObjectives} />
        <Items label="Trong phạm vi" items={d.scopeIn} />
        <Items label="Ngoài phạm vi" items={d.scopeOut} />
      </div>
    </SketchCard>
    <SketchCard hover={false} className="space-y-3 p-4">
      <h3 className="text-lg font-extrabold">Yêu cầu và thiết kế</h3>
      <Items label="Mô-đun" items={d.modules} />
      <Items label="Quy tắc nghiệp vụ" items={d.businessRules} />
      <Items label="Yêu cầu chức năng" items={d.functionalRequirements.filter(rule => !d.businessRules.includes(rule))} />
      <Items label="Yêu cầu phi chức năng" items={d.nonFunctionalRequirements} />
      {d.architecture && <div className="space-y-3 border-t border-dashed pt-3">
        {d.architecture.overview && <p className="whitespace-pre-wrap">{d.architecture.overview}</p>}
        <Items label="Mô hình dữ liệu" items={d.architecture.entities} />
        <Items label="Hợp đồng hàm hoặc API" items={d.architecture.apiSuggestions} />
        <Items label="Yêu cầu giao diện" items={d.architecture.frontendPages} />
      </div>}
      {d.roleDetails.map(role => <div key={role.code} className="space-y-2 border-t border-dashed pt-3">
        <p className="font-bold">{role.title || role.code}{role.countMin !== null && ` · ${role.countMin}–${role.countMax ?? role.countMin} người`}</p>
        <Items label="Kỹ năng cần có" items={role.requiredSkills} />
        <Items label="Kỹ năng bổ trợ" items={role.recommendedSkills} />
        <Items label="Trách nhiệm" items={role.responsibilities} />
      </div>)}
    </SketchCard>
    {d.sprints.length > 0 && <SketchCard hover={false} className="space-y-3 p-4">
      <h3 className="text-lg font-extrabold">Kế hoạch Sprint và nhiệm vụ</h3>
      {d.sprints.map((sprint, index) => <div key={index} className="space-y-2 border-t border-dashed pt-3">
        <h4 className="font-bold">{sprint.name}{sprint.durationDays !== null && ` · ${sprint.durationDays} ngày`}</h4>
        {sprint.goal && <p>{sprint.goal}</p>}
        {sprint.tasks.map((task, taskIndex) => <details key={task.key ?? taskIndex} className="rounded-lg border border-dashed border-[var(--ink)] p-2">
          <summary className="focus-ink cursor-pointer font-semibold">{task.title}</summary>
          <div className="mt-2 space-y-2">
            <p>{[task.role, task.storyPoints === null ? null : `${task.storyPoints} điểm công việc`, task.estimatedHours === null ? null : `${task.estimatedHours} giờ`].filter(Boolean).join(" · ")}</p>
            {task.requirements && <p className="whitespace-pre-wrap">{task.requirements}</p>}
            {task.expectedOutput && <p><strong>Đầu ra</strong> · {task.expectedOutput}</p>}
            <Items label="Điều kiện hoàn thành" items={task.dod} />
            <Items label="Phụ thuộc" items={task.dependsOn.map(key => taskNames.get(key) ?? key)} />
            <Items label="Kỹ năng" items={task.skillTags} />
          </div>
        </details>)}
      </div>)}
      {d.milestones.length > 0 && <p className="border-t border-dashed pt-3 text-xs font-bold uppercase tracking-wider text-[var(--ink-soft)]">Mốc bàn giao</p>}
      {d.milestones.map((milestone, index) => <div key={index} className="space-y-2">
        <p className="font-bold">{milestone.title}{milestone.day !== null && ` · ngày ${milestone.day}`}</p>
        {milestone.acceptance && <p>{milestone.acceptance}</p>}
        <Items label="Nhiệm vụ liên quan" items={milestone.taskKeys.map(key => taskNames.get(key) ?? key)} />
      </div>)}
    </SketchCard>}
    <SketchCard hover={false} className="space-y-3 p-4">
      <h3 className="text-lg font-extrabold">Kiểm thử và bàn giao</h3>
      {d.expectedOutcome && <p>{d.expectedOutcome}</p>}
      <Items label="Kịch bản kiểm thử" items={d.scenarios} />
      <Items label="Tiêu chí nghiệm thu" items={d.dod} />
      <Items label="Điều kiện chất lượng" items={d.qualityGates} />
      <Items label="Nội dung bàn giao" items={d.deliverables} />
      <Items label="Bằng chứng cần nộp" items={d.artifacts} />
      <p>{fullstack
        ? "Dùng một kho chung. Chốt hợp đồng API trước khi làm song song. Trước bàn giao, chạy giao diện với API và cơ sở dữ liệu của sản phẩm."
        : "Chạy bản đã ghép từ thư mục mới theo hướng dẫn và lưu kết quả của luồng chính lẫn trường hợp lỗi."}</p>
      {d.documentation && <details className="rounded-lg border border-dashed border-[var(--ink)] p-2">
        <summary className="focus-ink cursor-pointer font-bold">Đọc hướng dẫn đầy đủ</summary>
        <div className="mt-2 whitespace-pre-wrap break-words">{d.documentation}</div>
      </details>}
    </SketchCard>
    <SketchCard hover={false} className="space-y-3 p-4">
      {material ? <LearningFiles material={material} code={code} /> : deliveryKit ? <LearningFiles material={deliveryKit} code={code} guideOnly />
        : <p className="text-sm text-[var(--ink-soft)]">Cần bổ sung gói khởi tạo hoặc dữ liệu thử cho mẫu này.</p>}
    </SketchCard>
  </div>;
}
