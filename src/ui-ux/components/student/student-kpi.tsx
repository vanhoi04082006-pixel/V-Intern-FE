"use client";

import { useState } from "react";
import { getKpis, getLedger, getSalary } from "@/lib/api/outcomes";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import { InkBadge, SketchCard, formatDateTimeVN } from "@/ui-ux/components/notebook/ui";
import { EmptyState, PencilLines, SectionError, StaffPageHeader } from "@/ui-ux/components/staff/staff-kit";
import { InkLink, selectStyle } from "@/ui-ux/components/workspace/live-actions";
import { useApi } from "@/ui-ux/lib/use-api";

type Tab = "kpi" | "salary";
type Records = ReturnType<typeof useApi<Awaited<ReturnType<typeof getKpis>>>>;
const transactionLabels = {
  kpi_earning: "Thu nhập KPI", bonus: "Thưởng", penalty: "Phạt", adjustment: "Điều chỉnh", reversal: "Đảo giao dịch",
};
const amount = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });

function KpiList({ records }: { records: Records }) {
  if (records.loading) return <PencilLines rows={3} />;
  if (records.error) return <SectionError message={records.error} onRetry={records.reload} />;
  if (!records.data?.length) return <EmptyState title="Chưa có kết quả KPI" />;
  return <section aria-label="Các kỳ KPI" className="grid gap-4 sm:grid-cols-2">
    {records.data.map(item => <SketchCard key={item.id} hover={false} className="space-y-3 p-4">
      <h2 className="text-lg font-extrabold">{item.periodName ?? "Kỳ KPI"}</h2>
      <InkBadge tone={item.status === "calculated" ? "blue" : "neutral"}>{item.finalScore === null ? "Chưa đủ dữ liệu" : amount.format(item.finalScore) + " / 100"}</InkBadge>
      <p className="text-sm text-[var(--ink-soft)]">Tổng hợp {formatDateTimeVN(item.calculatedAt)}</p>
      <InkLink href={`/intern/kpi/${item.id}`}>Xem nguồn điểm</InkLink>
    </SketchCard>)}
  </section>;
}

function SalaryTab({ records }: { records: Records }) {
  const [period, setPeriod] = useState("");
  const [page, setPage] = useState(1);
  const balance = useApi(() => getSalary(undefined, period || undefined), [period]);
  const ledger = useApi(() => getLedger(page, undefined, period || undefined), [page, period]);
  const periods = new Map((records.data ?? []).flatMap(entry => entry.periodId ? [[entry.periodId, entry.periodName ?? "Kỳ KPI"] as const] : []));
  return <section className="space-y-4">
    {records.error && <SectionError message={records.error} onRetry={records.reload} />}
    <label className="grid max-w-md gap-1 text-sm font-semibold">Kỳ lương ảo
      <select className={selectStyle} value={period} onChange={event => { setPeriod(event.target.value); setPage(1); }}>
        <option value="">Mọi kỳ</option>
        {Array.from(periods, ([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>
    {balance.loading ? <PencilLines rows={1} /> : balance.error ? <SectionError message={balance.error} onRetry={balance.reload} /> :
      balance.data && <div className="grid gap-4 sm:grid-cols-2">
        <SketchCard hover={false} className="space-y-2 p-4">
          <h2 className="font-extrabold">Số dư từ sổ giao dịch</h2>
          <p className="text-2xl font-extrabold tabular">{amount.format(balance.data.balance)} <span className="text-sm">{balance.data.unit === "VND_VIRTUAL" ? "đ ảo" : balance.data.unit}</span></p>
        </SketchCard>
        <SketchCard hover={false} className="space-y-2 p-4">
          <h2 className="font-extrabold">{period ? "Thu nhập kỳ đang chọn" : "Thu nhập KPI mọi kỳ"}</h2>
          <p className="text-2xl font-extrabold tabular">{amount.format(balance.data.earnedThisPeriod)}</p>
        </SketchCard>
      </div>}
    <SketchCard hover={false} className="space-y-3 p-4">
      <h2 className="font-extrabold">Sổ giao dịch</h2>
      {ledger.loading ? <PencilLines rows={3} /> : ledger.error ? <SectionError message={ledger.error} onRetry={ledger.reload} /> :
        ledger.data?.items.length ? <>
          <div className="overflow-auto">
            <table className="ink-table w-full min-w-[40rem] text-sm">
              <thead><tr><th>Thời gian</th><th>Giao dịch</th><th>Kỳ</th><th className="text-right">Số tiền ảo</th><th>Nội dung</th></tr></thead>
              <tbody>{ledger.data.items.map(item => <tr key={item.id}>
                <td>{formatDateTimeVN(item.createdAt)}</td>
                <td><InkBadge tone={item.amount < 0 ? "red" : "blue"}>{transactionLabels[item.type]}</InkBadge></td>
                <td>{item.kpiPeriodId ? periods.get(item.kpiPeriodId) ?? "Kỳ KPI" : "—"}</td>
                <td className="text-right font-bold tabular">{item.amount > 0 ? "+" : ""}{amount.format(item.amount)}</td>
                <td>{item.breakdown ? <dl className="space-y-1">
                  <div><dt className="inline font-semibold">Lương cơ bản </dt><dd className="inline">{amount.format(item.breakdown.baseAmount)}</dd></div>
                  <div><dt className="inline font-semibold">Hệ số đóng góp </dt><dd className="inline">{amount.format(item.breakdown.contributionFactor*100)}%</dd></div>
                  <div><dt className="inline font-semibold">Thưởng hiệu suất </dt><dd className="inline">{amount.format(item.breakdown.performanceBonus)}</dd></div>
                  <div><dt className="inline font-semibold">Khấu trừ </dt><dd className="inline">{amount.format(item.breakdown.penalty)}</dd></div>
                </dl> : item.description}</td>
              </tr>)}</tbody>
            </table>
          </div>
          <nav aria-label="Trang sổ giao dịch" className="flex items-center gap-3">
            <InkButton size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Trước</InkButton>
            <span>Trang {page}/{ledger.data.totalPages} · {ledger.data.total} giao dịch</span>
            <InkButton size="sm" variant="outline" disabled={page >= ledger.data.totalPages} onClick={() => setPage(page + 1)}>Sau</InkButton>
          </nav>
        </> : <EmptyState title="Chưa có giao dịch trong sổ" />}
    </SketchCard>
  </section>;
}

export default function StudentKpi({ initialTab = "kpi" }: { initialTab?: Tab } = {}) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const records = useApi(getKpis, []);
  return <div className="space-y-4">
    <StaffPageHeader eyebrow="Kết quả thực tập" title="KPI và lương ảo" sub="Xem mục tiêu theo từng kỳ và các khoản thưởng, trừ đã ghi nhận." />
    <div data-slot="collection-toolbar" className="flex flex-wrap items-center gap-2" role="tablist" aria-label="KPI và lương ảo">
      {([["kpi", "KPI"], ["salary", "Lương ảo"]] as const).map(([id, label]) =>
        <InkButton key={id} id={`tab-${id}`} role="tab" aria-selected={tab === id} aria-controls={`panel-${id}`}
          variant={tab === id ? "royal" : "outline"} onClick={() => setTab(id)}>{label}</InkButton>,
      )}
    </div>
    <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
      {tab === "kpi" ? <KpiList records={records} /> : <SalaryTab records={records} />}
    </div>
  </div>;
}
