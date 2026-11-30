import { test, expect } from '@playwright/test';

// Runs only against CI's disposable, migrated and seeded PostgreSQL database.
const api = process.env.E2E_API_URL || 'http://localhost:8080/api';
const password = process.env.E2E_SEED_PASSWORD || '123456';
test.describe.configure({ retries: 0, timeout: 180_000 });

async function login(request, username) {
  const response = await request.post(api + '/auth/login', {
    data: { username, password },
  });
  expect(response.status(), username + ' login').toBe(200);
  return { Authorization: 'Bearer ' + (await response.json()).token };
}
async function call(request, headers, method, path, data) {
  const response = await request.fetch(api + path, {
    method, headers, ...(data === undefined ? {} : { data }),
  });
  const body = await response.text();
  expect(response.ok(), method + ' ' + path + ' returned ' + response.status() +
    ': ' + body.slice(0, 1400)).toBe(true);
  return body ? JSON.parse(body) : null;
}
function futureDay(offset) {
  const d = new Date(Date.now() + 7 * 3600_000);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + offset))
    .toISOString().slice(0, 10);
}

test('linked TOEIC learner registers extra class; Admin confirms deferred order without changing personal targets', async ({ request }) => {
  const admin = await login(request, 'admin');
  const user = await login(request, 'student011');
  const before = await call(request, user, 'GET', '/store/me/enrollments');
  const existing = before.find(e => e.status === 'ACTIVE' && e.classCode === 'TOEIC-650-MOR-01');
  expect(existing).toBeTruthy();

  const suffix = Date.now().toString(36).slice(-7).toUpperCase();
  const date = futureDay(25), finish = futureDay(55);
  const code = 'REG-TOEIC-' + suffix;
  const created = await call(request, admin, 'POST', '/classes', {
    courseId: 'toeic-650', classCode: code, name: 'TOEIC additional class ' + suffix,
    startDate: date, endDate: finish,
    targetRequirements: [{ targetType: 'LR_TOTAL', requiredTarget: 650 }],
    plannedSessions: [{ date, startTime: '14:00', endTime: '16:00' }],
  });
  const classId = created.classId;
  expect(classId).toBeTruthy();
  await call(request, admin, 'PATCH', '/classes/' + classId + '/status', { status: 'READY' });
  await call(request, admin, 'PUT', '/store/admin/classes/' + classId, {
    open: true, capacity: 20, mode: 'Tại trung tâm',
    location: 'Cơ sở Quận 1', time: 'Thứ bảy 14:00 - 16:00',
  });

  const catalog = await call(request, user, 'GET', '/store/catalog');
  expect(catalog.classes.find(c => c.id === classId)).toBeTruthy();
  const targetsBefore = await call(request, admin, 'GET', '/students/demo-student-011');
  const warnings = await call(request, user, 'POST', '/store/me/enrollment-warnings', {
    items: [{ courseId: 'toeic-650', classId }],
  });
  expect(warnings.length).toBeGreaterThan(0);
  expect(warnings[0].currentClassCode).toBe('TOEIC-650-MOR-01');
  expect(warnings[0].newClassCode).toBe(code);

  const submitted = await call(request, user, 'POST', '/store/me/orders', {
    requestKey: 'reg-' + suffix, items: [{ courseId: 'toeic-650', classId }],
    profile: { fullName: 'Lâm Bảo Ngọc', email: 'qa-student011@example.invalid', phone: '0901234567' },
    acknowledgedWarnings: warnings.map(w => w.acknowledgement),
    deferredPayment: true,
  });
  expect(submitted).toMatchObject({
    status: 'PENDING', paymentStatus: 'UNPAID', deferredPayment: true,
  });
  const available = await call(request, user, 'GET', '/store/catalog');
  expect(available.classes.find(c => c.id === classId)?.seats).toBe(20);

  const paged = await call(request, admin, 'GET', '/store/admin/orders?page=0&size=50&filter=all');
  expect(paged.items.find(order => order.id === submitted.id)).toBeTruthy();
  const adminWarnings = await call(request, admin, 'GET',
    '/store/admin/orders/' + submitted.id + '/warnings');
  expect(adminWarnings.map(w => w.acknowledgement)).toEqual(
    warnings.map(w => w.acknowledgement));

  const confirmed = await call(request, admin, 'POST',
    '/store/admin/orders/' + submitted.id + '/confirm', {
      paymentDueDate: futureDay(30), note: 'E2E deferred enrollment reviewed',
      reactivate: false, acknowledgedWarnings: adminWarnings.map(w => w.acknowledgement),
    });
  expect(confirmed.status).toBe('CONFIRMED');
  const after = await call(request, user, 'GET', '/store/me/enrollments');
  expect(after.find(e => e.classId === classId && e.status === 'ACTIVE')).toBeTruthy();
  const targetsAfter = await call(request, admin, 'GET', '/students/demo-student-011');
  expect(targetsAfter.targets).toEqual(targetsBefore.targets);
});
