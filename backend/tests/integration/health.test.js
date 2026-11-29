import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { connectMongo, disconnectMongo } from '../../src/db/mongo.js';
import { disconnectRedis } from '../../src/db/redis.js';

const app = createApp();

describe('Health Endpoints', () => {
  beforeAll(async () => {
    await connectMongo();
  });

  afterAll(async () => {
    await disconnectMongo();
    await disconnectRedis();
  });

  it('GET /health/live returns 200', async () => {
    const res = await request(app).get('/health/live');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('alive');
  });

  it('GET /health/ready returns 200 when Mongo and Redis are up', async () => {
    const res = await request(app).get('/health/ready');
    expect(res.status).toBe(200);
    expect(res.body.checks).toEqual({ mongodb: 'up', redis: 'up' });
  });
});
