import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import pino from 'pino';
import pinoHttp from 'pino-http';

import { router as authRouter } from './routes/auth';
import { router as meterRouter } from './routes/meters';
import { router as ordersRouter } from './routes/orders';
import { router as vendingRouter } from './routes/vending';
import { router as healthRouter } from './routes/health';
import { errorHandler } from './middleware/error';
import { router as meters } from './routes/meters';
import { router as vending } from './routes/vending';



const app = express();
const logger = pino({ level: process.env.LOG_LEVEL || 'info' });

const allowed = (process.env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);

app.use(helmet());
app.use(express.json());
app.use(pinoHttp({ logger }));
app.use(cors({ origin: (origin, cb) => {
  if (!origin || allowed.includes(origin)) return cb(null, true);
  return cb(new Error('Not allowed by CORS'));
}, credentials: true }));
app.use(rateLimit({ windowMs: 60_000, max: 120 }));

app.use('/auth', authRouter);
app.use('/meters', meterRouter);
app.use('/meters', meters);
app.use('/orders', ordersRouter);
app.use('/vending', vendingRouter);
app.use('/vending', vending);
app.use('/', healthRouter);

app.use(errorHandler);

const PORT = parseInt(process.env.PORT || '4000', 10);
app.listen(PORT, () => {
  logger.info({ port: PORT }, 'Backend running');
});
