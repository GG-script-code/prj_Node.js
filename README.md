# Tongue API

API JSON RESTful per raccogliere post, utenti e interazioni di Tongue, un media digitale di attualità. I dati arrivano da una piattaforma esterna e servono ad analizzare come il pubblico interagisce con i contenuti.

Progetto realizzato per il corso Node.js di start2impact.

## Stato

È pronta l'infrastruttura: server Express, connessione a MySQL, gestione degli errori, struttura del database e test. Le operazioni su post, utenti e interazioni saranno aggiunte nelle fasi successive.

## Stack

- Node.js ed Express 5
- MySQL 8.4 con il driver `mysql2` e prepared statements
- Test runner di Node.js e Sinon

## Prerequisiti

- Node.js 22 o successivo, con NPM
- Docker Desktop, oppure un server MySQL 8 già disponibile

## Configurazione

1. Installa le dipendenze:

   ```
   npm install
   ```

2. Copia `.env.example` in `.env` e sostituisci le due password:

   ```
   cp .env.example .env
   ```

| Variabile | Uso |
|---|---|
| `PORT` | Porta del server (predefinita: 3000) |
| `DB_HOST`, `DB_PORT` | Indirizzo di MySQL (porta predefinita: 3306) |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Database e credenziali dell'applicazione |
| `DB_ROOT_PASSWORD` | Password di root, usata solo da Docker |
| `DB_TEST_PORT` | Porta del database di prova |

Il file `.env` è escluso da Git.

## Database

La struttura è definita in `migrations.sql`:

```
users 1 ── N interactions N ── 1 posts
```

Eliminando un utente o un post si eliminano anche le sue interazioni.

### Con Docker

```
npm run db:start
```

Al primo avvio Docker crea il database, l'utente dell'applicazione e le tabelle. I dati restano salvati in un volume anche dopo `npm run db:stop`. Se `migrations.sql` o le password cambiano, un volume già esistente non viene aggiornato automaticamente.

### Con un MySQL già installato

Crea il database e un utente che possa usarlo, con i valori indicati in `.env`. Poi, dal client `mysql`:

```sql
CREATE DATABASE tongue;
USE tongue;
SOURCE migrations.sql;
```

Per un MySQL su un altro computer occorre prima configurare TLS in `src/db.js`: senza, l'autenticazione predefinita di MySQL 8 viene rifiutata per proteggere la password.

## Avvio

```
npm start
```

Durante lo sviluppo, `npm run dev` riavvia il server a ogni modifica.

Per controllare applicazione e database:

```
curl http://localhost:3000/health
```

| Risposta | Significato |
|---|---|
| `200` `{"status":"ok","database":"connected"}` | Tutto funziona |
| `503` `{"error":{"message":"Database non disponibile"}}` | Il server è attivo ma MySQL non risponde |

Tutti gli errori usano il formato `{"error":{"message":"..."}}`.

## Test

Gli unit test non richiedono un database:

```
npm test
```

I test di integrazione usano un secondo MySQL, separato da quello di sviluppo, che vive in memoria e parte sempre da zero:

```
npm run db:test:start
npm run test:integration
npm run db:test:stop
```

## Struttura

```
migrations.sql        struttura del database
docker-compose.yml    MySQL di sviluppo e di prova
src/
  server.js           avvio del server
  app.js              configurazione di Express
  config.js           lettura delle variabili d'ambiente
  db.js               connessioni a MySQL
  routes/             associazione tra URL e controller
  controllers/        gestione di richieste e risposte
  middleware/         gestione degli errori
tests/
  unit/               test senza database
  integration/        test con MySQL reale
```
