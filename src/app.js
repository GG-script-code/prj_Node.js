const express = require('express');
const healthRoutes = require('./routes/healthRoutes');
const postRoutes = require('./routes/postRoutes');
const userRoutes = require('./routes/userRoutes');
const interactionRoutes = require('./routes/interactionRoutes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.disable('x-powered-by');
app.use(express.json());

app.use('/health', healthRoutes);
app.use('/posts', postRoutes);
app.use('/users', userRoutes);
app.use('/interactions', interactionRoutes);

// Devono restare dopo tutte le rotte.
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
