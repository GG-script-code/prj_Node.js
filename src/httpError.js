// Errore previsto: stato e messaggio possono essere mostrati al client.
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

module.exports = HttpError;
