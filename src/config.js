const REQUIRED_VARIABLES = ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];
const LOCAL_HOSTS = ['127.0.0.1', 'localhost', '::1'];

function readPort(env, name, defaultPort) {
  const value = env[name] || String(defaultPort);
  const port = Number(value);

  if (!/^\d+$/.test(value) || port < 1 || port > 65535) {
    throw new Error(`${name} deve essere una porta valida (1-65535)`);
  }

  return port;
}

// Legge la configurazione e si ferma subito se manca qualcosa.
function loadConfig(env) {
  const missing = REQUIRED_VARIABLES.filter((name) => !env[name]);

  if (missing.length > 0) {
    throw new Error(`Variabili d'ambiente mancanti: ${missing.join(', ')}`);
  }

  return {
    port: readPort(env, 'PORT', 3000),
    db: {
      host: env.DB_HOST,
      port: readPort(env, 'DB_PORT', 3306),
      database: env.DB_NAME,
      user: env.DB_USER,
      password: env.DB_PASSWORD,
      // MySQL 8 invia una chiave pubblica per cifrare la password al primo login.
      // Senza TLS è sicuro accettarla solo se il database è su questo computer.
      allowPublicKeyRetrieval: LOCAL_HOSTS.includes(env.DB_HOST)
    }
  };
}

module.exports = { loadConfig };
