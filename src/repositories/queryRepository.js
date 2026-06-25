const pool = require("../db/pool");

async function createQuery({ userId, question, answer }) {
  const result = await pool.query(
    `INSERT INTO queries (user_id, question, answer)
     VALUES ($1, $2, $3)
     RETURNING id, user_id, question, answer, created_at`,
    [userId, question, answer]
  );

  return result.rows[0];
}

async function listQueriesByUser(userId) {
  const result = await pool.query(
    `SELECT id, question, answer, created_at
     FROM queries
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT 20`,
    [userId]
  );

  return result.rows;
}

module.exports = {
  createQuery,
  listQueriesByUser,
};
