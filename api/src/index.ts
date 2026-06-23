import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { customersRouter } from './routes/customers.js';
import { ordersRouter } from './routes/orders.js';
import { segmentsRouter } from './routes/segments.js';
import { campaignsRouter } from './routes/campaigns.js';
import { receiptsRouter } from './routes/receipts.js';
import { dropsRouter } from './routes/drops.js';
import { astrologyRouter } from './routes/astrology.js';
import { silenceRouter } from './routes/silence.js';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

app.get('/health', (_req, res) => res.json({ ok: true }));

app.use('/api/customers', customersRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/segments', segmentsRouter);
app.use('/api/campaigns', campaignsRouter);
app.use('/api/receipts', receiptsRouter);
app.use('/api/drops', dropsRouter);
app.use('/api/astrology', astrologyRouter);
app.use('/api/silence', silenceRouter);

const port = process.env.PORT ?? 4000;
app.listen(port, () => console.log(`CRM API listening on :${port}`));
