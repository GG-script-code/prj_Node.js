const { test } = require('node:test');
const assert = require('node:assert/strict');
const validators = require('../../src/validators');

const post = { title: 'Primo post', insertionDate: '2026-12-20' };
const user = { nickname: 'anna', age: 30, city: 'Roma' };
const interaction = {
  type: 'like',
  occurredAt: '2026-12-21T00:30:00+01:00',
  userId: 1,
  postId: 2
};

function assertRejected(validate, values) {
  for (const value of values) {
    assert.throws(() => validate(value), { status: 400 }, JSON.stringify(value));
  }
}

test('validateId accetta solo interi positivi', () => {
  assert.equal(validators.validateId('42'), 42);
  assert.equal(validators.validateId('4294967295'), 4294967295);
  assertRejected(validators.validateId, [
    '0', '-1', '1.5', 'abc', '1abc', '01', ' 1', '1e3', '4294967296', '1 OR 1=1'
  ]);
});

test('il body deve essere un oggetto JSON', () => {
  for (const validate of [
    validators.validatePost,
    validators.validateUser,
    validators.validateInteraction
  ]) {
    assertRejected(validate, [undefined, null, [], 'testo', 5, {}]);
  }
});

test('validatePost elimina gli spazi esterni e ignora i campi non previsti', () => {
  assert.deepEqual(
    validators.validatePost({ ...post, title: '  Primo post ', id: 99 }),
    post
  );
});

test('validatePost controlla la lunghezza del titolo', () => {
  const withTitle = (title) => validators.validatePost({ ...post, title });

  assert.equal(withTitle('a'.repeat(255)).title.length, 255);
  assert.doesNotThrow(() => withTitle('🌍'.repeat(255)));
  assertRejected(withTitle, ['', '   ', 'a'.repeat(256), 5, null, ['a'], { a: 1 }]);
});

test('validatePost accetta solo date reali', () => {
  const withDate = (insertionDate) => validators.validatePost({ ...post, insertionDate });

  assert.equal(withDate('2028-02-29').insertionDate, '2028-02-29');
  assertRejected(withDate, [
    '2026-02-29', '2026-02-30', '2026-13-01', '2026-00-10', '0000-01-01',
    '20-12-2026', '2026-12-20T10:00:00Z', '', null, 20261220
  ]);
});

test('validateUser controlla nickname, età e città', () => {
  assert.deepEqual(validators.validateUser(user), user);
  assert.doesNotThrow(() => validators.validateUser({ ...user, age: 0 }));
  assert.doesNotThrow(() => validators.validateUser({ ...user, age: 120 }));
  assertRejected(
    (age) => validators.validateUser({ ...user, age }),
    [-1, 121, 30.5, '30', null, undefined, true]
  );
  assertRejected(
    (nickname) => validators.validateUser({ ...user, nickname }),
    ['', 'a'.repeat(51), null]
  );
  assertRejected(
    (city) => validators.validateUser({ ...user, city }),
    ['', 'a'.repeat(101), null]
  );
});

test("validateInteraction converte l'orario in UTC", () => {
  const result = validators.validateInteraction(interaction);

  assert.equal(result.occurredAt.toISOString(), '2026-12-20T23:30:00.000Z');
});

test('validateInteraction elimina i millisecondi senza arrotondare', () => {
  const result = validators.validateInteraction({
    ...interaction,
    occurredAt: '2026-12-21T23:59:59.999Z'
  });

  assert.equal(result.occurredAt.toISOString(), '2026-12-21T23:59:59.000Z');
});

test('validateInteraction rifiuta orari senza fuso o inesistenti', () => {
  assertRejected(
    (occurredAt) => validators.validateInteraction({ ...interaction, occurredAt }),
    [
      '2026-12-21T10:00:00', '2026-12-21', '2026-02-30T10:00:00Z',
      '2026-12-21T24:00:00Z', '2026-12-21T10:60:00Z', '9999-12-31T23:00:00-05:00',
      '1000-01-01T00:00:00+01:00', '', null, 1766300000
    ]
  );
});

test('validateInteraction controlla tipo e riferimenti', () => {
  assertRejected(
    (type) => validators.validateInteraction({ ...interaction, type }),
    ['share', 'LIKE', '', null, ['like']]
  );
  for (const field of ['userId', 'postId']) {
    assertRejected(
      (value) => validators.validateInteraction({ ...interaction, [field]: value }),
      [0, -1, 1.5, '1', null, undefined, 4294967296]
    );
  }
});

test('validateFilters accetta filtri assenti, singoli e combinati', () => {
  const all = { date: '2026-12-20', city: 'Roma', interactionDate: '2026-12-21' };

  assert.deepEqual(validators.validateFilters({}), {});
  assert.deepEqual(validators.validateFilters({ city: ' Roma ' }), { city: 'Roma' });
  assert.deepEqual(validators.validateFilters(all), all);
});

test('validateFilters rifiuta valori vuoti, ripetuti o non validi', () => {
  assertRejected(validators.validateFilters, [
    { date: '' }, { date: '2026-02-30' }, { date: ['2026-12-20', '2026-12-21'] },
    { city: '' }, { city: ['Roma', 'Milano'] }, { interactionDate: 'ieri' }
  ]);
});
