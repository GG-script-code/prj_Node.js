const pool = require('../db');

// Express 5 inoltra automaticamente gli errori async a errorHandler.
async function getHealth(req, res) {
  await pool.execute('SELECT 1');
  res.status(200).json({ status: 'ok', database: 'connected' });
}

module.exports = { getHealth };
