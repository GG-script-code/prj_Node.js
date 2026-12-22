const { test, afterEach, after } = require('node:test');
const assert = require('node:assert/strict');
const sinon = require('sinon');
const pool = require('../../src/db');
const postController = require('../../src/controllers/postController');
const userController = require('../../src/controllers/userController');
const interactionController = require('../../src/controllers/interactionController');
const postModel = require('../../src/models/postModel');
const userModel = require('../../src/models/userModel');
const interactionModel = require('../../src/models/interactionModel');

const resources = [
  {
    name: 'post',
    model: postModel,
    create: postController.createPost,
    update: postController.updatePost,
    remove: postController.deletePost,
    body: { title: 'Primo post', insertionDate: '2026-12-20' }
  },
  {
    name: 'utente',
    model: userModel,
    create: userController.createUser,
    update: userController.updateUser,
    remove: userController.deleteUser,
    body: { nickname: 'anna', age: 30, city: 'Roma' }
  },
  {
    name: 'interazione',
    model: interactionModel,
    create: interactionController.createInteraction,
    update: interactionController.updateInteraction,
    remove: interactionController.deleteInteraction,
    body: { type: 'like', occurredAt: '2026-12-21T10:00:00Z', userId: 1, postId: 2 },
    expected: { occurredAt: new Date('2026-12-21T10:00:00Z') }
  }
];

function fakeResponse() {
  return {
    status: sinon.stub().returnsThis(),
    json: sinon.stub().returnsThis(),
    end: sinon.stub().returnsThis()
  };
}

afterEach(() => {
  sinon.restore();
});

after(() => pool.end());

for (const { name, model, create, update, remove, body, expected } of resources) {
  const data = { ...body, ...expected };

  test(`${name}: la creazione risponde 201 con il nuovo id`, async () => {
    const res = fakeResponse();
    const stub = sinon.stub(model, 'create').resolves(7);

    await create({ body }, res);

    sinon.assert.calledOnceWithExactly(stub, data);
    sinon.assert.calledOnceWithExactly(res.status, 201);
    sinon.assert.calledOnceWithExactly(res.json, { id: 7, ...data });
  });

  test(`${name}: un body non valido non raggiunge il database`, async () => {
    const createStub = sinon.stub(model, 'create');
    const updateStub = sinon.stub(model, 'update');

    await assert.rejects(create({ body: {} }, fakeResponse()), { status: 400 });
    await assert.rejects(update({ params: { id: '7' }, body: {} }, fakeResponse()), {
      status: 400
    });
    sinon.assert.notCalled(createStub);
    sinon.assert.notCalled(updateStub);
  });

  test(`${name}: la modifica risponde 200, oppure 404 se non esiste`, async () => {
    const res = fakeResponse();
    const stub = sinon.stub(model, 'update');
    stub.onFirstCall().resolves(true);
    stub.onSecondCall().resolves(false);

    await update({ params: { id: '7' }, body }, res);

    sinon.assert.calledWithExactly(stub, 7, data);
    sinon.assert.calledOnceWithExactly(res.status, 200);
    sinon.assert.calledOnceWithExactly(res.json, { id: 7, ...data });
    await assert.rejects(update({ params: { id: '8' }, body }, fakeResponse()), {
      status: 404
    });
  });

  test(`${name}: la cancellazione risponde 204, oppure 404 se non esiste`, async () => {
    const res = fakeResponse();
    const stub = sinon.stub(model, 'remove');
    stub.onFirstCall().resolves(true);
    stub.onSecondCall().resolves(false);

    await remove({ params: { id: '7' } }, res);

    sinon.assert.calledWithExactly(stub, 7);
    sinon.assert.calledOnceWithExactly(res.status, 204);
    sinon.assert.notCalled(res.json);
    await assert.rejects(remove({ params: { id: '8' } }, fakeResponse()), {
      status: 404
    });
  });
}

test('la lista dei post passa al model solo i filtri validati', async () => {
  const res = fakeResponse();
  const stub = sinon.stub(postModel, 'findAllWithInteractions').resolves([]);

  await postController.listPosts({ query: { city: ' Roma ', altro: 'x' } }, res);

  sinon.assert.calledOnceWithExactly(stub, { city: 'Roma' });
  sinon.assert.calledOnceWithExactly(res.status, 200);
  sinon.assert.calledOnceWithExactly(res.json, []);
});
