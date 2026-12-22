const userModel = require('../models/userModel');
const { validateId, validateUser } = require('../validators');
const HttpError = require('../httpError');

async function createUser(req, res) {
  const user = validateUser(req.body);
  const id = await userModel.create(user);

  res.status(201).json({ id, ...user });
}

async function updateUser(req, res) {
  const id = validateId(req.params.id);
  const user = validateUser(req.body);

  if (!(await userModel.update(id, user))) {
    throw new HttpError(404, 'Utente non trovato');
  }

  res.status(200).json({ id, ...user });
}

async function deleteUser(req, res) {
  const id = validateId(req.params.id);

  if (!(await userModel.remove(id))) {
    throw new HttpError(404, 'Utente non trovato');
  }

  res.status(204).end();
}

module.exports = { createUser, updateUser, deleteUser };
