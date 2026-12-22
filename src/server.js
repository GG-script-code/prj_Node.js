const { loadConfig } = require('./config');
const app = require('./app');

const { port } = loadConfig(process.env);

app.listen(port, (err) => {
  if (err) {
    console.error(`Avvio non riuscito: ${err.message}`);
    process.exit(1);
  }

  console.log(`Server in ascolto su http://localhost:${port}`);
});
