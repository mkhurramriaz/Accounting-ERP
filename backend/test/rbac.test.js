const test = require('node:test');
const assert = require('node:assert/strict');
require('module-alias/register');
const { managerOnly, requirePasswordChanged, managerOrSelf, isManager } = require('../src/middlewares/rbac');
const employees = require('../src/controllers/employeeController');

function response() {
  return { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
}

test('legacy owner and manager roles are managers; employees are not', () => {
  assert.equal(isManager({ role: 'owner' }), true);
  assert.equal(isManager({ role: 'manager' }), true);
  assert.equal(isManager({ role: 'employee' }), false);
});

test('manager-only middleware rejects employees and accepts managers', () => {
  const res = response();
  let called = false;
  managerOnly({ admin: { role: 'employee' } }, res, () => { called = true; });
  assert.equal(res.statusCode, 403);
  assert.equal(called, false);
  managerOnly({ admin: { role: 'owner' } }, response(), () => { called = true; });
  assert.equal(called, true);
  let managerCalled = false;
  managerOnly({ admin: { role: 'manager' } }, response(), () => { managerCalled = true; });
  assert.equal(managerCalled, true);
});

test('temporary-password accounts can only reach the password change route', () => {
  const res = response();
  let called = false;
  requirePasswordChanged({ admin: { mustChangePassword: true }, path: '/invoice/list' }, res, () => { called = true; });
  assert.equal(res.statusCode, 403);
  assert.equal(called, false);
  const reqsRes = response();
  requirePasswordChanged({ admin: { mustChangePassword: true }, path: '/approval-requests' }, reqsRes, () => { called = true; });
  assert.equal(reqsRes.statusCode, 403);
  assert.equal(called, false);
  requirePasswordChanged({ admin: { mustChangePassword: true }, path: '/admin/change-temporary-password' }, response(), () => { called = true; });
  assert.equal(called, true);
});

test('employees can read only their own account record', () => {
  const res = response();
  let called = false;
  managerOrSelf({ admin: { _id: 'employee-a', role: 'employee' }, params: { id: 'employee-b' } }, res, () => { called = true; });
  assert.equal(res.statusCode, 403);
  assert.equal(called, false);
  managerOrSelf({ admin: { _id: 'employee-a', role: 'employee' }, params: { id: 'employee-a' } }, response(), () => { called = true; });
  assert.equal(called, true);
});

test('employee creation rejects mismatched confirmPassword and rejects role injection', async () => {
  const mismatchRes = response();
  await employees.create({
    body: { name: 'Jane Doe', email: 'jane@example.com', temporaryPassword: 'Password1!', confirmPassword: 'Password2!' },
  }, mismatchRes);
  assert.equal(mismatchRes.statusCode, 400);

  const roleRes = response();
  await employees.create({
    body: { name: 'Jane Doe', email: 'jane@example.com', temporaryPassword: 'Password1!', role: 'manager' },
  }, roleRes);
  assert.equal(roleRes.statusCode, 400);
});
