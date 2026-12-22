const { test, before, after, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const sinon = require('sinon');
const pool = require('../../src/db');
const app = require('../../src/app');
const { startServer } = require('../helpers');

let server;
let baseUrl;

before(async () => {
  ({ server, baseUrl } = await startServer(app));
});

after(async () => {
  server.close();
  await pool.end();
});

beforeEach(() => {
  sinon.stub(console, 'error');
});

afterEach(() => {
  sinon.restore();
});

test('GET /health risponde 200 se il database risponde', async () => {
  const execute = sinon.stub(pool, 'execute').resolves([[{ 1: 1 }]]);

  const response = await fetch(`${baseUrl}/health`);

  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /application\/json/);
  assert.deepEqual(await response.json(), { status: 'ok', database: 'connected' });
  sinon.assert.calledOnce(execute);
});

test('GET /health risponde 503 se il database non è raggiungibile', async () => {
  const error = Object.assign(new Error('connect 10.0.0.1'), { code: 'ECONNREFUSED' });
  sinon.stub(pool, 'execute').rejects(error);

  const response = await fetch(`${baseUrl}/health`);

  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), {
    error: { message: 'Database non disponibile' }
  });
});

test('un errore imprevisto risponde 500 senza rivelare i dettagli', async () => {
  sinon.stub(pool, 'execute').rejects(new Error('dettaglio riservato'));

  const response = await fetch(`${baseUrl}/health`);

  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), {
    error: { message: 'Errore interno del server' }
  });
  sinon.assert.calledOnce(console.error);
});

test('una rotta sconosciuta risponde 404 in JSON', async () => {
  const response = await fetch(`${baseUrl}/sconosciuta`);

  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), {
    error: { message: 'Risorsa non trovata' }
  });
});

test('un JSON malformato risponde 400', async () => {
  const response = await fetch(`${baseUrl}/health`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"title":'
  });

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    error: { message: 'Il corpo della richiesta non è un JSON valido' }
  });
});

test('un body troppo grande risponde 413', async () => {
  const response = await fetch(`${baseUrl}/health`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'a'.repeat(200 * 1024) })
  });

  assert.equal(response.status, 413);
});
