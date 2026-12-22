const HttpError = require('./httpError');

const MAX_ID = 4294967295; // massimo di INT UNSIGNED in MySQL
const MAX_AGE = 120;
const INTERACTION_TYPES = ['like', 'comment'];
const DATE_FORMAT = /^\d{4}-\d{2}-\d{2}$/;
const TIMESTAMP_FORMAT =
  /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d{1,3})?)?(Z|[+-]([01]\d|2[0-3]):[0-5]\d)$/;

function badRequest(message) {
  return new HttpError(400, message);
}

function readText(value, name, maxLength) {
  const text = typeof value === 'string' ? value.trim() : '';

  // Array.from conta i caratteri come MySQL, anche con le emoji.
  if (text === '' || Array.from(text).length > maxLength) {
    throw badRequest(`${name} deve essere un testo tra 1 e ${maxLength} caratteri`);
  }

  return text;
}

function isRealDate(value) {
  if (!DATE_FORMAT.test(value) || value < '1000-01-01') {
    return false;
  }

  // Una data inesistente, come il 30 febbraio, diventa invalida o cambia giorno.
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function readDate(value, name) {
  if (typeof value !== 'string' || !isRealDate(value)) {
    throw badRequest(`${name} deve essere una data valida nel formato YYYY-MM-DD`);
  }

  return value;
}

// Accetta un orario con fuso e lo restituisce come Date, quindi in UTC.
function readTimestamp(value, name) {
  const match = typeof value === 'string' ? value.match(TIMESTAMP_FORMAT) : null;

  if (match && isRealDate(match[1])) {
    const date = new Date(value);
    date.setUTCMilliseconds(0); // evita che MySQL arrotondi al secondo successivo

    // Il fuso può spostare la data oltre i limiti accettati da MySQL.
    if (isRealDate(date.toISOString().split('T')[0])) {
      return date;
    }
  }

  throw badRequest(
    `${name} deve essere un orario ISO 8601 con fuso, per esempio 2026-12-21T10:30:00Z`
  );
}

function readReference(value, name) {
  if (!Number.isInteger(value) || value < 1 || value > MAX_ID) {
    throw badRequest(`${name} deve essere un numero intero positivo`);
  }

  return value;
}

function requireBody(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw badRequest('Il corpo della richiesta deve essere un oggetto JSON');
  }
}

function validateId(value) {
  if (!/^[1-9]\d{0,9}$/.test(value) || Number(value) > MAX_ID) {
    throw badRequest('id deve essere un numero intero positivo');
  }

  return Number(value);
}

function validatePost(body) {
  requireBody(body);

  return {
    title: readText(body.title, 'title', 255),
    insertionDate: readDate(body.insertionDate, 'insertionDate')
  };
}

function validateUser(body) {
  requireBody(body);

  if (!Number.isInteger(body.age) || body.age < 0 || body.age > MAX_AGE) {
    throw badRequest(`age deve essere un numero intero tra 0 e ${MAX_AGE}`);
  }

  return {
    nickname: readText(body.nickname, 'nickname', 50),
    age: body.age,
    city: readText(body.city, 'city', 100)
  };
}

function validateInteraction(body) {
  requireBody(body);

  if (!INTERACTION_TYPES.includes(body.type)) {
    throw badRequest(`type deve essere uno tra: ${INTERACTION_TYPES.join(', ')}`);
  }

  return {
    type: body.type,
    occurredAt: readTimestamp(body.occurredAt, 'occurredAt'),
    userId: readReference(body.userId, 'userId'),
    postId: readReference(body.postId, 'postId')
  };
}

// I filtri sono facoltativi: si validano solo quelli presenti.
function validateFilters(query) {
  const filters = {};

  if (query.date !== undefined) {
    filters.date = readDate(query.date, 'date');
  }
  if (query.city !== undefined) {
    filters.city = readText(query.city, 'city', 100);
  }
  if (query.interactionDate !== undefined) {
    filters.interactionDate = readDate(query.interactionDate, 'interactionDate');
  }

  return filters;
}

module.exports = {
  validateId,
  validatePost,
  validateUser,
  validateInteraction,
  validateFilters
};
