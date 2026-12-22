const express = require('express');
const healthRoutes = require('./routes/healthRoutes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.disable('x-powered-by');
app.use(express.json());

app.use('/health', healthRoutes);

// Devono restare dopo tutte le rotte.
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
