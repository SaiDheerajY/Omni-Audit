const auditService = require("../services/auditService");
const AppError = require("../utils/AppError");

async function queryPolicies(req, res) {
  const question = req.body.question?.trim();

  if (!question) {
    throw new AppError("Question is required.", 400);
  }

  const result = await auditService.answerPolicyQuestion({
    userId: req.user.id,
    question,
  });

  res.json(result);
}

async function listQueries(req, res) {
  const queries = await auditService.listQueryHistory(req.user.id);

  res.json({ queries });
}

module.exports = {
  listQueries,
  queryPolicies,
};
