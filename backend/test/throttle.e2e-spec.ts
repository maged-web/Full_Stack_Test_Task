import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp } from './helpers.js';

describe('throttling (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    ({ app } = await createApp({ disableThrottle: false }));
  });
  afterAll(() => app.close());

  it('returns 429 for signin past the limit', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) {
      const res = await request(app.getHttpServer())
        .post('/api/auth/signin')
        .send({ email: 'ghost@example.com', password: 'Wrong0ne!' });
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(statuses.slice(10)).toEqual([429, 429]);
  });
});
