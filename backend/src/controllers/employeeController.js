const Joi = require('joi');
const bcrypt = require('bcryptjs');
const { generate: uniqueId } = require('shortid');
const mongoose = require('mongoose');

const Admin = () => mongoose.model('Admin');
const AdminPassword = () => mongoose.model('AdminPassword');
const AuditLog = () => mongoose.model('AuditLog');

function publicEmployee(employee) {
  return {
    _id: employee._id,
    name: [employee.name, employee.surname].filter(Boolean).join(' '),
    email: employee.email,
    role: 'employee',
    enabled: employee.enabled,
    mustChangePassword: Boolean(employee.mustChangePassword),
    created: employee.created,
  };
}

exports.list = async (req, res) => {
  const search = String(req.query.q || '').trim();
  const filter = { role: 'employee', removed: false };
  if (search) {
    const safe = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [{ name: { $regex: safe, $options: 'i' } }, { surname: { $regex: safe, $options: 'i' } }, { email: { $regex: safe, $options: 'i' } }];
  }
  const employees = await Admin().find(filter).select('_id name surname email role enabled mustChangePassword created').sort({ created: -1 }).lean();
  return res.json({ success: true, result: employees.map(publicEmployee) });
};

exports.create = async (req, res) => {
  const { error, value } = Joi.object({
    name: Joi.string().trim().min(2).max(120).required(),
    email: Joi.string().trim().email().max(254).required(),
    temporaryPassword: Joi.string().min(8).max(128).required(),
    confirmPassword: Joi.string().valid(Joi.ref('temporaryPassword')).optional().messages({
      'any.only': 'Temporary password and confirm password must match.',
    }),
  }).validate(req.body);
  if (error) return res.status(400).json({ success: false, message: error.details[0].message });
  const email = value.email.toLowerCase();
  if (await Admin().findOne({ email, removed: false }).select('_id').lean()) {
    return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
  }
  const [first, ...rest] = value.name.trim().split(/\s+/);
  const employee = await Admin().create({ name: first, surname: rest.join(' '), email, role: 'employee', enabled: true, mustChangePassword: true });
  const salt = uniqueId();
  try {
    await AdminPassword().create({ user: employee._id, salt, password: bcrypt.hashSync(salt + value.temporaryPassword), emailVerified: true });
  } catch (error) {
    await Admin().deleteOne({ _id: employee._id });
    throw error;
  }
  await AuditLog().create({ actor: req.admin._id, action: 'EMPLOYEE_CREATED', targetType: 'Admin', targetId: employee._id, details: { email } });
  return res.status(201).json({ success: true, result: publicEmployee(employee), message: 'Employee created. They must change the temporary password on first login.' });
};

exports.setStatus = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid employee ID.' });
  const { error, value } = Joi.object({ enabled: Joi.boolean().required() }).validate(req.body);
  if (error) return res.status(400).json({ success: false, message: error.details[0].message });
  const employee = await Admin().findOneAndUpdate({ _id: req.params.id, role: 'employee', removed: false }, { $set: { enabled: value.enabled } }, { new: true }).select('_id name surname email role enabled mustChangePassword created');
  if (!employee) return res.status(404).json({ success: false, message: 'Employee not found.' });
  if (!value.enabled) await AdminPassword().updateOne({ user: employee._id }, { $set: { loggedSessions: [] } });
  await AuditLog().create({ actor: req.admin._id, action: value.enabled ? 'EMPLOYEE_ACTIVATED' : 'EMPLOYEE_DEACTIVATED', targetType: 'Admin', targetId: employee._id, details: {} });
  return res.json({ success: true, result: publicEmployee(employee), message: 'Employee status updated.' });
};

exports.resetPassword = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid employee ID.' });
  const { error, value } = Joi.object({
    temporaryPassword: Joi.string().min(8).max(128).required(),
    confirmPassword: Joi.string().valid(Joi.ref('temporaryPassword')).optional().messages({
      'any.only': 'Temporary password and confirm password must match.',
    }),
  }).validate(req.body);
  if (error) return res.status(400).json({ success: false, message: error.details[0].message });
  const employee = await Admin().findOne({ _id: req.params.id, role: 'employee', removed: false }).select('_id email');
  if (!employee) return res.status(404).json({ success: false, message: 'Employee not found.' });
  const salt = uniqueId();
  await AdminPassword().updateOne({ user: employee._id, removed: false }, { $set: { salt, password: bcrypt.hashSync(salt + value.temporaryPassword), loggedSessions: [] } });
  await Admin().updateOne({ _id: employee._id }, { $set: { mustChangePassword: true } });
  await AuditLog().create({ actor: req.admin._id, action: 'EMPLOYEE_PASSWORD_RESET', targetType: 'Admin', targetId: employee._id, details: { email: employee.email } });
  return res.json({ success: true, result: { _id: employee._id, mustChangePassword: true }, message: 'Password reset. The employee must change it on next login.' });
};

exports.changeTemporaryPassword = async (req, res) => {
  const { error, value } = Joi.object({ password: Joi.string().min(8).max(128).required(), passwordCheck: Joi.string().valid(Joi.ref('password')).required() }).validate(req.body);
  if (error) return res.status(400).json({ success: false, message: error.details[0].message });
  if (!req.admin.mustChangePassword) return res.status(409).json({ success: false, message: 'No temporary password change is required.' });
  const salt = uniqueId();
  await AdminPassword().updateOne({ user: req.admin._id, removed: false }, { $set: { salt, password: bcrypt.hashSync(salt + value.password) } });
  const employee = await Admin().findByIdAndUpdate(req.admin._id, { $set: { mustChangePassword: false } }, { new: true });
  await AuditLog().create({ actor: req.admin._id, action: 'TEMPORARY_PASSWORD_CHANGED', targetType: 'Admin', targetId: req.admin._id, details: {} });
  return res.json({ success: true, result: { _id: employee._id, mustChangePassword: false }, message: 'Password updated.' });
};
