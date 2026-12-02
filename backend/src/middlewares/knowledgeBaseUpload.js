const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { storageDir } = require('@/services/knowledgeBase/ingestion');

const maxFileSize = Math.max(1, Number(process.env.AI_KNOWLEDGE_MAX_UPLOAD_MB) || 25) * 1024 * 1024;
fs.mkdirSync(storageDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, storageDir),
    filename: (_req, _file, callback) => callback(null, `${require('crypto').randomUUID()}.pdf`),
  }),
  limits: { fileSize: maxFileSize, files: 10 },
  fileFilter: (_req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const acceptedMimeTypes = ['application/pdf', 'application/x-pdf', 'application/octet-stream'];
    if (extension !== '.pdf' || !acceptedMimeTypes.includes(file.mimetype)) {
      return callback(new Error('Only PDF documents are accepted.'));
    }
    callback(null, true);
  },
}).array('files', 10);

module.exports = (req, res, next) => {
  upload(req, res, (error) => {
    if (!error) return next();
    const status = error instanceof multer.MulterError
      ? (error.code === 'LIMIT_FILE_SIZE' ? 413 : 400)
      : 400;
    return res.status(status).json({ success: false, message: error.message });
  });
};
