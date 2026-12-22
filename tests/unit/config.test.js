const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadConfig } = require('../../src/config');

const validEnv = {
  DB_HOST: '127.0.0.1',
  DB_NAME: 'tongue',
  DB_USER: 'app',
  DB_PASSWORD: 'secret'
};

test('usa le porte predefinite se non sono indicate', () => {
  const config = loadConfig(validEnv);

  assert.equal(config.port, 3000);
  assert.equal(config.db.port, 3306);
});

test('converte in numero le porte indicate', () => {
  const config = loadConfig({ ...validEnv, PORT: '8080', DB_PORT: '3307' });

  assert.equal(config.port, 8080);
  assert.equal(config.db.port, 3307);
});

test('elenca le variabili mancanti', () => {
  assert.throws(
    () => loadConfig({ DB_HOST: '127.0.0.1', DB_NAME: 'tongue' }),
    /DB_USER, DB_PASSWORD/
  );
});

test('accetta la chiave pubblica di MySQL solo da un database locale', () => {
  const remoteEnv = { ...validEnv, DB_HOST: 'db.example.com' };

  assert.equal(loadConfig(validEnv).db.allowPublicKeyRetrieval, true);
  assert.equal(loadConfig(remoteEnv).db.allowPublicKeyRetrieval, false);
});

test('rifiuta le porte non valide', () => {
  for (const PORT of ['abc', '0', '65536', '-1', '30.5', '1e3']) {
    assert.throws(() => loadConfig({ ...validEnv, PORT }), /PORT/);
  }
});
