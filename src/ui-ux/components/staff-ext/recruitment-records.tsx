"use client";

import { useCallback, useState } from 'react';
import { ErrorState, LoadingState } from '@/components/shared/data-state';
import { cvState } from '@/components/admin/cv-processing-detail';
import { useResource } from '@/lib/api/use-resource';
import { InkButton } from '@/ui-ux/components/notebook/reveal';
import { formatDateTimeVN, SketchCard } from '@/ui-ux/components/notebook/ui';
import { cvExtension } from '@/ui-ux/lib/api/applications';
import { downloadRoundApplicationCv, getRoundApplication, saveBlobAs } from '@/ui-ux/lib/api/recruitment';
import { getRecruitmentCandidate, recruitmentResultFromRaw, searchRecruitmentCandidates } from '@/ui-ux/lib/api/recruitment-interview';
import { useApp } from '@/ui-ux/lib/store';
import { InterviewVideoReview } from './interview-video-review';
import { StaffPageHeader } from '@/ui-ux/components/staff/staff-kit';

const profileLabels: Record<string, string> = {
  not_started: 'Chưa bắt đầu', role_selected: 'Đã chọn vai trò', interview_in_progress: 'Đang phỏng vấn',
  evaluation_pending: 'Chờ chấm', evaluation_failed: 'Lỗi chấm điểm', passed: 'Đạt', failed: 'Chưa đạt',
};
const profileStatus = (status: string | null) => status ? profileLabels[status] ?? status : 'Chưa có dữ liệu';

export const recruitmentLinkClass = 'focus-ink inline-flex items-center gap-2 rounded-xl border border-[var(--ink)] bg-[var(--paper-raised)] px-3 py-2 text-sm font-semibold hover:bg-[var(--blue-mist)]';

export function RecruitmentCandidateList() {
  const role = useApp(state => state.user?.role);
  const canManageRounds = useApp(state => state.user?.permissions?.includes('applications.manage'));
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const result = useResource(useCallback(signal => searchRecruitmentCandidates(page, pageSize, search, signal), [page, search]));
  return <div className="space-y-4">
    {canManageRounds && <a className="text-sm underline" href={`/#/${role}/recruitment`}>Vòng tuyển dụng</a>}
    <StaffPageHeader eyebrow="Tuyển dụng" title="Hồ sơ phỏng vấn" sub="Tìm ứng viên để xem hồ sơ, hội thoại, bản ghi và kết quả phỏng vấn." />
    <form data-slot="collection-toolbar" className="flex flex-wrap items-end gap-2" onSubmit={event => { event.preventDefault(); setPage(1); setSearch(input.trim()); }}>
      <label className="grid gap-1 text-sm">Tên hoặc email ứng viên
        <input value={input} maxLength={100} onChange={event => setInput(event.target.value)} type="search"
          className="rounded-lg border bg-[var(--paper-raised)] px-3 py-2" />
      </label>
      <InkButton type="submit" size="sm" variant="outline">Tìm hồ sơ</InkButton>
    </form>
    {result.error ? <ErrorState title="Không tải được hồ sơ" error={result.error} onRetry={result.reload} /> :
      !result.data ? <LoadingState /> : result.data.items.length === 0 ? <p>Không có hồ sơ phù hợp.</p> : <>
        <div className="overflow-x-auto">
          <table className="ink-table">
            <thead><tr><th scope="col">Ứng viên</th><th scope="col">Vị trí</th><th scope="col">Trạng thái</th><th scope="col">Thao tác</th></tr></thead>
            <tbody>{result.data.items.map(item => <tr key={item.userId}>
              <td><strong>{item.displayName ?? 'Ứng viên'}</strong><p className="break-all text-sm">{item.email}</p></td>
              <td>{item.roleCode ?? '—'}</td><td>{profileStatus(item.status)}</td>
              <td><a className={recruitmentLinkClass} href={`/#/${role}/recruitment/candidate/${encodeURIComponent(item.userId)}`}
                target="_blank" rel="noopener" aria-label={`Xem hồ sơ ${item.displayName ?? item.email} (tab mới)`}>Xem hồ sơ</a></td>
            </tr>)}</tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <InkButton size="sm" variant="outline" disabled={page <= 1 || result.loading} onClick={() => setPage(page - 1)}>Trang trước</InkButton>
          <span role="status" className="text-sm">Trang {page} · {result.data.total} hồ sơ</span>
          <InkButton size="sm" variant="outline" disabled={page * pageSize >= result.data.total || result.loading} onClick={() => setPage(page + 1)}>Trang tiếp</InkButton>
        </div>
      </>}
  </div>;
}

export function RecruitmentCandidateRecord({ id }: { id: string }) {
  const role = useApp(state => state.user?.role);
  const state = useResource(useCallback(signal => getRecruitmentCandidate(id, signal), [id]));
  const candidate = state.data;
  const rawResult = candidate?.raw.result;
  const result = rawResult && typeof rawResult === 'object' && !Array.isArray(rawResult)
    ? recruitmentResultFromRaw(rawResult as Record<string, unknown>) : null;

  return <div className="space-y-4">
    <a className="text-sm underline" href={`/#/${role}/recruitment/candidates`}>Danh sách hồ sơ phỏng vấn</a>
    <StaffPageHeader eyebrow="Tuyển dụng" title="Hồ sơ ứng viên" />
    {state.error ? <ErrorState title="Không tải được hồ sơ ứng viên" error={state.error} onRetry={state.reload} /> :
      !candidate ? <LoadingState /> : <>
        <SketchCard hover={false} className="space-y-2 p-4">
          <h2 className="text-lg font-extrabold">{candidate.displayName ?? 'Ứng viên'}</h2>
          {candidate.email && <p className="break-all text-sm">{candidate.email}</p>}
          <p className="text-sm">{candidate.roleCode ?? 'Chưa chọn vị trí'} · {profileStatus(candidate.status)}</p>
        </SketchCard>
        <InterviewVideoReview key={id} candidate={id} />
        {!!candidate.applications?.length && <SketchCard as="section" hover={false} className="space-y-2 p-4">
          <h2 className="text-lg font-extrabold">Hồ sơ CV</h2>
          <ul className="space-y-2 text-sm">
            {candidate.applications.map(app => <li key={app.id}>
              <a className={recruitmentLinkClass} target="_blank" rel="noopener"
                href={`/#/${role}/recruitment/application/${encodeURIComponent(app.roundId)}/${encodeURIComponent(app.id)}`}>
                {app.roundName}{app.createdAt && ` · ${formatDateTimeVN(app.createdAt)}`}
              </a>
            </li>)}
          </ul>
        </SketchCard>}
        {result && <SketchCard as="section" hover={false} className="space-y-3 p-4" aria-label="Kết quả phỏng vấn">
          <h2 className="text-lg font-extrabold">Kết quả phỏng vấn gần nhất</h2>
          <dl className="grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
            <div><dt>Tổng điểm</dt><dd className="font-bold">{result.overallScore ?? '—'}</dd></div>
            <div><dt>Kỹ thuật</dt><dd className="font-bold">{result.technicalScore ?? '—'}</dd></div>
            <div><dt>Kỹ năng mềm</dt><dd className="font-bold">{result.softScore ?? '—'}</dd></div>
            <div><dt>Đánh giá lúc</dt><dd className="font-bold">{result.evaluatedAt ? formatDateTimeVN(result.evaluatedAt) : '—'}</dd></div>
          </dl>
          {result.feedback && <p className="whitespace-pre-wrap text-sm">{result.feedback}</p>}
          {result.strengths.length > 0 && <div><h3 className="font-bold">Điểm mạnh</h3><ul className="list-disc pl-5 text-sm">
            {result.strengths.map((item, index) => <li key={index}>{item}</li>)}
          </ul></div>}
          {result.weaknesses.length > 0 && <div><h3 className="font-bold">Điểm cần cải thiện</h3><ul className="list-disc pl-5 text-sm">
            {result.weaknesses.map((item, index) => <li key={index}>{item}</li>)}
          </ul></div>}
          {result.criteria.length > 0 && <ul className="grid gap-2 text-sm" aria-label="Điểm theo tiêu chí">
            {result.criteria.map(criterion => <li key={criterion.code} className="rounded border p-2">
              <strong>{criterion.code} · {criterion.score}</strong><p>{criterion.feedback}</p>
            </li>)}
          </ul>}
        </SketchCard>}
      </>}
  </div>;
}

export function RecruitmentApplicationRecord({ roundId, id, canReviewInterviews }: { roundId: string; id: string; canReviewInterviews: boolean }) {
  const role = useApp(state => state.user?.role);
  const state = useResource(useCallback(signal => getRoundApplication(roundId, id, signal), [roundId, id]));
  const [downloadError, setDownloadError] = useState<unknown>();
  const [downloading, setDownloading] = useState(false);
  const app = state.data;

  async function download() {
    if (!app || downloading) return;
    setDownloading(true);
    setDownloadError(undefined);
    try {
      const cv = await downloadRoundApplicationCv(roundId, id);
      saveBlobAs(cv, `CV-${app.fullName.replace(/\s+/g, '-') || 'ung-vien'}.${await cvExtension(cv)}`);
    } catch (error) {
      setDownloadError(error);
    } finally {
      setDownloading(false);
    }
  }

  return <div className="space-y-4">
    <a className="text-sm underline" href={`/#/${role}/recruitment/round/${encodeURIComponent(roundId)}`}>Về chi tiết đợt tuyển</a>
    <StaffPageHeader eyebrow="Tuyển dụng" title="Hồ sơ ứng viên" />
    {state.error ? <ErrorState title="Không tải được hồ sơ ứng viên" error={state.error} onRetry={state.reload} /> :
      !app ? <LoadingState /> : <>
        <SketchCard hover={false} className="space-y-3 p-4">
          <h2 className="text-lg font-extrabold">{app.fullName || 'Ứng viên'}</h2>
          {app.email && <p className="break-all text-sm">{app.email}</p>}
          <p className="text-sm font-semibold">{cvState(app.status)} · {app.matchedRole ?? 'Chưa xác định vị trí'} · CV lần {app.revision ?? '—'}</p>
          <p className="text-sm">{app.analysisFactsPresent ? 'Đã có kết quả phân tích CV' : 'Chưa có kết quả phân tích CV'}</p>
          {app.analysisMatchScore !== null && <p className="text-sm">Điểm phù hợp {app.analysisMatchScore} · {app.analysisMatchLabel}</p>}
          {app.hasCv && <InkButton variant="outline" size="sm" disabled={downloading} onClick={() => void download()}>{downloading ? 'Đang tải…' : 'Tải CV'}</InkButton>}
          {canReviewInterviews && app.candidateUserId && <a className={`ml-2 ${recruitmentLinkClass}`}
            href={`/#/${role}/recruitment/candidate/${encodeURIComponent(app.candidateUserId)}`}>Hồ sơ và kết quả phỏng vấn</a>}
          {downloadError ? <ErrorState title="Không tải được tệp CV" error={downloadError} onRetry={() => void download()} /> : null}
        </SketchCard>
        {canReviewInterviews && (app.candidateUserId
          ? <InterviewVideoReview key={app.candidateUserId} candidate={app.candidateUserId} />
          : <p className="text-sm">Hồ sơ CV chưa liên kết tài khoản phỏng vấn.</p>)}
        {app.booking && <SketchCard as="section" hover={false} className="space-y-2 p-4">
          <h2 className="font-extrabold">Lịch phỏng vấn</h2>
          <p className="text-sm">{app.booking.startsAt ? formatDateTimeVN(app.booking.startsAt) : '—'}
            {app.booking.endsAt && ` đến ${formatDateTimeVN(app.booking.endsAt)}`}
            {app.booking.roleCode && ` · ${app.booking.roleCode}`}
            {app.booking.timezone && ` · ${app.booking.timezone}`}</p>
        </SketchCard>}
        {app.quality && <SketchCard as="section" hover={false} className="space-y-2 p-4">
          <h2 className="font-extrabold">Chất lượng CV · Quy chuẩn {app.quality.rubricVersion}</h2>
          <p>{app.quality.score === null ? 'Chưa đủ dữ liệu' : `Điểm ${app.quality.score}/100`}</p>
          <ul className="list-disc pl-5 text-sm">{app.quality.reasons.map((reason, index) => <li key={index}>{reason}</li>)}</ul>
          {app.quality.emailStatus && <p className="text-sm">Email thông báo · {app.quality.emailStatus}</p>}
        </SketchCard>}
        <section className="space-y-2">
          <h2 className="font-extrabold">Dòng thời gian</h2>
          {app.timeline.length === 0 ? <p className="text-sm">Chưa có sự kiện.</p> : <ol className="space-y-2">
            {app.timeline.slice().reverse().map((entry, index) => <li key={`${entry.createdAt}-${index}`} className="rounded-lg border p-3 text-sm">
              <p className="font-semibold">{entry.message}</p>
              <p className="text-xs">{entry.createdAt && formatDateTimeVN(entry.createdAt)} {entry.kind}</p>
            </li>)}
          </ol>}
        </section>
      </>}
  </div>;
}
