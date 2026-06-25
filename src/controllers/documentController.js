const documentService = require("../services/documentService");

async function uploadDocument(req, res) {
  const document = await documentService.uploadDocument({
    userId: req.user.id,
    file: req.file,
  });

  res.status(202).json({
    message: "Document uploaded and queued for processing.",
    document,
  });
}

async function listDocuments(req, res) {
  const documents = await documentService.listUserDocuments(req.user.id);

  res.json({ documents });
}

async function deleteDocument(req, res) {
  await documentService.deleteDocument({
    userId: req.user.id,
    documentId: req.params.documentId,
  });

  res.status(204).send();
}

module.exports = {
  deleteDocument,
  listDocuments,
  uploadDocument,
};
