"use client";

export function studentEmail(code: string): string | null {
  return /^[0-9]{1,64}$/.test(code) ? `${code}@lachong.edu.vn` : null;
}

export function OutlookNotice({ email }: { email?: string | null }) {
  return <p className="mt-2 text-sm leading-relaxed text-[var(--ink-soft)]">
    Đăng nhập <b>Outlook</b> bằng {email ? <b className="break-all">{email}</b> : 'tài khoản email trường'} để nhận thư xác thực, lịch phỏng vấn và thông tin đăng nhập V-INTERN. Nếu chưa thấy thư, kiểm tra mục Thư rác.{' '}
    <a href="https://outlook.office.com/mail/" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-bold text-[var(--royal)] underline underline-offset-4">Mở Outlook</a>
  </p>;
}

export function StudentEmailField({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) {
  return <div className="min-w-0">
    <label htmlFor={id} className="mb-1.5 block text-sm font-bold">Mã sinh viên</label>
    <div className="flex min-w-0 items-stretch overflow-hidden rounded-lg border-2 border-[var(--ink)] bg-[var(--paper)] focus-within:ring-2 focus-within:ring-[var(--royal)]">
      <input id={id} name="studentCode" type="text" inputMode="numeric" autoComplete="off" spellCheck={false}
        required pattern="[0-9]{1,64}" maxLength={64} title="Chỉ nhập mã sinh viên bằng chữ số, không nhập đuôi email."
        value={value} onChange={event => onChange(event.target.value)} placeholder="124001276"
        aria-describedby={`${id}-help`} className="min-h-11 min-w-0 flex-1 bg-transparent px-3 text-sm text-[var(--ink)] outline-none" />
      <span className="flex shrink-0 items-center border-l border-[var(--ink)] px-2 text-xs font-semibold text-[var(--ink)] sm:text-sm">@lachong.edu.vn</span>
    </div>
    <p id={`${id}-help`} className="mt-1.5 text-xs text-[var(--ink-soft)]">Chỉ nhập phần mã số; đuôi @lachong.edu.vn được cố định.</p>
    <OutlookNotice email={studentEmail(value)} />
  </div>;
}
