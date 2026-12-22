const HttpError = require('../httpError');

const DATABASE_UNAVAILABLE_CODES = [
  'ECONNREFUSED',
  'ECONNRESET',
  'ENOTFOUND',
  'ETIMEDOUT',
  'PROTOCOL_CONNECTION_LOST',
  'ER_ACCESS_DENIED_ERROR',
  'ER_DBACCESS_DENIED_ERROR',
  'ER_BAD_DB_ERROR',
  'ER_CON_COUNT_ERROR',
  'PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED'
];

function sendError(res, status, message) {
  res.status(status).json({ error: { message } });
}

function notFoundHandler(req, res) {
  sendError(res, 404, 'Risorsa non trovata');
}

// Express riconosce un gestore di errori dai suoi quattro parametri.
function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof HttpError) {
    return sendError(res, err.status, err.message);
  }

  if (err.type === 'entity.parse.failed') {
    return sendError(res, 400, 'Il corpo della richiesta non è un JSON valido');
  }

  // Altri errori causati dal client, per esempio un body troppo grande.
  if (err.status >= 400 && err.status < 500) {
    return sendError(res, err.status, 'Richiesta non valida');
  }

  // Le chiavi esterne segnalano un userId o un postId che non esiste.
  if (err.code === 'ER_NO_REFERENCED_ROW_2') {
    return sendError(res, 400, 'userId o postId non corrisponde a un elemento esistente');
  }

  // I dettagli restano nei log e non vengono inviati al client.
  console.error(err);

  if (DATABASE_UNAVAILABLE_CODES.includes(err.code)) {
    return sendError(res, 503, 'Database non disponibile');
  }

  return sendError(res, 500, 'Errore interno del server');
}

module.exports = { notFoundHandler, errorHandler };
