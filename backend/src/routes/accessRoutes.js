const express = require('express');
const { catchErrors } = require('@/handlers/errorHandlers');
const { managerOnly } = require('@/middlewares/rbac');
const employees = require('@/controllers/employeeController');
const approvals = require('@/controllers/approvalRequestController');

const router = express.Router();

router.get('/employees', managerOnly, catchErrors(employees.list));
router.post('/employees', managerOnly, catchErrors(employees.create));
router.patch('/employees/:id/status', managerOnly, catchErrors(employees.setStatus));
router.patch('/employees/:id/password', managerOnly, catchErrors(employees.resetPassword));
router.patch('/admin/change-temporary-password', catchErrors(employees.changeTemporaryPassword));

router.get('/approval-requests', catchErrors(approvals.list));
router.patch('/approval-requests/:id/approve', managerOnly, catchErrors(approvals.approve));
router.patch('/approval-requests/:id/reject', managerOnly, catchErrors(approvals.reject));

module.exports = router;
