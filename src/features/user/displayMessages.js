// Presentation only. Never use these formatted strings for warning acknowledgement,
// API payloads, DB identifiers, or business-rule comparisons.
export const readableTargetLabels = Object.freeze({
  LR_TOTAL: 'Nghe & Đọc (TOEIC)',
  SW_TOTAL: 'Nói & Viết (TOEIC)',
  OVERALL_BAND: 'Điểm Overall (IELTS)',
  OVERALL_1_6: 'Điểm Overall (TOEFL)',
  TOTAL: 'Tổng điểm',
});

const targetMapPattern = /\\{([A-Z][A-Z0-9_]*=-?\\d+(?:\\.\\d+)?(?:,\\s*[A-Z][A-Z0-9_]*=-?\\d+(?:\\.\\d+)?)*)\\}/g;
const targetKeyPattern = /\\b(LR_TOTAL|SW_TOTAL|OVERALL_BAND|OVERALL_1_6|TOTAL)\\b/g;

export function formatTargetLabel(type) {
  if (typeof type !== 'string' || !type.trim()) return 'Mục tiêu học tập';
  return readableTargetLabels[type] ?? type.replaceAll('_', ' ').toLowerCase();
}

export function displayMessage(raw, fallback = 'Không thể xử lý yêu cầu. Vui lòng thử lại.') {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  const clean = raw.trim();
  if (/\\b(?:Loi he thong|API error:|SQL(?:Exception|STATE)?|org\\.springframework|java\\.lang\\.|relation .* does not exist|syntax error at or near)\\b/i.test(clean)) {
    return 'Hệ thống gặp sự cố. Vui lòng thử lại hoặc liên hệ trung tâm.';
  }
  // Outdated backend responses should not instruct staff to change valid targets.
  if (/Thiếu mục tiêu hoặc mục tiêu thấp hơn yêu cầu lớp:/.test(clean)) {
    return 'Không thể xác nhận ghi danh do hệ thống đang dùng quy tắc Target cũ. Vui lòng cập nhật Backend và thử lại.';
  }
  return clean
    .replace(targetMapPattern, (_, contents) => contents.split(/,\\s*/).map(pair => {
      const [type, value] = pair.split('=');
      const numeric = Number(value);
      return `${formatTargetLabel(type)}: ${Number.isFinite(numeric) ? numeric.toLocaleString('vi-VN') : value}`;
    }).join('; '))
    .replace(targetKeyPattern, type => formatTargetLabel(type));
}

export function displayWarningText(raw) {
  return displayMessage(raw);
}
