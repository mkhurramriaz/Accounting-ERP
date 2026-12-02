const express = require('express');
const router = express.Router();
const agentController = require('../controllers/agentController');
const adminAuth = require('../controllers/coreControllers/adminAuth');
const knowledgeBaseController = require('../controllers/knowledgeBaseController');
const uploadKnowledgePdfs = require('../middlewares/knowledgeBaseUpload');
const { catchErrors } = require('../handlers/errorHandlers');

router.use(adminAuth.isValidAuthToken, (req, res, next) => {
  if (req.admin?.role !== 'owner') {
    return res.status(403).json({ success: false, message: 'Only account owners can manage the company knowledge base.' });
  }
  next();
});

router.post('/chat', catchErrors(agentController.handleAgentChat));
router.get('/knowledge/documents', catchErrors(knowledgeBaseController.listDocuments));
router.post('/knowledge/documents', uploadKnowledgePdfs, catchErrors(knowledgeBaseController.uploadDocuments));
router.post('/knowledge/documents/:id/reprocess', catchErrors(knowledgeBaseController.reprocessDocument));
router.delete('/knowledge/documents/delete/:id', catchErrors(knowledgeBaseController.deleteDocument));

module.exports = router;
