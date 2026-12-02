const isManager = (user) => ['owner', 'manager'].includes(user?.role);

const managerOnly = (req, res, next) => {
  if (!isManager(req.admin)) {
    return res.status(403).json({ success: false, message: 'Manager access is required.' });
  }
  return next();
};

const requirePasswordChanged = (req, res, next) => {
  const allowed = ['/admin/change-temporary-password'].includes(req.path);
  if (req.admin?.mustChangePassword && !allowed) {
    return res.status(403).json({ success: false, message: 'Change your temporary password before continuing.', code: 'PASSWORD_CHANGE_REQUIRED' });
  }
  return next();
};

const managerOrSelf = (req, res, next) => {
  if (isManager(req.admin) || String(req.params.id) === String(req.admin?._id)) return next();
  return res.status(403).json({ success: false, message: 'You may only view your own account.' });
};

module.exports = { isManager, managerOnly, requirePasswordChanged, managerOrSelf };
