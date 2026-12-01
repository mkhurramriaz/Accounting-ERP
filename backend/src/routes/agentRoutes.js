const express = require('express');
const router = express.Router();
const agentController = require('../controllers/agentController');
const adminAuth = require('../controllers/coreControllers/adminAuth');

router.post('/chat', adminAuth.isValidAuthToken, agentController.handleAgentChat);

module.exports = router;
