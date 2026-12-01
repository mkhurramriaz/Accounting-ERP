const mongoose = require('mongoose');

// Quotes share the invoice document shape but live in their own collection.
// This also satisfies the Invoice.converted.quote reference.
const Invoice = require('./Invoice');
const quoteSchema = Invoice.schema.clone();

quoteSchema.path('status').enumValues = [
  'draft',
  'pending',
  'sent',
  'accepted',
  'declined',
  'cancelled',
  'on hold',
];

module.exports = mongoose.model('Quote', quoteSchema, 'quotes');
