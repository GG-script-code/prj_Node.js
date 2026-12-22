const pool = require('../db');

async function create({ nickname, age, city }) {
  const [result] = await pool.execute(
    'INSERT INTO users (nickname, age, city) VALUES (?, ?, ?)',
    [nickname, age, city]
  );

  return result.insertId;
}

async function update(id, { nickname, age, city }) {
  const [result] = await pool.execute(
    'UPDATE users SET nickname = ?, age = ?, city = ? WHERE id = ?',
    [nickname, age, city, id]
  );

  return result.affectedRows > 0;
}

async function remove(id) {
  const [result] = await pool.execute('DELETE FROM users WHERE id = ?', [id]);

  return result.affectedRows > 0;
}

module.exports = { create, update, remove };
