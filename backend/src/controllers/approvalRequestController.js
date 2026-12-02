const Joi = require('joi');
const mongoose = require('mongoose');
const { isManager } = require('@/middlewares/rbac');
const invoiceSchema = require('@/controllers/appControllers/invoiceController/schemaValidate');
const appControllers = require('@/controllers/appControllers');

const types = {
  invoice: { create: 'CREATE_INVOICE', delete: 'DELETE_INVOICE', model: 'Invoice' },
  quote: { create: 'CREATE_QUOTE', delete: 'DELETE_QUOTE', model: 'Quote' },
  payment: { create: 'CREATE_PAYMENT', delete: 'DELETE_PAYMENT', model: 'Payment' },
};

function getRequestModel() { return mongoose.model('ApprovalRequest'); }
function getAuditModel() { return mongoose.model('AuditLog'); }

async function validateCreate(entity, data, requesterId) {
  if (entity === 'invoice' || entity === 'quote') {
    const { error } = invoiceSchema.validate(data);
    if (error) throw Object.assign(new Error(error.details[0]?.message || 'Invalid document data.'), { status: 400 });
    const clientId = data.client?._id || data.client;
    if (!mongoose.isValidObjectId(clientId)) {
      throw Object.assign(new Error('Invalid client ID.'), { status: 400 });
    }
    const client = await mongoose.model('Client').findOne({ _id: clientId, removed: false }).select('_id').lean();
    if (!client) {
      throw Object.assign(new Error('The selected client does not exist.'), { status: 400 });
    }
    return data;
  }

  const schema = Joi.object({
    number: Joi.number().integer().min(1).required(),
    date: Joi.date().required(),
    amount: Joi.number().positive().required(),
    invoice: Joi.string().hex().length(24).required(),
    client: Joi.alternatives().try(Joi.string().hex().length(24), Joi.object()).optional(),
    currency: Joi.string().max(10).optional(),
    ref: Joi.string().allow('').max(500).optional(),
    description: Joi.string().allow('').max(2000).optional(),
  });
  const { error, value } = schema.validate(data, { stripUnknown: true });
  if (error) throw Object.assign(new Error(error.details[0]?.message || 'Invalid payment data.'), { status: 400 });
  const Invoice = mongoose.model('Invoice');
  const invoice = await Invoice.findOne({ _id: value.invoice, removed: false }).select('client currency total discount credit').lean();
  if (!invoice) throw Object.assign(new Error('The selected invoice does not exist.'), { status: 400 });
  if (value.amount > invoice.total - invoice.discount - invoice.credit) {
    throw Object.assign(new Error(`The maximum payment amount is ${invoice.total - invoice.discount - invoice.credit}.`), { status: 400 });
  }
  value.client = value.client?._id || value.client || invoice.client;
  value.currency = value.currency || invoice.currency;
  const Payment = mongoose.model('Payment');
  await new Payment({ ...value, createdBy: requesterId }).validate();
  return value;
}

exports.submit = async (req, res, entity, action) => {
  const config = types[entity];
  if (!config) return res.status(400).json({ success: false, message: 'Unsupported approval operation.' });
  const Request = getRequestModel();
  if (action === 'create') {
    let proposedData;
    try {
      proposedData = await validateCreate(entity, req.body, req.admin._id);
    } catch (error) {
      return res.status(error.status || 400).json({ success: false, message: error.message });
    }
    const request = await Request.create({
      requester: req.admin._id,
      type: config.create,
      proposedData,
      history: [{ action: 'SUBMITTED', actor: req.admin._id }],
    });
    await getAuditModel().create({ actor: req.admin._id, action: 'APPROVAL_SUBMITTED', targetType: config.model, targetId: request._id, details: { requestType: config.create } });
    return res.status(202).json({ success: true, result: request, message: 'Approval request submitted.' });
  }

  const id = req.params.id;
  if (!mongoose.isValidObjectId(id)) return res.status(400).json({ success: false, message: 'Invalid record ID.' });
  const Model = mongoose.model(config.model);
  const target = await Model.findOne({ _id: id, removed: false }).lean();
  if (!target) return res.status(404).json({ success: false, message: `${config.model} not found.` });
  const request = await Request.create({
    requester: req.admin._id,
    type: config.delete,
    targetId: target._id,
    snapshot: target,
    history: [{ action: 'SUBMITTED', actor: req.admin._id }],
  });
  await getAuditModel().create({ actor: req.admin._id, action: 'APPROVAL_SUBMITTED', targetType: config.model, targetId: request._id, details: { requestType: config.delete, recordId: target._id } });
  return res.status(202).json({ success: true, result: request, message: 'Approval request submitted.' });
};

exports.submitQuoteConversion = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid quote ID.' });
  const quote = await mongoose.model('Quote').findOne({ _id: req.params.id, removed: false }).lean();
  if (!quote) return res.status(404).json({ success: false, message: 'Quote not found.' });
  const request = await getRequestModel().create({
    requester: req.admin._id,
    type: 'CREATE_INVOICE',
    proposedData: { conversionQuoteId: quote._id },
    snapshot: quote,
    history: [{ action: 'SUBMITTED', actor: req.admin._id }],
  });
  await getAuditModel().create({ actor: req.admin._id, action: 'APPROVAL_SUBMITTED', targetType: 'Invoice', targetId: request._id, details: { requestType: 'CREATE_INVOICE', sourceQuoteId: quote._id } });
  return res.status(202).json({ success: true, result: request, message: 'Invoice conversion request submitted for manager approval.' });
};

exports.list = async (req, res) => {
  const Request = getRequestModel();
  const query = {};
  if (!isManager(req.admin)) query.requester = req.admin._id;
  if (['PENDING', 'PROCESSING', 'APPROVED', 'REJECTED', 'FAILED'].includes(req.query.status)) query.status = req.query.status;
  if (Object.values(types).some((type) => [type.create, type.delete].includes(req.query.type))) query.type = req.query.type;
  const requests = await Request.find(query)
    .sort({ createdAt: -1 })
    .limit(Math.min(Number(req.query.limit) || 100, 250))
    .populate('requester', 'name surname email role')
    .populate('decidedBy', 'name surname email role')
    .lean();
  return res.json({ success: true, result: requests });
};

async function executeBusinessOperation(request) {
  const action = request.type.startsWith('CREATE_') ? 'create' : 'delete';
  const entity = request.type.split('_')[1].toLowerCase();
  const modelName = types[entity]?.model;
  const controller = request.type === 'CREATE_INVOICE' && request.proposedData?.conversionQuoteId
    ? appControllers.quoteController
    : appControllers[`${entity}Controller`];
  if (!controller || !modelName) throw new Error(`Missing ${entity} controller.`);
  const requester = await mongoose.model('Admin').findById(request.requester).lean();
  if (!requester || !requester.enabled) throw new Error('The requesting employee is no longer active.');

  let payload;
  if (request.type === 'CREATE_INVOICE' && request.proposedData?.conversionQuoteId) {
    const sourceQuote = await mongoose.model('Quote').findOne({ _id: request.proposedData.conversionQuoteId, removed: false }).select('_id').lean();
    if (!sourceQuote) throw Object.assign(new Error('The source quote no longer exists.'), { status: 404 });
  } else if (action === 'create') {
    payload = await validateCreate(entity, { ...(request.proposedData || {}) }, request.requester);
  } else {
    const existingTarget = await mongoose.model(modelName).findOne({ _id: request.targetId, removed: false }).select('_id').lean();
    if (!existingTarget) throw Object.assign(new Error(`${modelName} no longer exists or was already deleted.`), { status: 404 });
  }

  const fakeResponse = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  const params = request.proposedData?.conversionQuoteId
    ? { id: String(request.proposedData.conversionQuoteId) }
    : { id: String(request.targetId) };
  const operation = request.proposedData?.conversionQuoteId ? 'convert' : action;
  await controller[operation]({ admin: requester, body: payload, params }, fakeResponse);
  if (fakeResponse.statusCode < 200 || fakeResponse.statusCode >= 300 || !fakeResponse.body?.success) {
    throw Object.assign(new Error(fakeResponse.body?.message || 'The requested ERP operation failed.'), { status: fakeResponse.statusCode });
  }
  return fakeResponse.body.result?._id || request.targetId;
}

exports.approve = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid request ID.' });
  const Request = getRequestModel();
  const request = await Request.findOneAndUpdate(
    { _id: req.params.id, status: 'PENDING', requester: { $ne: req.admin._id } },
    { $set: { status: 'PROCESSING', decidedBy: req.admin._id, decisionAt: new Date() }, $push: { history: { action: 'PROCESSING', actor: req.admin._id } } },
    { new: true }
  );
  if (!request) return res.status(409).json({ success: false, message: 'Request is unavailable, already decided, or cannot be self-approved.' });
  try {
    const resultId = await executeBusinessOperation(request);
    request.status = 'APPROVED';
    request.resultId = resultId;
    request.history.push({ action: 'APPROVED', actor: req.admin._id, resultId });
    await request.save();
    await getAuditModel().create({ actor: req.admin._id, action: 'APPROVAL_APPROVED', targetType: 'ApprovalRequest', targetId: request._id, details: { requestType: request.type, resultId } });
    return res.json({ success: true, result: request, message: 'Request approved and executed.' });
  } catch (error) {
    request.status = 'FAILED';
    request.failureReason = error.message.slice(0, 1000);
    request.history.push({ action: 'FAILED', actor: req.admin._id, reason: request.failureReason });
    await request.save();
    return res.status(error.status || 422).json({ success: false, result: request, message: `Request execution failed: ${request.failureReason}` });
  }
};

exports.reject = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid request ID.' });
  const { error, value } = Joi.object({ reason: Joi.string().allow('').max(1000).default('') }).validate(req.body || {});
  if (error) return res.status(400).json({ success: false, message: error.details[0].message });
  const Request = getRequestModel();
  const request = await Request.findOneAndUpdate(
    { _id: req.params.id, status: 'PENDING', requester: { $ne: req.admin._id } },
    { $set: { status: 'REJECTED', decidedBy: req.admin._id, decisionAt: new Date(), rejectionReason: value.reason }, $push: { history: { action: 'REJECTED', actor: req.admin._id, reason: value.reason } } },
    { new: true }
  );
  if (!request) return res.status(409).json({ success: false, message: 'Request is unavailable, already decided, or cannot be self-rejected.' });
  await getAuditModel().create({ actor: req.admin._id, action: 'APPROVAL_REJECTED', targetType: 'ApprovalRequest', targetId: request._id, details: { requestType: request.type, reason: value.reason } });
  return res.json({ success: true, result: request, message: 'Request rejected.' });
};

exports.validateCreate = validateCreate;
