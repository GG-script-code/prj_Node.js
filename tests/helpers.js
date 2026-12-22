// Avvia l'app su una porta libera scelta dal sistema operativo.
function startServer(app) {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, '127.0.0.1', (err) => {
      if (err) {
        return reject(err);
      }

      resolve({ server, baseUrl: `http://127.0.0.1:${server.address().port}` });
    });
  });
}

module.exports = { startServer };
