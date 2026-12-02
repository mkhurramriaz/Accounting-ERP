const express = require('express');
const router = express.Router();
const agentController = require('../controllers/agentController');
const adminAuth = require('../controllers/coreControllers/adminAuth');
const knowledgeBaseController = require('../controllers/knowledgeBaseController');
const uploadKnowledgePdfs = require('../middlewares/knowledgeBaseUpload');
const { catchErrors } = require('../handlers/errorHandlers');
const { managerOnly, requirePasswordChanged } = require('../middlewares/rbac');

router.use(adminAuth.isValidAuthToken, (req, res, next) => {
  next();
});
router.use(requirePasswordChanged);

router.post('/chat', managerOnly, catchErrors(agentController.handleAgentChat));
router.get('/knowledge/documents', managerOnly, catchErrors(knowledgeBaseController.listDocuments));
router.post('/knowledge/documents', managerOnly, uploadKnowledgePdfs, catchErrors(knowledgeBaseController.uploadDocuments));
router.post('/knowledge/documents/:id/reprocess', managerOnly, catchErrors(knowledgeBaseController.reprocessDocument));
router.delete('/knowledge/documents/delete/:id', managerOnly, catchErrors(knowledgeBaseController.deleteDocument));

module.exports = router;
