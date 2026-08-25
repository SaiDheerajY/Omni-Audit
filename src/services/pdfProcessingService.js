const documentRepository = require("../repositories/documentRepository");
const { splitTextIntoChunks } = require("./chunkService");
const { generateEmbeddings } = require("./geminiService");
const { extractTextFromPdf } = require("./pdfService");

async function parseUploadedDocument(documentId, options = {}) {
  const { jobId } = options;
  const document = await documentRepository.findDocumentById(documentId);

  if (!document) {
    throw new Error(`Document ${documentId} was not found.`);
  }

  await documentRepository.updateDocumentStatus(documentId, "processing");

  try {
    const text = await extractTextFromPdf(document.upload_path);
    const chunks = splitTextIntoChunks(text);

    if (chunks.length === 0) {
      throw new Error("No extractable text was found in the PDF.");
    }

    console.log(
      `Parsed PDF into ${chunks.length} document chunks for document ${documentId} (BullMQ job ${jobId || "n/a"}).`
    );

    await documentRepository.replaceDocumentChunks(documentId, chunks);

    return { chunkCount: chunks.length };
  } catch (error) {
    await documentRepository.updateDocumentStatus(documentId, "failed");
    throw error;
  }
}

async function generateDocumentEmbeddings(documentId, options = {}) {
  const { jobId } = options;
  const document = await documentRepository.findDocumentById(documentId);

  if (!document) {
    console.warn(
      `Skipping embedding generation because document ${documentId} was removed (BullMQ job ${jobId || "n/a"}).`
    );
    return;
  }

  await documentRepository.updateDocumentStatus(documentId, "processing");

  try {
    const chunks = await documentRepository.listChunksByDocumentId(documentId);

    if (chunks.length === 0) {
      throw new Error(`Document ${documentId} has no chunks to embed.`);
    }

    const chunksToEmbed = chunks.filter((chunk) => !chunk.embedding);

    if (chunksToEmbed.length === 0) {
      await documentRepository.updateDocumentStatus(documentId, "completed");
      console.log(
        `Document ${documentId} already has embeddings for all ${chunks.length} chunks (BullMQ job ${jobId || "n/a"}).`
      );
      return;
    }

    const totalExtractedTextLength = chunks.reduce(
      (total, chunk) => total + chunk.chunk_text.length,
      0
    );
    const averageChunkSize = Math.round(totalExtractedTextLength / chunks.length);

    console.log(
      `Starting embedding generation for document ${documentId} (BullMQ job ${jobId || "n/a"}).`
    );
    console.log(`Total chunks: ${chunks.length}.`);
    console.log(`Chunks requiring embeddings: ${chunksToEmbed.length}.`);
    console.log(`Total extracted text length: ${totalExtractedTextLength} characters.`);
    console.log(`Average chunk size: ${averageChunkSize} characters.`);

    if (chunks.length > 100) {
      console.warn(
        `Document produced ${chunks.length} chunks; Gemini free-tier embedding limits may be exceeded.`
      );
    }

    const { embeddings, stats } = await generateEmbeddings(
      chunksToEmbed.map((chunk) => chunk.chunk_text),
      {
        documentId,
        jobId,
        onBatchComplete: async ({ embeddings: batchEmbeddings, startIndex }) => {
          const batchChunks = chunksToEmbed.slice(
            startIndex,
            startIndex + batchEmbeddings.length
          );

          await documentRepository.updateChunkEmbeddings(
            batchChunks.map((chunk, index) => ({
              id: chunk.id,
              embedding: batchEmbeddings[index],
            }))
          );

          console.log(
            `Saved ${batchChunks.length} chunk embeddings for document ${documentId} (BullMQ job ${jobId || "n/a"}, batch starting at chunk ${startIndex}).`
          );
        },
      }
    );

    await documentRepository.updateDocumentStatus(documentId, "completed");
    console.log(
      `Completed embedding generation for document ${documentId} (BullMQ job ${jobId || "n/a"}): total chunks=${chunks.length}, embedded chunks=${embeddings.length}, embedding API calls=${stats.apiCalls}, retries=${stats.retryCount}.`
    );
  } catch (error) {
    await documentRepository.updateDocumentStatus(documentId, "failed");
    console.error(
      `Embedding generation failed for document ${documentId} (BullMQ job ${jobId || "n/a"}).`
    );
    throw error;
  }
}

module.exports = {
  generateDocumentEmbeddings,
  parseUploadedDocument,
};
