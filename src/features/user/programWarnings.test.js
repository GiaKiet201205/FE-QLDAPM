import test from 'node:test';
import assert from 'node:assert/strict';
import { warningAcknowledgements, warningProgramName, warningTargets, isLowerTarget } from './programWarnings.js';

test('backend consent tokens stay unchanged', () => {
  const token = 'Bạn đang học lớp TOEIC-950 (Target: {LR_TOTAL=950.00}).';
  assert.deepEqual(warningAcknowledgements([{ acknowledgement: token }]), [token]);
  assert.deepEqual(warningAcknowledgements([token]), [token]);
});
test('detect lower shared target without misclassifying different targets', () => {
  assert.equal(isLowerTarget({ currentTargets: { LR_TOTAL: 950 }, newTargets: { LR_TOTAL: 800 } }), true);
  assert.equal(isLowerTarget({ currentTargets: { LR_TOTAL: 800 }, newTargets: { LR_TOTAL: 950 } }), false);
  assert.equal(isLowerTarget({ currentTargets: { LR_TOTAL: 950 }, newTargets: { SW_TOTAL: 240 } }), false);
});
test('translate program and target labels', () => {
  assert.equal(warningProgramName('course-toeic'), 'TOEIC');
  assert.deepEqual(warningTargets({ LR_TOTAL: 750, SW_TOTAL: 240 }), [
    { type: 'LR_TOTAL', label: 'Nghe & Đọc', value: '750' },
    { type: 'SW_TOTAL', label: 'Nói & Viết', value: '240' },
  ]);
});
