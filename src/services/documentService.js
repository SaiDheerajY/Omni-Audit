const fs = require("fs/promises");
const path = require("path");
const documentRepository = require("../repositories/documentRepository");
const { enqueuePdfEmbedding, removeQueuedPdfJobs } = require("../queues/pdfProcessingQueue");
const { env } = require("../config/env");
const { parseUploadedDocument } = require("./pdfProcessingService");
const AppError = require("../utils/AppError");

async function uploadDocument({ userId, file }) {
  if (!file) {
    throw new AppError("PDF file is required.", 400);
  }

  const document = await documentRepository.createDocument({
    userId,
    filename: file.originalname,
    uploadPath: file.path,
  });

  try {
    await parseUploadedDocument(document.id);
    await enqueuePdfEmbedding(document.id);
  } catch (error) {
    await documentRepository.updateDocumentStatus(document.id, "failed");
    throw error;
  }

  return documentRepository.findDocumentById(document.id);
}

async function listUserDocuments(userId) {
  return documentRepository.listDocumentsByUser(userId);
}

async function removeUploadedFile(uploadPath) {
  const resolvedUploadDir = path.resolve(env.uploadDir);
  const resolvedUploadPath = path.resolve(uploadPath);

  if (!resolvedUploadPath.startsWith(`${resolvedUploadDir}${path.sep}`)) {
    console.warn(`Skipped deleting upload outside upload directory: ${uploadPath}`);
    return;
  }

  await fs.unlink(resolvedUploadPath).catch((error) => {
    if (error.code !== "ENOENT") {
      throw error;
    }
  });
}

async function deleteDocument({ userId, documentId }) {
  const deletedDocument = await documentRepository.deleteDocumentForUser({
    documentId,
    userId,
  });

  if (!deletedDocument) {
    throw new AppError("Document was not found.", 404);
  }

  await removeQueuedPdfJobs(documentId);
  await removeUploadedFile(deletedDocument.upload_path);
}

module.exports = {
  deleteDocument,
  listUserDocuments,
  uploadDocument,
};
