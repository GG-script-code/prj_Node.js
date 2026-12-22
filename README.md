# Tongue API

API JSON RESTful per raccogliere post, utenti e interazioni di Tongue, un media digitale di attualità. I dati arrivano da una piattaforma esterna e servono ad analizzare come il pubblico interagisce con i contenuti.

Progetto realizzato per il corso Node.js di start2impact.

## Funzionalità

- Inserimento, modifica e cancellazione di post, utenti e interazioni
- Elenco di tutti i post con il numero di like, commenti e interazioni totali
- Filtri per data del post, città dell'utente e data dell'interazione

## Stack

- Node.js ed Express 5
- MySQL 8.4 con il driver `mysql2` e prepared statements
- Test runner di Node.js e Sinon

## Avvio rapido

Servono Node.js 22 o successivo e Docker Desktop. In alternativa a Docker puoi usare un [MySQL già installato](#con-un-mysql-già-installato).

```
git clone https://github.com/GG-script-code/prj_Node.js.git
cd prj_Node.js
npm install
cp .env.example .env
```

Apri `.env` e sostituisci le due password. Poi avvia database e applicazione:

```
npm run db:start
npm start
```

Controlla che tutto funzioni aprendo <http://localhost:3000/health>. La risposta attesa è:

```json
{ "status": "ok", "database": "connected" }
```

Durante lo sviluppo, `npm run dev` riavvia il server a ogni modifica.

## Configurazione

| Variabile | Uso |
|---|---|
| `PORT` | Porta del server (predefinita: 3000) |
| `DB_HOST`, `DB_PORT` | Indirizzo di MySQL (porta predefinita: 3306) |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Database e credenziali dell'applicazione |
| `DB_ROOT_PASSWORD` | Password di root, usata solo da Docker |
| `DB_TEST_PORT` | Porta del database di prova |

Il file `.env` è escluso da Git.

## Database e migrazioni

`migrations.sql` crea tabelle, relazioni e indici:

```
users 1 ── N interactions N ── 1 posts
```

Ogni interazione appartiene a un utente e a un post. Eliminando un utente o un post si eliminano anche le sue interazioni.

### Con Docker

Al primo `npm run db:start` Docker crea il database, l'utente dell'applicazione e le tabelle. I dati restano salvati in un volume anche dopo `npm run db:stop`.

Se `migrations.sql` o le password cambiano, un volume già esistente non viene aggiornato. Per ripartire da zero, **cancellando tutti i dati**:

```
docker compose down -v
npm run db:start
```

### Con un MySQL già installato

Crea il database e un utente che possa usarlo, con i valori indicati in `.env`. Poi, dal client `mysql` aperto nella cartella del progetto:

```sql
CREATE DATABASE tongue;
USE tongue;
SOURCE migrations.sql;
```

Per un MySQL su un altro computer occorre prima configurare TLS in `src/db.js`: senza, l'autenticazione predefinita di MySQL 8 viene rifiutata per proteggere la password.

## API

| Metodo | Endpoint | Operazione | Successo |
|---|---|---|---|
| GET | `/posts` | Elenca i post con gli aggregati | 200 |
| POST | `/posts` | Inserisce un post | 201 |
| PUT | `/posts/:id` | Modifica un post | 200 |
| DELETE | `/posts/:id` | Cancella un post | 204 |
| POST | `/users` | Inserisce un utente | 201 |
| PUT | `/users/:id` | Modifica un utente | 200 |
| DELETE | `/users/:id` | Cancella un utente | 204 |
| POST | `/interactions` | Inserisce un'interazione | 201 |
| PUT | `/interactions/:id` | Modifica un'interazione | 200 |
| DELETE | `/interactions/:id` | Cancella un'interazione | 204 |
| GET | `/health` | Controlla applicazione e database | 200 |

Le richieste POST e PUT richiedono l'intestazione `Content-Type: application/json`. PUT sostituisce l'intero elemento, quindi vanno inviati tutti i campi. Le risposte 204 non hanno contenuto.

Puoi provare gli endpoint con Insomnia, Postman o cURL. Esempio con cURL in Git Bash, macOS o Linux:

```bash
curl -X POST http://localhost:3000/posts \
  -H "Content-Type: application/json" \
  -d '{"title":"Swap party a Roma","insertionDate":"2026-12-20"}'
```

### Post

| Campo | Regola |
|---|---|
| `title` | Testo, da 1 a 255 caratteri |
| `insertionDate` | Data reale, `YYYY-MM-DD` |

`POST /posts`

```json
{ "title": "Swap party a Roma", "insertionDate": "2026-12-20" }
```

Risposta `201`:

```json
{ "id": 1, "title": "Swap party a Roma", "insertionDate": "2026-12-20" }
```

`PUT /posts/1` usa lo stesso formato e risponde `200` con il post aggiornato. `DELETE /posts/1` risponde `204`.

### Utenti

| Campo | Regola |
|---|---|
| `nickname` | Testo, da 1 a 50 caratteri. Può ripetersi |
| `age` | Numero intero da 0 a 120 |
| `city` | Testo, da 1 a 100 caratteri |

`POST /users`

```json
{ "nickname": "anna", "age": 30, "city": "Roma" }
```

Risposta `201`:

```json
{ "id": 1, "nickname": "anna", "age": 30, "city": "Roma" }
```

`PUT /users/1` e `DELETE /users/1` funzionano come per i post.

### Interazioni

| Campo | Regola |
|---|---|
| `type` | `like` oppure `comment` |
| `occurredAt` | Orario ISO 8601 con fuso, per esempio `2026-12-21T10:30:00+01:00` |
| `userId` | `id` di un utente esistente |
| `postId` | `id` di un post esistente |

`POST /interactions`

```json
{ "type": "like", "occurredAt": "2026-12-21T10:30:00+01:00", "userId": 1, "postId": 1 }
```

Risposta `201`, con l'orario convertito in UTC e arrotondato per difetto al secondo:

```json
{ "id": 1, "type": "like", "occurredAt": "2026-12-21T09:30:00.000Z", "userId": 1, "postId": 1 }
```

`PUT /interactions/1` e `DELETE /interactions/1` funzionano come per i post.

### Aggregati e filtri

`GET /posts` restituisce tutti i post in ordine di `id`:

```json
[
  {
    "id": 1,
    "title": "Swap party a Roma",
    "insertionDate": "2026-12-20",
    "interactions": { "likes": 1, "comments": 0, "total": 1 }
  }
]
```

I filtri sono facoltativi e si possono combinare:

| Parametro | Effetto |
|---|---|
| `date` | Mostra solo i post inseriti in quel giorno |
| `city` | Conta solo le interazioni degli utenti di quella città |
| `interactionDate` | Conta solo le interazioni di quel giorno, in UTC |

```
GET /posts?date=2026-12-20
GET /posts?city=Roma
GET /posts?interactionDate=2026-12-21
GET /posts?date=2026-12-20&city=Roma&interactionDate=2026-12-21
```

- `city` e `interactionDate` cambiano i conteggi, non l'elenco: un post senza interazioni corrispondenti resta visibile con valori a zero.
- `date` cambia l'elenco: se nessun post corrisponde, la risposta è `[]`.
- Il confronto della città ignora maiuscole e accenti e usa la città attuale dell'utente.
- `interactionDate` usa il giorno UTC. Un'interazione avvenuta in Italia poco dopo mezzanotte può quindi appartenere al giorno precedente.

### Errori

Tutti gli errori hanno lo stesso formato:

```json
{ "error": { "message": "age deve essere un numero intero tra 0 e 120" } }
```

| Status | Quando |
|---|---|
| 400 | Dati, `id` o filtri non validi, JSON malformato, `userId` o `postId` inesistente |
| 404 | Elemento da modificare o cancellare inesistente, oppure rotta sconosciuta |
| 413 | Corpo della richiesta troppo grande |
| 500 | Errore inatteso: i dettagli restano nei log del server |
| 503 | Database non disponibile |

## Sicurezza

- Tutte le query usano prepared statements con `execute()`: i valori ricevuti non entrano mai nel testo SQL.
- Ogni dato viene validato prima di raggiungere il database.
- Le chiavi esterne impediscono interazioni senza utente o post.
- Gli errori non mostrano dettagli interni.
- MySQL in Docker è raggiungibile solo dal computer locale.

L'API non prevede autenticazione, perché la traccia non la richiede. Va aggiunta prima di esporla su Internet.

## Test

Gli unit test non richiedono un database:

```
npm test
```

I test di integrazione inviano richieste HTTP reali all'API. Usano un secondo MySQL, separato da quello di sviluppo, che vive in memoria e parte sempre da zero:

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
  validators.js       controllo dei dati ricevuti
  httpError.js        errori da mostrare al client
  routes/             associazione tra URL e controller
  controllers/        gestione di richieste e risposte
  models/             query SQL
  middleware/         gestione degli errori
tests/
  unit/               test senza database
  integration/        test HTTP con MySQL reale
```
