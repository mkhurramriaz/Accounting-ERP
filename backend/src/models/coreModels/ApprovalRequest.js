const mongoose = require('mongoose');

const approvalRequestSchema = new mongoose.Schema({
  requester: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true, index: true },
  type: {
    type: String,
    enum: ['CREATE_INVOICE', 'DELETE_INVOICE', 'CREATE_QUOTE', 'DELETE_QUOTE', 'CREATE_PAYMENT', 'DELETE_PAYMENT'],
    required: true,
    index: true,
  },
  status: {
    type: String,
    enum: ['PENDING', 'PROCESSING', 'APPROVED', 'REJECTED', 'FAILED'],
    default: 'PENDING',
    index: true,
  },
  proposedData: { type: mongoose.Schema.Types.Mixed },
  targetId: { type: mongoose.Schema.Types.ObjectId },
  snapshot: { type: mongoose.Schema.Types.Mixed },
  decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  decisionAt: { type: Date },
  rejectionReason: { type: String, maxlength: 1000 },
  resultId: { type: mongoose.Schema.Types.ObjectId },
  failureReason: { type: String, maxlength: 1000 },
  history: [{
    action: { type: String, enum: ['SUBMITTED', 'PROCESSING', 'APPROVED', 'REJECTED', 'FAILED'], required: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
    at: { type: Date, default: Date.now },
    reason: { type: String, maxlength: 1000 },
    resultId: { type: mongoose.Schema.Types.ObjectId },
  }],
}, { timestamps: true });

approvalRequestSchema.index({ requester: 1, createdAt: -1 });
approvalRequestSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('ApprovalRequest', approvalRequestSchema);
