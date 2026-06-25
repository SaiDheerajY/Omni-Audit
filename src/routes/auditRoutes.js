const express = require("express");
const auditController = require("../controllers/auditController");
const authenticateUser = require("../middlewares/authenticateUser");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();

router.use(authenticateUser);
router.post("/query", asyncHandler(auditController.queryPolicies));
router.get("/queries", asyncHandler(auditController.listQueries));

module.exports = router;
