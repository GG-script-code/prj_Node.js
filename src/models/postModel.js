const pool = require('../db');

async function create({ title, insertionDate }) {
  const [result] = await pool.execute(
    'INSERT INTO posts (title, insertion_date) VALUES (?, ?)',
    [title, insertionDate]
  );

  return result.insertId;
}

// affectedRows conta le righe trovate, anche se i valori erano già uguali.
async function update(id, { title, insertionDate }) {
  const [result] = await pool.execute(
    'UPDATE posts SET title = ?, insertion_date = ? WHERE id = ?',
    [title, insertionDate, id]
  );

  return result.affectedRows > 0;
}

async function remove(id) {
  const [result] = await pool.execute('DELETE FROM posts WHERE id = ?', [id]);

  return result.affectedRows > 0;
}

// Nel testo SQL entrano solo frammenti fissi; i valori passano sempre dai "?".
async function findAllWithInteractions({ date, city, interactionDate }) {
  const interactionConditions = [];
  const postConditions = [];
  const values = [];

  if (city !== undefined) {
    interactionConditions.push('u.city = ?');
    values.push(city);
  }
  if (interactionDate !== undefined) {
    interactionConditions.push('i.occurred_at BETWEEN ? AND ?');
    values.push(`${interactionDate} 00:00:00`, `${interactionDate} 23:59:59`);
  }
  if (date !== undefined) {
    postConditions.push('p.insertion_date = ?');
    values.push(date);
  }

  const where = (conditions) =>
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  // La sottoquery filtra e conta le interazioni di ogni post, una sola volta.
  // La LEFT JOIN conserva anche i post senza interazioni corrispondenti.
  const [rows] = await pool.execute(
    `SELECT p.id, p.title, p.insertion_date,
            COALESCE(counts.likes, 0) AS likes,
            COALESCE(counts.comments, 0) AS comments,
            COALESCE(counts.total, 0) AS total
     FROM posts p
     LEFT JOIN (
       SELECT i.post_id,
              COUNT(CASE WHEN i.type = 'like' THEN 1 END) AS likes,
              COUNT(CASE WHEN i.type = 'comment' THEN 1 END) AS comments,
              COUNT(*) AS total
       FROM interactions i
       JOIN users u ON u.id = i.user_id
       ${where(interactionConditions)}
       GROUP BY i.post_id
     ) counts ON counts.post_id = p.id
     ${where(postConditions)}
     ORDER BY p.id`,
    values
  );

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    insertionDate: row.insertion_date,
    interactions: {
      likes: row.likes,
      comments: row.comments,
      total: row.total
    }
  }));
}

module.exports = { create, update, remove, findAllWithInteractions };
