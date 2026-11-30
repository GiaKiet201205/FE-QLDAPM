import { formatTargetLabel } from './displayMessages.js';

// Backend strings are consent tokens; presentation fields remain independent.
export function warningAcknowledgements(warnings = []) {
  return warnings.map(warning => typeof warning === 'string' ? warning : warning.acknowledgement);
}
export function warningProgramName(programId) {
  return {
    'course-toeic': 'TOEIC', 'course-ielts': 'IELTS',
    'course-toefl': 'TOEFL', 'course-sat': 'SAT',
  }[programId] ?? 'cùng chương trình';
}
const targetLabels = {
  LR_TOTAL: 'Nghe & Đọc', SW_TOTAL: 'Nói & Viết',
  OVERALL_BAND: 'IELTS Overall', OVERALL_1_6: 'TOEFL Overall',
  TOTAL: 'Tổng điểm',
};
export function warningTargets(targets = {}) {
  return Object.entries(targets)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([type, value]) => ({
      type, label: targetLabels[type] ?? formatTargetLabel(type),
      value: Number(value).toLocaleString('vi-VN', { maximumFractionDigits: 2 }),
    }));
}
export function isLowerTarget(warning) {
  if (!warning || typeof warning === 'string') return false;
  const previous = warning.currentTargets ?? {};
  return Object.entries(warning.newTargets ?? {}).some(([type, value]) =>
    previous[type] != null &&
    Number.isFinite(Number(value)) &&
    Number.isFinite(Number(previous[type])) &&
    Number(value) < Number(previous[type])
  );
}
