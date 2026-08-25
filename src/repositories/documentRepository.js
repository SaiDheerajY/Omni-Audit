const pool = require("../db/pool");
const { cosineSimilarity, normalizeEmbedding } = require("../utils/vector");

async function createDocument({ userId, filename, uploadPath }) {
  const result = await pool.query(
    `INSERT INTO documents (user_id, filename, upload_path, processing_status)
     VALUES ($1, $2, $3, 'pending')
     RETURNING id, user_id, filename, upload_path, processing_status, created_at`,
    [userId, filename, uploadPath]
  );

  return result.rows[0];
}

async function listDocumentsByUser(userId) {
  const result = await pool.query(
    `SELECT id, filename, processing_status, created_at
     FROM documents
     WHERE user_id = $1
     ORDER BY created_at DESC`,
    [userId]
  );

  return result.rows;
}

async function findDocumentById(documentId) {
  const result = await pool.query(
    `SELECT id, user_id, filename, upload_path, processing_status, created_at
     FROM documents
     WHERE id = $1`,
    [documentId]
  );

  return result.rows[0] || null;
}

async function updateDocumentStatus(documentId, status) {
  const result = await pool.query(
    `UPDATE documents
     SET processing_status = $2
     WHERE id = $1
     RETURNING id, processing_status`,
    [documentId, status]
  );

  return result.rows[0] || null;
}

async function deleteDocumentForUser({ documentId, userId }) {
  const result = await pool.query(
    `DELETE FROM documents
     WHERE id = $1
       AND user_id = $2
     RETURNING id, upload_path`,
    [documentId, userId]
  );

  return result.rows[0] || null;
}

async function replaceDocumentChunks(documentId, chunks) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query("DELETE FROM document_chunks WHERE document_id = $1", [documentId]);

    for (const chunk of chunks) {
      const embedding = chunk.embedding
        ? JSON.stringify(normalizeEmbedding(chunk.embedding))
        : null;

      await client.query(
        `INSERT INTO document_chunks (document_id, chunk_text, embedding, chunk_index)
         VALUES ($1, $2, $3::jsonb, $4)`,
        [documentId, chunk.text, embedding, chunk.index]
      );
    }

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function listChunksByDocumentId(documentId) {
  const result = await pool.query(
    `SELECT id, document_id, chunk_text, chunk_index, embedding
     FROM document_chunks
     WHERE document_id = $1
     ORDER BY chunk_index ASC`,
    [documentId]
  );

  return result.rows;
}

async function updateChunkEmbeddings(chunksWithEmbeddings) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    for (const chunk of chunksWithEmbeddings) {
      await client.query(
        `UPDATE document_chunks
         SET embedding = $2::jsonb
         WHERE id = $1`,
        [chunk.id, JSON.stringify(normalizeEmbedding(chunk.embedding))]
      );
    }

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function getRelevantChunks({ userId, embedding, limit = 5 }) {
  const result = await pool.query(
    `SELECT
       dc.id,
       dc.document_id,
       d.filename,
       dc.chunk_text,
       dc.chunk_index,
       dc.embedding
     FROM document_chunks dc
     INNER JOIN documents d ON d.id = dc.document_id
     WHERE d.user_id = $1
       AND d.processing_status = 'completed'
       AND dc.embedding IS NOT NULL
     ORDER BY d.created_at DESC, dc.chunk_index ASC`,
    [userId]
  );

  return result.rows
    .map((chunk) => ({
      ...chunk,
      similarity: cosineSimilarity(embedding, chunk.embedding),
    }))
    .sort((left, right) => right.similarity - left.similarity)
    .slice(0, limit);
}

async function hasCompletedDocuments(userId) {
  const result = await pool.query(
    `SELECT EXISTS (
       SELECT 1
       FROM documents
       WHERE user_id = $1
         AND processing_status = 'completed'
     ) AS exists`,
    [userId]
  );

  return result.rows[0]?.exists === true;
}

module.exports = {
  createDocument,
  deleteDocumentForUser,
  findDocumentById,
  getRelevantChunks,
  hasCompletedDocuments,
  listChunksByDocumentId,
  listDocumentsByUser,
  replaceDocumentChunks,
  updateChunkEmbeddings,
  updateDocumentStatus,
};
