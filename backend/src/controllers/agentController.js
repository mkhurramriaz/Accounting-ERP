exports.handleAgentChat = (req, res) =>
  require('@/controllers/knowledgeBaseController').chat(req, res);
