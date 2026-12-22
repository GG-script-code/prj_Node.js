require('./useTestDatabase');

const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../../src/db');
const app = require('../../src/app');
const { startServer } = require('../helpers');

const POST = { title: 'Primo post', insertionDate: '2026-12-20' };
const USER = { nickname: 'anna', age: 30, city: 'Roma' };

let server;
let baseUrl;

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
});

async function request(method, path, body) {
  const response = await fetch(baseUrl + path, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const text = await response.text();

  return { status: response.status, body: text === '' ? null : JSON.parse(text) };
}

async function create(path, body) {
  const response = await request('POST', path, body);

  assert.equal(response.status, 201, JSON.stringify(response.body));
  return response.body.id;
}

function interact(type, userId, postId, occurredAt = '2026-12-21T10:00:00Z') {
  return create('/interactions', { type, occurredAt, userId, postId });
}

async function rowsOf(table) {
  const [rows] = await pool.query('SELECT * FROM ??', [table]);
  return rows;
}

// Restituisce i conteggi nella forma { titolo: [like, commenti, totale] }.
async function countsFor(query = '') {
  const response = await request('GET', `/posts${query}`);

  assert.equal(response.status, 200);
  return Object.fromEntries(
    response.body.map(({ title, interactions }) => [
      title,
      [interactions.likes, interactions.comments, interactions.total]
    ])
  );
}

function assertError(response, status) {
  assert.equal(response.status, status);
  assert.deepEqual(Object.keys(response.body), ['error']);
  assert.deepEqual(Object.keys(response.body.error), ['message']);
  assert.equal(typeof response.body.error.message, 'string');
}

// --- Post e utenti ---

for (const { path, table, body, changed, row } of [
  {
    path: '/posts',
    table: 'posts',
    body: POST,
    changed: { title: 'Titolo nuovo', insertionDate: '2026-12-22' },
    row: { title: 'Titolo nuovo', insertion_date: '2026-12-22' }
  },
  {
    path: '/users',
    table: 'users',
    body: USER,
    changed: { nickname: 'anna_92', age: 31, city: 'Milano' },
    row: { nickname: 'anna_92', age: 31, city: 'Milano' }
  }
]) {
  test(`${path}: inserimento, modifica e cancellazione`, async () => {
    const created = await request('POST', path, body);
    assert.equal(created.status, 201);
    const { id } = created.body;
    assert.deepEqual(created.body, { id, ...body });

    const updated = await request('PUT', `${path}/${id}`, changed);
    assert.equal(updated.status, 200);
    assert.deepEqual(updated.body, { id, ...changed });
    assert.deepEqual((await rowsOf(table)).map((r) => ({ ...r })), [{ id, ...row }]);

    // Ripetere la stessa modifica non è un errore.
    assert.equal((await request('PUT', `${path}/${id}`, changed)).status, 200);

    const deleted = await request('DELETE', `${path}/${id}`);
    assert.deepEqual(deleted, { status: 204, body: null });
    assert.equal((await rowsOf(table)).length, 0);

    assertError(await request('DELETE', `${path}/${id}`), 404);
    assertError(await request('PUT', `${path}/${id}`, changed), 404);
  });
}

test('due utenti possono avere lo stesso nickname', async () => {
  await create('/users', USER);
  await create('/users', USER);

  assert.equal((await rowsOf('users')).length, 2);
});

// --- Interazioni ---

test('/interactions: inserimento, modifica e cancellazione', async () => {
  const userId = await create('/users', USER);
  const postId = await create('/posts', POST);
  const body = { type: 'like', occurredAt: '2026-12-21T00:30:00+01:00', userId, postId };

  const created = await request('POST', '/interactions', body);
  assert.equal(created.status, 201);
  const { id } = created.body;
  assert.deepEqual(created.body, { id, ...body, occurredAt: '2026-12-20T23:30:00.000Z' });

  const changed = { ...body, type: 'comment', occurredAt: '2026-12-22T08:00:00Z' };
  const updated = await request('PUT', `/interactions/${id}`, changed);
  assert.equal(updated.status, 200);
  assert.deepEqual(updated.body, { id, ...changed, occurredAt: '2026-12-22T08:00:00.000Z' });

  const [row] = await rowsOf('interactions');
  assert.equal(row.type, 'comment');
  assert.equal(row.occurred_at.toISOString(), '2026-12-22T08:00:00.000Z');

  assert.equal((await request('DELETE', `/interactions/${id}`)).status, 204);
  assert.equal((await rowsOf('interactions')).length, 0);
  assertError(await request('DELETE', `/interactions/${id}`), 404);
  assertError(await request('PUT', `/interactions/${id}`, changed), 404);
});

test('un utente o un post inesistente viene rifiutato con 400', async () => {
  const userId = await create('/users', USER);
  const postId = await create('/posts', POST);
  const id = await interact('like', userId, postId);
  const body = { type: 'like', occurredAt: '2026-12-21T10:00:00Z', userId, postId };

  for (const wrong of [{ userId: userId + 1000 }, { postId: postId + 1000 }]) {
    assertError(await request('POST', '/interactions', { ...body, ...wrong }), 400);
    assertError(await request('PUT', `/interactions/${id}`, { ...body, ...wrong }), 400);
  }

  const rows = await rowsOf('interactions');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].user_id, userId);
  assert.equal(rows[0].post_id, postId);
});

test('cancellare un utente o un post elimina solo le sue interazioni', async () => {
  const anna = await create('/users', USER);
  const luca = await create('/users', { ...USER, nickname: 'luca' });
  const first = await create('/posts', POST);
  const second = await create('/posts', { ...POST, title: 'Secondo post' });
  await interact('like', anna, first);
  await interact('like', luca, first);
  await interact('comment', luca, second);

  assert.equal((await request('DELETE', `/users/${anna}`)).status, 204);
  assert.deepEqual(await countsFor(), { 'Primo post': [1, 0, 1], 'Secondo post': [0, 1, 1] });

  assert.equal((await request('DELETE', `/posts/${first}`)).status, 204);
  assert.deepEqual(await countsFor(), { 'Secondo post': [0, 1, 1] });
  assert.equal((await rowsOf('interactions')).length, 1);
});

// --- Aggregati e filtri ---

async function createScenario() {
  const anna = await create('/users', USER);
  const luca = await create('/users', { nickname: 'luca', age: 25, city: 'Milano' });
  const sara = await create('/users', { nickname: 'sara', age: 41, city: 'Roma' });
  const clima = await create('/posts', { title: 'Clima', insertionDate: '2026-12-20' });
  const moda = await create('/posts', { title: 'Moda', insertionDate: '2026-12-20' });
  await create('/posts', { title: 'Eventi', insertionDate: '2026-12-21' });

  await interact('like', anna, clima, '2026-12-21T09:00:00Z');
  await interact('comment', anna, clima, '2026-12-21T09:05:00Z');
  await interact('comment', anna, clima, '2026-12-22T09:05:00Z');
  await interact('like', luca, clima, '2026-12-21T12:00:00Z');
  await interact('like', sara, clima, '2026-12-22T12:00:00Z');
  await interact('like', luca, moda, '2026-12-22T15:00:00Z');
}

test('GET /posts senza post restituisce una lista vuota', async () => {
  assert.deepEqual(await request('GET', '/posts'), { status: 200, body: [] });
});

test('GET /posts restituisce la struttura documentata', async () => {
  const userId = await create('/users', USER);
  const id = await create('/posts', POST);
  await interact('like', userId, id);

  assert.deepEqual((await request('GET', '/posts')).body, [
    { id, ...POST, interactions: { likes: 1, comments: 0, total: 1 } }
  ]);
});

test('aggregati e filtri, singoli e combinati', async () => {
  await createScenario();

  const cases = {
    '': { Clima: [3, 2, 5], Moda: [1, 0, 1], Eventi: [0, 0, 0] },
    '?date=2026-12-20': { Clima: [3, 2, 5], Moda: [1, 0, 1] },
    '?date=2026-12-21': { Eventi: [0, 0, 0] },
    '?date=2020-01-01': {},
    '?city=Roma': { Clima: [2, 2, 4], Moda: [0, 0, 0], Eventi: [0, 0, 0] },
    '?city=roma': { Clima: [2, 2, 4], Moda: [0, 0, 0], Eventi: [0, 0, 0] },
    '?city=Napoli': { Clima: [0, 0, 0], Moda: [0, 0, 0], Eventi: [0, 0, 0] },
    '?interactionDate=2026-12-21': { Clima: [2, 1, 3], Moda: [0, 0, 0], Eventi: [0, 0, 0] },
    '?city=Roma&interactionDate=2026-12-21': {
      Clima: [1, 1, 2], Moda: [0, 0, 0], Eventi: [0, 0, 0]
    },
    '?date=2026-12-20&city=Milano': { Clima: [1, 0, 1], Moda: [1, 0, 1] },
    '?date=2026-12-20&interactionDate=2026-12-22': { Clima: [1, 1, 2], Moda: [1, 0, 1] },
    '?date=2026-12-20&city=Milano&interactionDate=2026-12-22': {
      Clima: [0, 0, 0], Moda: [1, 0, 1]
    }
  };

  for (const [query, expected] of Object.entries(cases)) {
    assert.deepEqual(await countsFor(query), expected, `filtro: ${query || 'nessuno'}`);
  }
});

test('i conteggi restano corretti con molti utenti e interazioni', async () => {
  const posts = [];
  for (const title of ['A', 'B']) {
    posts.push(await create('/posts', { ...POST, title }));
  }
  for (let i = 0; i < 10; i += 1) {
    const userId = await create('/users', { ...USER, nickname: `utente${i}` });
    await interact('like', userId, posts[0]);
    await interact('comment', userId, posts[0]);
    await interact('comment', userId, posts[0]);
    await interact('like', userId, posts[1]);
  }

  assert.deepEqual(await countsFor('?city=Roma'), { A: [10, 20, 30], B: [10, 0, 10] });
});

test('interactionDate usa il giorno UTC, inclusi i suoi estremi', async () => {
  const userId = await create('/users', USER);
  const postId = await create('/posts', POST);
  await interact('like', userId, postId, '2026-12-20T23:59:59.999Z');
  await interact('like', userId, postId, '2026-12-21T00:00:00Z');
  await interact('like', userId, postId, '2026-12-21T23:59:59.999Z');
  await interact('like', userId, postId, '2026-12-22T00:30:00+01:00');
  await interact('like', userId, postId, '2026-12-22T00:00:00Z');

  assert.deepEqual(await countsFor('?interactionDate=2026-12-20'), { 'Primo post': [1, 0, 1] });
  assert.deepEqual(await countsFor('?interactionDate=2026-12-21'), { 'Primo post': [3, 0, 3] });
  assert.deepEqual(await countsFor('?interactionDate=2026-12-22'), { 'Primo post': [1, 0, 1] });
});

// --- Input non validi e sicurezza ---

test('input non validi rispondono 400 senza modificare i dati', async () => {
  const userId = await create('/users', USER);
  const postId = await create('/posts', POST);
  const occurredAt = '2026-12-21T10:00:00Z';

  for (const [method, path, body] of [
    ['POST', '/posts', undefined],
    ['POST', '/posts', { title: '', insertionDate: '2026-12-20' }],
    ['POST', '/posts', { title: 'x', insertionDate: '2026-02-30' }],
    ['POST', '/users', []],
    ['POST', '/users', { ...USER, age: '30' }],
    ['POST', '/interactions', { type: 'share', occurredAt, userId, postId }],
    ['POST', '/interactions', { type: 'like', occurredAt: '2026-12-21', userId, postId }],
    ['PUT', `/posts/${postId}`, { title: 'Solo titolo' }],
    ['PUT', '/posts/abc', POST],
    ['DELETE', '/users/0'],
    ['DELETE', '/interactions/1.5'],
    ['GET', '/posts?date=domani'],
    ['GET', '/posts?interactionDate=2026-13-01'],
    ['GET', '/posts?city='],
    ['GET', '/posts?city=Roma&city=Milano'],
    ['GET', '/posts?city[a]=Roma&city[b]=Milano&date[]=x&date=2026-1-1']
  ]) {
    assertError(await request(method, path, body), 400);
  }

  assert.deepEqual(await countsFor(), { 'Primo post': [0, 0, 0] });
  assert.equal((await rowsOf('users')).length, 1);
});

test('i tentativi di SQL injection sono trattati come semplice testo', async () => {
  await createScenario();
  const attacks = ["' OR '1'='1", "Roma' -- ", "'; DROP TABLE interactions; -- ", "\\' OR 1=1 #"];

  for (const attack of attacks) {
    assert.deepEqual(await countsFor(`?city=${encodeURIComponent(attack)}`), {
      Clima: [0, 0, 0], Moda: [0, 0, 0], Eventi: [0, 0, 0]
    });
    assertError(await request('GET', `/posts?date=${encodeURIComponent(attack)}`), 400);
    assertError(await request('DELETE', `/posts/${encodeURIComponent(`1${attack}`)}`), 400);

    const user = { nickname: attack, age: 20, city: attack };
    const id = await create('/users', user);
    const saved = (await rowsOf('users')).find((row) => row.id === id);
    assert.equal(saved.nickname, attack.trim());
    assert.equal(saved.city, attack.trim());
  }

  assert.deepEqual(await countsFor(), {
    Clima: [3, 2, 5], Moda: [1, 0, 1], Eventi: [0, 0, 0]
  });
});
