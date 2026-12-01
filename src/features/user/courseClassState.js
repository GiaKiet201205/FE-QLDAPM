import { canonicalCourseId } from '../academic/targetEligibility.js';

// A class is tied to a course; a canonical program may contain several storefront courses.
export function sameCourseProgram(first, second) {
  return first != null && second != null &&
    canonicalCourseId(first) === canonicalCourseId(second);
}

export function currentClassesForCourse(enrollments = [], courseId) {
  return enrollments.filter(row =>
    row.status === 'ACTIVE' &&
    ['DRAFT', 'READY', 'RUNNING'].includes(row.classStatus) &&
    sameCourseProgram(row.courseId, courseId)
  );
}

export function classRegistrationState(classId, enrollments = [], orders = []) {
  if (enrollments.some(row => row.classId === classId && row.status === 'ACTIVE')) {
    return 'enrolled';
  }
  if (orders.some(order => order.status !== 'CANCELLED' &&
    (order.items ?? []).some(item => item.classId === classId))) {
    return 'ordered';
  }
  return null;
}

export function courseRegistrationState(courseId, enrollments = [], orders = []) {
  if (enrollments.some(e => e.status === 'ACTIVE' && sameCourseProgram(e.courseId, courseId))) return 'enrolled';
  if (orders.some(order => order.status === 'PENDING' &&
    (order.items ?? []).some(item => sameCourseProgram(item.courseId, courseId)))) return 'pending';
  return null;
}
