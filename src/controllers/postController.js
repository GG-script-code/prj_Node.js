const postModel = require('../models/postModel');
const { validateId, validatePost, validateFilters } = require('../validators');
const HttpError = require('../httpError');

async function listPosts(req, res) {
  const filters = validateFilters(req.query);
  const posts = await postModel.findAllWithInteractions(filters);

  res.status(200).json(posts);
}

async function createPost(req, res) {
  const post = validatePost(req.body);
  const id = await postModel.create(post);

  res.status(201).json({ id, ...post });
}

async function updatePost(req, res) {
  const id = validateId(req.params.id);
  const post = validatePost(req.body);

  if (!(await postModel.update(id, post))) {
    throw new HttpError(404, 'Post non trovato');
  }

  res.status(200).json({ id, ...post });
}

async function deletePost(req, res) {
  const id = validateId(req.params.id);

  if (!(await postModel.remove(id))) {
    throw new HttpError(404, 'Post non trovato');
  }

  res.status(204).end();
}

module.exports = { listPosts, createPost, updatePost, deletePost };
