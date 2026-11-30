import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateStudentClassTarget } from './targetEligibility.js';

const student = { id: 's1', fullName: 'Học viên', status: 'Active' };
const classItem = { id: 'c1', classCode: 'TOEIC-900', courseId: 'course-toeic', status: 'READY' };
const requirements = [{ classId: 'c1', targetType: 'LR_TOTAL', requiredTarget: 900 }];

test('higher chosen class target does not reject an existing learner', () => {
  const result = evaluateStudentClassTarget({
    student, classItem, classTargetRequirements: requirements,
    studentTargets: [{ studentId: 's1', courseId: 'course-toeic', targetType: 'LR_TOTAL', targetValue: 650 }],
  });
  assert.equal(result.eligible, true);
  assert.equal(result.checks[0].targetValue, 650);
});
test('no personal target still permits class choice', () => {
  assert.equal(evaluateStudentClassTarget({
    student, classItem, classTargetRequirements: requirements, studentTargets: [],
  }).eligible, true);
});
test('inactive students and closed classes remain disallowed', () => {
  assert.equal(evaluateStudentClassTarget({ student: {...student,status:'On Leave'}, classItem,
    classTargetRequirements: requirements, studentTargets: [] }).eligible, false);
  assert.equal(evaluateStudentClassTarget({ student, classItem: {...classItem,status:'CLOSED'},
    classTargetRequirements: requirements, studentTargets: [] }).eligible, false);
});
