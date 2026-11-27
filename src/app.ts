import path from 'node:path';
import express, { type ErrorRequestHandler } from 'express';
import swagger from 'swagger-ui-express';
import { ApiError } from './errors/ApiError.js';
import { openapi } from './config/openapi.js';
import orderRoutes from './routes/orderRoutes.js';

import { preview } from './repositories/records.js';
import clientRoutes from './routes/clientRoutes.js';
import vehicleRoutes from './routes/vehicleRoutes.js';

export { preview };
export const app = express();

app.use(express.json());
app.use('/api/clients', clientRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/service-orders', orderRoutes);
app.get('/openapi.json', (_req, res) => res.json(openapi));
app.use('/api-docs', swagger.serve, swagger.setup(openapi));

const publicPath = path.resolve(process.cwd(), 'public');
app.use(express.static(publicPath));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'AutoService API' });
});

app.get('/', (_req, res) => {
  res.sendFile(path.join(publicPath, 'index.html'));
});

app.use((_req, res) => {
  res.status(404).json({ message: 'Rota não encontrada.' });
});

const handleError: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof ApiError) {
    res.status(error.status).json({ message: error.message });
  } else if (error?.type === 'entity.parse.failed') {
    res.status(400).json({ message: 'JSON inválido.' });
  } else {
    console.error(error);
    res.status(500).json({ message: 'Não foi possível concluir a operação.' });
  }
};

app.use(handleError);
export default app;
