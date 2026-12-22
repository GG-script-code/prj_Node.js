// Usa sempre il database di prova, mai quello di sviluppo.
process.env.DB_HOST = '127.0.0.1';
process.env.DB_PORT = process.env.DB_TEST_PORT || '3307';

const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../../src/db');
const app = require('../../src/app');
const { startServer } = require('../helpers');

let server;
let baseUrl;
let userId;
let postId;

async function countInteractions() {
  const [rows] = await pool.execute('SELECT COUNT(*) AS total FROM interactions');
  return rows[0].total;
}

function insertInteraction(type, user, post) {
  return pool.execute(
    'INSERT INTO interactions (type, occurred_at, user_id, post_id) VALUES (?, ?, ?, ?)',
    [type, new Date('2026-12-21T00:30:00+01:00'), user, post]
  );
}

before(async () => {
  ({ server, baseUrl } = await startServer(app));
});

after(async () => {
  server.close();
  await pool.end();
});

beforeEach(async () => {
  await pool.execute('DELETE FROM users');
  await pool.execute('DELETE FROM posts');

  const [user] = await pool.execute(
    'INSERT INTO users (nickname, age, city) VALUES (?, ?, ?)',
    ['anna', 30, 'Roma']
  );
  const [post] = await pool.execute(
    'INSERT INTO posts (title, insertion_date) VALUES (?, ?)',
    ['Primo post', '2026-12-20']
  );
  userId = user.insertId;
  postId = post.insertId;
});

test('GET /health si collega al database reale', async () => {
  const response = await fetch(`${baseUrl}/health`);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: 'ok', database: 'connected' });
});

test('migrations.sql crea le tre tabelle', async () => {
  const [rows] = await pool.execute(
    'SELECT table_name AS name FROM information_schema.tables WHERE table_schema = DATABASE() ORDER BY table_name'
  );

  assert.deepEqual(rows.map((row) => row.name), ['interactions', 'posts', 'users']);
});

test('eliminare un utente elimina le sue interazioni', async () => {
  await insertInteraction('like', userId, postId);
  await pool.execute('DELETE FROM users WHERE id = ?', [userId]);

  assert.equal(await countInteractions(), 0);
});

test('eliminare un post elimina le sue interazioni', async () => {
  await insertInteraction('comment', userId, postId);
  await pool.execute('DELETE FROM posts WHERE id = ?', [postId]);

  assert.equal(await countInteractions(), 0);
});

test('il database rifiuta riferimenti inesistenti', async () => {
  await assert.rejects(insertInteraction('like', userId, postId + 1000), {
    code: 'ER_NO_REFERENCED_ROW_2'
  });
});

test('il database rifiuta tipi di interazione non previsti', async () => {
  await assert.rejects(insertInteraction('share', userId, postId));
});

test('la data del post non cambia e occurred_at è salvato in UTC', async () => {
  await insertInteraction('like', userId, postId);

  const [posts] = await pool.execute('SELECT insertion_date FROM posts');
  const [interactions] = await pool.execute(
    'SELECT occurred_at, CAST(occurred_at AS CHAR) AS saved_value FROM interactions'
  );

  assert.equal(posts[0].insertion_date, '2026-12-20');
  assert.equal(interactions[0].saved_value, '2026-12-20 23:30:00');
  assert.equal(interactions[0].occurred_at.toISOString(), '2026-12-20T23:30:00.000Z');
});
