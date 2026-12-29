const labels: Record<string, string> = {
  technical: "Chuyên môn", soft_skills: "Kỹ năng mềm", english: "Tiếng Anh",
  delivery: "Hoàn thành công việc", quality: "Chất lượng", timeliness: "Đúng hạn",
};

export const kpiMetricLabel = (code: string) => labels[code] ?? "Chỉ số đánh giá";

export function readKpiMeasurement(raw: string | null) {
  try {
    const value = JSON.parse(raw ?? "null");
    if (value?.formula === "kpi-v2" && ["việc", "điểm"].includes(value.unit) &&
      [value.actual, value.assigned, value.target].every(Number.isFinite)) {
      return { actual: Number(value.actual), assigned: Number(value.assigned), target: Number(value.target), unit: String(value.unit),
        bonusRate: Number.isFinite(value.bonusRate) ? Number(value.bonusRate) : null,
        penaltyRate: Number.isFinite(value.penaltyRate) ? Number(value.penaltyRate) : null };
    }
  } catch { /* Older snapshots can lack structured measurements. */ }
  return null;
}
