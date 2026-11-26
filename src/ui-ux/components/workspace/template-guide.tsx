"use client";

import { downloadStarter, type LearningPackage } from "@/lib/api/template-materials";
import type { TemplateDefinition } from "@/ui-ux/lib/api/projects";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import { SketchCard } from "@/ui-ux/components/notebook/ui";

function Items({ label, items }: { label: string; items: string[] }) {
  if (!items.length) return null;
  return <div className="space-y-1">
    <p className="font-bold">{label}</p>
    <ul className="list-disc space-y-1 pl-5">{items.map((item, index) => <li key={index} className="break-words">{item}</li>)}</ul>
  </div>;
}

export function LearningFiles({ material, code }: { material: LearningPackage; code: string }) {
  const files = [...material.starterFiles, ...(material.sampleData ?? [])];
  return <section aria-label="Tài liệu khởi động" className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-lg font-extrabold">Tài liệu khởi động</h3>
      <InkButton variant="royal" size="sm" onClick={() => downloadStarter(material, code)}>Tải bộ khởi tạo ZIP</InkButton>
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

export function TemplateGuide({ definition, code }: { definition: TemplateDefinition; code: string }) {
  const d = definition;
  const taskNames = new Map(d.sprints.flatMap(sprint => sprint.tasks.flatMap(task => task.key ? [[task.key, task.title] as const] : [])));
  return <div className="space-y-4 text-sm">
    <SketchCard hover={false} className="space-y-3 p-4">
      <h3 className="text-lg font-extrabold">Tổng quan và phạm vi</h3>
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
      {d.documentation && <details className="rounded-lg border border-dashed border-[var(--ink)] p-2">
        <summary className="focus-ink cursor-pointer font-bold">Đọc hướng dẫn đầy đủ</summary>
        <div className="mt-2 whitespace-pre-wrap break-words">{d.documentation}</div>
      </details>}
    </SketchCard>
    <SketchCard hover={false} className="space-y-3 p-4">
      {d.learningPackage ? <LearningFiles material={d.learningPackage} code={code} /> : <p>Mẫu này có đề bài và kế hoạch. Gói mã khởi tạo chưa được đính kèm.</p>}
    </SketchCard>
  </div>;
}
