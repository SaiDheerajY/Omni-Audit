const documentRepository = require("../repositories/documentRepository");
const queryRepository = require("../repositories/queryRepository");
const { generateAnswer, generateEmbedding } = require("./geminiService");
const AppError = require("../utils/AppError");

function buildContext(chunks) {
  return chunks
    .map((chunk, index) => {
      return [
        `[Source ${index + 1}: ${chunk.filename}, chunk ${chunk.chunk_index}]`,
        chunk.chunk_text,
      ].join("\n");
    })
    .join("\n\n");
}

async function answerPolicyQuestion({ userId, question }) {
  const hasCompletedDocuments = await documentRepository.hasCompletedDocuments(userId);

  if (!hasCompletedDocuments) {
    throw new AppError("No completed policy documents are available for this question.", 400);
  }

  const questionEmbedding = await generateEmbedding(question);
  const relevantChunks = await documentRepository.getRelevantChunks({
    userId,
    embedding: questionEmbedding,
    limit: 5,
  });

  if (relevantChunks.length === 0) {
    throw new AppError("No embedded policy chunks are available for this question.", 400);
  }

  const answer = await generateAnswer({
    context: buildContext(relevantChunks),
    question,
  });

  await queryRepository.createQuery({ userId, question, answer });

  return {
    answer,
    sources: relevantChunks.map((chunk) => ({
      documentId: chunk.document_id,
      filename: chunk.filename,
      chunkIndex: chunk.chunk_index,
      excerpt: chunk.chunk_text,
      similarity: Number(chunk.similarity),
    })),
  };
}

async function listQueryHistory(userId) {
  return queryRepository.listQueriesByUser(userId);
}

module.exports = {
  answerPolicyQuestion,
  listQueryHistory,
};
