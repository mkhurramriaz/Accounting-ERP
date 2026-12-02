const mongoose = require('mongoose');

const knowledgeDocumentSchema = new mongoose.Schema({
  originalName: { type: String, required: true, trim: true },
  storageName: { type: String, required: true, unique: true },
  checksum: { type: String, required: true },
  size: { type: Number, required: true },
  status: {
    type: String,
    enum: ['uploaded', 'processing', 'ocr_processing', 'indexed', 'failed'],
    default: 'uploaded',
    index: true,
  },
  pageCount: { type: Number, default: 0 },
  indexedChunks: { type: Number, default: 0 },
  error: { type: String, default: '' },
  embeddingProvider: { type: String, default: '' },
  embeddingModel: { type: String, default: '' },
  uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
  uploadedAt: { type: Date, default: Date.now },
  processedAt: { type: Date },
});

module.exports = mongoose.model('KnowledgeDocument', knowledgeDocumentSchema);
