const interactionModel = require('../models/interactionModel');
const { validateId, validateInteraction } = require('../validators');
const HttpError = require('../httpError');

async function createInteraction(req, res) {
  const interaction = validateInteraction(req.body);
  const id = await interactionModel.create(interaction);

  res.status(201).json({ id, ...interaction });
}

async function updateInteraction(req, res) {
  const id = validateId(req.params.id);
  const interaction = validateInteraction(req.body);

  if (!(await interactionModel.update(id, interaction))) {
    throw new HttpError(404, 'Interazione non trovata');
  }

  res.status(200).json({ id, ...interaction });
}

async function deleteInteraction(req, res) {
  const id = validateId(req.params.id);

  if (!(await interactionModel.remove(id))) {
    throw new HttpError(404, 'Interazione non trovata');
  }

  res.status(204).end();
}

module.exports = { createInteraction, updateInteraction, deleteInteraction };
