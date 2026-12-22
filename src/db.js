const mysql = require('mysql2/promise');
const { loadConfig } = require('./config');

// Il pool apre le connessioni solo quando servono e le riutilizza.
const pool = mysql.createPool({
  ...loadConfig(process.env).db,
  connectTimeout: 5000,
  timezone: 'Z', // le date con orario sono lette e scritte in UTC
  dateStrings: ['DATE'] // le date senza orario restano stringhe YYYY-MM-DD
});

module.exports = pool;
