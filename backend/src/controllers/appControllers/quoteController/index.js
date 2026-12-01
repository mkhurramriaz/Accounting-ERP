const mongoose = require('mongoose');
const createCRUDController = require('@/controllers/middlewaresControllers/createCRUDController');
const invoiceSchema = require('@/controllers/appControllers/invoiceController/schemaValidate');
const { calculate } = require('@/helpers');
const { increaseBySettingKey, loadSettings } = require('@/middlewares/settings');

const methods = createCRUDController('Quote');
const Quote = mongoose.model('Quote');

methods.create = async (req, res) => {
  const body = req.body;
  const { error } = invoiceSchema.validate(body);
  if (error) {
    return res.status(400).json({ success: false, result: null, message: error.details[0]?.message });
  }

  const items = body.items.map((item) => ({
    ...item,
    total: calculate.multiply(item.quantity, item.price),
  }));
  const subTotal = items.reduce((total, item) => calculate.add(total, item.total), 0);
  const taxTotal = calculate.multiply(subTotal, Number(body.taxRate) / 100);
  const createdQuote = await new Quote({
    ...body,
    items,
    subTotal,
    taxTotal,
    total: calculate.add(subTotal, taxTotal),
    createdBy: req.admin._id,
    pdf: '',
  }).save();

  const result = await Quote.findByIdAndUpdate(
    createdQuote._id,
    { pdf: `quote-${createdQuote._id}.pdf` },
    { new: true }
  ).exec();
  increaseBySettingKey({ settingKey: 'last_quote_number' });
  return res.status(200).json({ success: true, result, message: 'Quote created successfully' });
};

methods.update = async (req, res) => {
  const body = req.body;
  const { error } = invoiceSchema.validate(body);
  if (error) {
    return res.status(400).json({ success: false, result: null, message: error.details[0]?.message });
  }

  const items = body.items.map((item) => ({
    ...item,
    total: calculate.multiply(item.quantity, item.price),
  }));
  const subTotal = items.reduce((total, item) => calculate.add(total, item.total), 0);
  const taxTotal = calculate.multiply(subTotal, Number(body.taxRate) / 100);
  const result = await Quote.findOneAndUpdate(
    { _id: req.params.id, removed: false },
    {
      ...body,
      items,
      subTotal,
      taxTotal,
      total: calculate.add(subTotal, taxTotal),
      pdf: `quote-${req.params.id}.pdf`,
    },
    { new: true, runValidators: true }
  ).exec();

  if (!result) {
    return res.status(404).json({ success: false, result: null, message: 'Quote not found' });
  }
  return res.status(200).json({ success: true, result, message: 'Quote updated successfully' });
};

// Match the existing invoice mail endpoint behavior until premium mail is enabled.
methods.mail = async (_req, res) =>
  res.status(200).json({
    success: true,
    result: null,
    message: 'Please Upgrade to Premium Version to have full features',
  });

methods.convert = async (req, res) => {
  const quote = await Quote.findOne({ _id: req.params.id, removed: false }).exec();
  if (!quote) {
    return res.status(404).json({ success: false, result: null, message: 'Quote not found' });
  }

  const settings = await loadSettings();
  const Invoice = mongoose.model('Invoice');
  const {
    _id,
    __v,
    converted: _converted,
    pdf: _pdf,
    ...quoteData
  } = quote.toObject();
  const result = await new Invoice({
    ...quoteData,
    number: Number(settings.last_invoice_number || 0) + 1,
    converted: { from: 'quote', quote: quote._id },
    pdf: '',
    credit: 0,
    payment: [],
    paymentStatus: 'unpaid',
  }).save();

  const invoice = await Invoice.findByIdAndUpdate(
    result._id,
    { pdf: `invoice-${result._id}.pdf` },
    { new: true }
  ).exec();
  await increaseBySettingKey({ settingKey: 'last_invoice_number' });
  return res.status(200).json({ success: true, result: invoice, message: 'Quote converted to invoice' });
};

module.exports = methods;
