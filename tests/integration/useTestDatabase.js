// Da caricare prima dell'app: i test cancellano i dati, quindi devono usare
// sempre il database di prova e mai quello di sviluppo.
const testPort = process.env.DB_TEST_PORT || '3307';

if (testPort === (process.env.DB_PORT || '3306')) {
  throw new Error('DB_TEST_PORT deve essere diversa da DB_PORT');
}

process.env.DB_HOST = '127.0.0.1';
process.env.DB_PORT = testPort;
