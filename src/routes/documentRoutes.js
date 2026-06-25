const express = require("express");
const documentController = require("../controllers/documentController");
const authenticateUser = require("../middlewares/authenticateUser");
const uploadPdf = require("../middlewares/uploadPdf");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();

router.use(authenticateUser);
router.get("/", asyncHandler(documentController.listDocuments));
router.post("/upload", uploadPdf.single("file"), asyncHandler(documentController.uploadDocument));
router.delete("/:documentId", asyncHandler(documentController.deleteDocument));

module.exports = router;
