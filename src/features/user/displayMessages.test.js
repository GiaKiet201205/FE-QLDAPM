import test from 'node:test';
import assert from 'node:assert/strict';
import { displayMessage, displayWarningText } from './displayMessages.js';

test('legacy warning target map is readable and no database field leaks', () => {
  const message = displayWarningText('Lớp hiện tại (Target: {LR_TOTAL=750.00, SW_TOTAL=240.00}).');
  assert.equal(message.includes('LR_TOTAL'), false);
  assert.equal(message.includes('{'), false);
  assert.match(message, /Nghe & Đọc \\(TOEIC\\): 750/);
  assert.match(message, /Nói & Viết \\(TOEIC\\): 240/);
});
test('backend technical exception is hidden from users', () => {
  assert.doesNotMatch(displayMessage('Loi he thong: org.springframework.dao.DataAccessException'), /springframework/);
});
test('outdated admission gate error does not incorrectly blame student', () => {
  assert.match(displayMessage('Thiếu mục tiêu hoặc mục tiêu thấp hơn yêu cầu lớp: LR_TOTAL (tối thiểu 650). Yêu cầu lớp đã thay đổi; liên hệ trung tâm.'), /quy tắc Target cũ/);
});
test('normal business message and missing error fallbacks stay legible', () => {
  assert.equal(displayMessage('Lớp đã đóng đăng ký.'), 'Lớp đã đóng đăng ký.');
  assert.equal(displayMessage(null), 'Không thể xử lý yêu cầu. Vui lòng thử lại.');
});
