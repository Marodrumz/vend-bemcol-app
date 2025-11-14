import request from 'supertest';
import express from 'express';
import { router as health } from '../src/routes/health';

const app = express();
app.use('/', health);

describe('healthz', () => {
  it('returns ok', async () => {
    const res = await request(app).get('/healthz');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});
