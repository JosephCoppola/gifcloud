import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { configureSockets } from './socket.js';
import apiRouter from './api.js';
import path from 'path';
import { createLogger } from './logger.js';

const log = createLogger('server');

const app = express();
const httpServer = createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: 'http://localhost:5173',
  },
});

app.use(apiRouter);

if (process.env.NODE_ENV === 'production') {
  log.info('Serving static files from dist/');
  app.use(express.static(path.resolve('dist')));
  app.get('*', (_req, res) => {
    res.sendFile(path.resolve('dist/index.html'));
  });
}

configureSockets(io);

const PORT = process.env.PORT || 3000;
httpServer.listen(PORT, () => log.info('Starting server on port %d', PORT));
