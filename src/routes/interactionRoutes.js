const express = require('express');
const interactionController = require('../controllers/interactionController');

const router = express.Router();

router.post('/', interactionController.createInteraction);
router.put('/:id', interactionController.updateInteraction);
router.delete('/:id', interactionController.deleteInteraction);

module.exports = router;
