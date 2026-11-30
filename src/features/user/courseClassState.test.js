import test from 'node:test';
import assert from 'node:assert/strict';
import { currentClassesForCourse, classRegistrationState, courseRegistrationState, sameCourseProgram } from './courseClassState.js';

test('TOEIC management and storefront course IDs belong to one program', () => {
  assert.equal(sameCourseProgram('course-toeic', 'toeic-650'), true);
  assert.equal(sameCourseProgram('course-toeic', 'course-ielts'), false);
});
test('show active existing classes even when running, and exclude former classes', () => {
  const classes = [
    { classId: 'old', courseId: 'course-toeic', status: 'ACTIVE', classStatus: 'RUNNING' },
    { classId: 'alias', courseId: 'toeic-650', status: 'ACTIVE', classStatus: 'READY' },
    { classId: 'done', courseId: 'course-toeic', status: 'ACTIVE', classStatus: 'COMPLETED' },
    { classId: 'left', courseId: 'course-toeic', status: 'INACTIVE', classStatus: 'RUNNING' },
    { classId: 'ielts', courseId: 'course-ielts', status: 'ACTIVE', classStatus: 'RUNNING' },
  ];
  assert.deepEqual(currentClassesForCourse(classes, 'course-toeic').map(e=>e.classId), ['old','alias']);
});
test('a class already enrolled or ordered cannot be selected again', () => {
  const enrolled = [{ classId: 'joined', status: 'ACTIVE' }];
  const orders = [{ status: 'PENDING', items: [{ classId: 'pending' }] },
    { status: 'CANCELLED', items: [{ classId: 'cancelled' }] }];
  assert.equal(classRegistrationState('joined', enrolled, orders), 'enrolled');
  assert.equal(classRegistrationState('pending', enrolled, orders), 'ordered');
  assert.equal(classRegistrationState('cancelled', enrolled, orders), null);
  assert.equal(classRegistrationState('another', enrolled, orders), null);
});

test('catalog recognizes equivalent program IDs and distinguishes pending from enrolled', () => {
  const enrolled = [{courseId:'course-toeic',status:'ACTIVE'}];
  assert.equal(courseRegistrationState('toeic-650', enrolled, []), 'enrolled');
  const orders = [{status:'PENDING',items:[{courseId:'toeic-650'}]}];
  assert.equal(courseRegistrationState('course-toeic', [], orders), 'pending');
  assert.equal(courseRegistrationState('course-ielts', enrolled, orders), null);
});
