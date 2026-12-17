"use client";

import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import { SketchInput } from "@/ui-ux/components/staff/staff-kit";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui-ux/components/ui/dialog";
import { errorMessage } from "@/ui-ux/lib/api/api-client";
import { createInterviewSlot, listCareerRoleOptions, type RecruitmentRoundDetail } from "@/ui-ux/lib/api/recruitment";
import { useApi } from "@/ui-ux/lib/use-api";

const DEFAULT_TIME_ZONE = "Asia/Ho_Chi_Minh";
const PREPARATION_MINUTES = 60;
const MAX_SLOT_MINUTES = 240;
const MINUTE = 60_000;
const SELECT_CLASS = "focus-ink w-full rounded-xl border-2 border-[var(--ink)] bg-[var(--paper)] px-3 py-2 text-sm";

function earliestStart(now = Date.now()): number {
  return now + PREPARATION_MINUTES * MINUTE;
}

function slotClock(zone: string) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
  return (instant: number) => {
    const parts = formatter.formatToParts(instant);
    const part = (name: string) => parts.find(item => item.type === name)?.value;
    return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
  };
}

function resolveStart(day: string, time: string, zone: string): number | null {
  const fields = `${day}T${time}`;
  const clock = Date.parse(`${fields}Z`);
  if (!Number.isFinite(clock) || new Date(clock).toISOString().slice(0, 16) !== fields) return null;
  try {
    const localFields = slotClock(zone);
    // Convert wall time using offset candidates on either side of a potential DST change.
    const twoDays = 2 * 24 * 60 * MINUTE;
    const offsets = new Set([-twoDays, 0, twoDays].map(delta => {
      const instant = clock + delta;
      return Date.parse(`${localFields(instant)}Z`) - instant;
    }));
    const matches = [...offsets].map(offset => clock - offset).filter(instant => localFields(instant) === fields);
    return matches.length === 1 ? matches[0] : null;
  } catch {
    return null;
  }
}

export function formatInterviewSlotTime(iso: string, timeZone: string): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone }).format(date);
  } catch {
    return date.toLocaleString("vi-VN");
  }
}

export function InterviewSlotDialog({ round, onClose, onCreated }: {
  round: Pick<RecruitmentRoundDetail, "id" | "opensAt">;
  onClose(): void;
  onCreated(): void;
}) {
  const roles = useApi(listCareerRoleOptions);
  const [initial] = useState(() => {
    const opensAt = Date.parse(round.opensAt);
    const earliest = Math.max(earliestStart() + MINUTE, Number.isFinite(opensAt) ? opensAt + MINUTE : 0);
    return slotClock(DEFAULT_TIME_ZONE)(Math.ceil(earliest / (15 * MINUTE)) * 15 * MINUTE);
  });
  const [roleCode, setRoleCode] = useState("");
  const [day, setDay] = useState(initial.slice(0, 10));
  const [time, setTime] = useState(initial.slice(11));
  const [duration, setDuration] = useState("60");
  const [customDuration, setCustomDuration] = useState("60");
  const [timezone, setTimezone] = useState(DEFAULT_TIME_ZONE);
  const [capacity, setCapacity] = useState("5");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const available = roles.data ?? [];
  const role = roleCode || (available.length === 1 ? available[0].code : "");
  const minutes = Number(duration === "custom" ? customDuration : duration);
  const validDuration = Number.isInteger(minutes) && minutes >= 1 && minutes <= MAX_SLOT_MINUTES;
  const zone = timezone.trim();
  const start = zone ? resolveStart(day, time, zone) : null;
  const end = start !== null && validDuration ? start + minutes * MINUTE : null;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    setError("");
    if (!available.some(item => item.code === role)) return setError("Chọn vị trí đang tuyển.");
    if (!zone || start === null) return setError("Kiểm tra ngày, giờ bắt đầu và múi giờ. Nếu giờ bị trùng khi chuyển giờ mùa hè, hãy chọn mốc khác.");
    if (start <= Date.parse(round.opensAt)) return setError("Chọn giờ phỏng vấn sau giờ bắt đầu nhận hồ sơ.");
    if (start < earliestStart()) return setError("Chọn giờ bắt đầu cách hiện tại ít nhất 60 phút để ứng viên có thời gian chuẩn bị.");
    if (end === null) return setError("Chọn thời lượng từ 1 đến 240 phút.");
    const seats = Number(capacity);
    if (!Number.isInteger(seats) || seats < 1 || seats > 100) return setError("Nhập số chỗ từ 1 đến 100.");

    inFlight.current = true;
    setBusy(true);
    try {
      await createInterviewSlot(round.id, {
        roleCode: role, startsAt: new Date(start).toISOString(), endsAt: new Date(end).toISOString(),
        timezone: zone, capacity: seats,
      });
      toast.success("Đã thêm khung giờ phỏng vấn.");
      onCreated();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return <Dialog open onOpenChange={open => { if (!open && !inFlight.current) onClose(); }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto border-2 border-[var(--ink)] bg-[var(--paper-raised)] sm:max-w-lg">
      <DialogHeader>
        <DialogTitle className="font-extrabold">Thêm khung giờ phỏng vấn</DialogTitle>
        <DialogDescription>Chọn vị trí và giờ bắt đầu. Giờ kết thúc được tính theo thời lượng.</DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="space-y-4">
        <fieldset disabled={busy} className="space-y-4">
          <label className="grid gap-1 text-sm font-semibold">Vị trí tuyển
            <select value={role} onChange={event => setRoleCode(event.target.value)} className={SELECT_CLASS}
              disabled={roles.loading || Boolean(roles.error) || !available.length} required>
              <option value="">{roles.loading ? "Đang tải vị trí…" : "Chọn vị trí"}</option>
              {available.map(item => <option key={item.code} value={item.code}>{item.label}</option>)}
            </select>
          </label>
          {roles.error ? <p role="alert" className="text-sm">Chưa tải được vị trí tuyển. <button type="button" className="underline" onClick={roles.reload}>Thử lại</button></p>
            : !roles.loading && !available.length && <p role="status" className="text-sm">Chưa có vị trí đang nhận hồ sơ. Bật tuyển cho vị trí ở mục Danh mục &amp; Nghề nghiệp.</p>}
          <div className="grid grid-cols-2 gap-3">
            <label className="grid min-w-0 gap-1 text-sm font-semibold">Ngày phỏng vấn
              <SketchInput type="date" value={day} onChange={event => setDay(event.target.value)} required />
            </label>
            <label className="grid min-w-0 gap-1 text-sm font-semibold">Giờ bắt đầu
              <SketchInput type="time" value={time} onChange={event => setTime(event.target.value)} required />
            </label>
            <label className="grid gap-1 text-sm font-semibold">Thời lượng
              <select value={duration} onChange={event => setDuration(event.target.value)} className={SELECT_CLASS}>
                {[30, 45, 60, 90, 120].map(value => <option key={value} value={value}>{value} phút</option>)}
                <option value="custom">Tùy chỉnh</option>
              </select>
            </label>
            <label className="grid gap-1 text-sm font-semibold">Số chỗ
              <SketchInput type="number" min={1} max={100} value={capacity} onChange={event => setCapacity(event.target.value)} required />
            </label>
          </div>
          {duration === "custom" && <label className="grid gap-1 text-sm font-semibold">Thời lượng tùy chỉnh (phút)
            <SketchInput type="number" min={1} max={MAX_SLOT_MINUTES} value={customDuration} onChange={event => setCustomDuration(event.target.value)} required />
          </label>}
          <details className="text-sm">
            <summary className="cursor-pointer">{zone === DEFAULT_TIME_ZONE ? "Giờ Việt Nam (UTC+7)" : "Múi giờ"} · Đổi múi giờ</summary>
            <label className="mt-2 grid gap-1">Múi giờ (IANA)
              <SketchInput value={timezone} onChange={event => setTimezone(event.target.value)} maxLength={64} />
            </label>
          </details>
          {end !== null && <p role="status" className="rounded-lg bg-[var(--blue-mist)] px-3 py-2 text-sm font-semibold">
            Kết thúc lúc {formatInterviewSlotTime(new Date(end).toISOString(), zone)}
          </p>}
        </fieldset>
        {error && <p role="alert" className="text-sm font-semibold text-[var(--danger)]">{error}</p>}
        <DialogFooter>
          <InkButton type="button" variant="ghost" size="sm" onClick={onClose} disabled={busy}>Hủy</InkButton>
          <InkButton type="submit" size="sm" disabled={busy || roles.loading || Boolean(roles.error) || !available.length}>
            {busy ? "Đang lưu…" : "Thêm khung giờ"}
          </InkButton>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}
