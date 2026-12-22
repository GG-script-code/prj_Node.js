const pool = require('../db');

async function create({ type, occurredAt, userId, postId }) {
  const [result] = await pool.execute(
    'INSERT INTO interactions (type, occurred_at, user_id, post_id) VALUES (?, ?, ?, ?)',
    [type, occurredAt, userId, postId]
  );

  return result.insertId;
}

async function update(id, { type, occurredAt, userId, postId }) {
  const [result] = await pool.execute(
    `UPDATE interactions
     SET type = ?, occurred_at = ?, user_id = ?, post_id = ?
     WHERE id = ?`,
    [type, occurredAt, userId, postId, id]
  );

  return result.affectedRows > 0;
}

async function remove(id) {
  const [result] = await pool.execute('DELETE FROM interactions WHERE id = ?', [id]);

  return result.affectedRows > 0;
}

module.exports = { create, update, remove };
