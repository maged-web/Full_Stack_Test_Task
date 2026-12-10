import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp } from './helpers.js';

const body = { email: 'alice@example.com', name: 'Alice', password: 'Passw0rd!' };
const cookiesOf = (res: request.Response): string[] => [res.headers['set-cookie'] ?? []].flat();

describe('auth (e2e)', () => {
  let app: INestApplication;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    ({ app } = await createApp({ disableThrottle: true }));
  });
  afterAll(() => app.close());

  describe('signup', () => {
    it('creates a user and sets an httpOnly cookie, without the password', async () => {
      const res = await http().post('/api/auth/signup').send(body).expect(201);
      expect(res.body.user).toEqual({
        id: expect.any(String),
        email: body.email,
        name: body.name,
        createdAt: expect.any(String),
      });
      expect(JSON.stringify(res.body)).not.toContain('password');
      const cookie = cookiesOf(res).join(';');
      expect(cookie).toContain('access_token=');
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('SameSite=Lax');
    });

    it('returns 409 for a duplicate email in a different case', async () => {
      await http()
        .post('/api/auth/signup')
        .send({ ...body, email: 'ALICE@Example.com' })
        .expect(409);
    });

    it('returns 400 with a message array for an invalid body', async () => {
      const res = await http().post('/api/auth/signup').send({ email: 'nope', name: 'a', password: 'short' }).expect(400);
      expect(res.body).toEqual({
        statusCode: 400,
        message: expect.arrayContaining([expect.any(String)]),
        error: 'Bad Request',
      });
      expect(Array.isArray(res.body.message)).toBe(true);
    });

    it('returns 400 for an unknown field', async () => {
      await http()
        .post('/api/auth/signup')
        .send({ ...body, email: 'bob@example.com', role: 'admin' })
        .expect(400);
    });
  });

  describe('signin', () => {
    it('returns 200 with a cookie', async () => {
      const res = await http().post('/api/auth/signin').send({ email: body.email, password: body.password }).expect(200);
      expect(res.body.user.email).toBe(body.email);
      expect(cookiesOf(res).join(';')).toContain('access_token=');
    });

    it('returns identical 401 bodies for wrong password and unknown email', async () => {
      const wrong = await http().post('/api/auth/signin').send({ email: body.email, password: 'Wrong0ne!' }).expect(401);
      const unknown = await http().post('/api/auth/signin').send({ email: 'ghost@example.com', password: 'Wrong0ne!' }).expect(401);
      expect(wrong.body).toEqual(unknown.body);
      expect(wrong.body).toEqual({ statusCode: 401, message: 'Invalid email or password', error: 'Unauthorized' });
    });
  });

  describe('me', () => {
    it('returns the user with a valid cookie', async () => {
      const agent = request.agent(app.getHttpServer());
      await agent.post('/api/auth/signin').send({ email: body.email, password: body.password }).expect(200);
      const res = await agent.get('/api/users/me').expect(200);
      expect(res.body.user.email).toBe(body.email);
    });

    it('returns 401 without a cookie', async () => {
      await http().get('/api/users/me').expect(401);
    });

    it('returns 401 with a tampered token', async () => {
      const signin = await http().post('/api/auth/signin').send({ email: body.email, password: body.password });
      const token = /access_token=([^;]+)/.exec(cookiesOf(signin).join(';'))![1];
      const tampered = `${token.slice(0, -3)}${token.endsWith('aaa') ? 'bbb' : 'aaa'}`;
      await http().get('/api/users/me').set('Cookie', `access_token=${tampered}`).expect(401);
    });

    it('returns 401 with an alg:none token', async () => {
      const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
      const token = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: '6b1ab737395a768e714a6118' })}.`;
      await http().get('/api/users/me').set('Cookie', `access_token=${token}`).expect(401);
    });
  });

  describe('logout', () => {
    it('returns 204 and clears the cookie', async () => {
      const res = await http().post('/api/auth/logout').expect(204);
      const cookie = cookiesOf(res).join(';');
      expect(cookie).toContain('access_token=;');
      expect(cookie).toMatch(/Expires=Thu, 01 Jan 1970/);
    });
  });

  describe('health', () => {
    it('returns ok', async () => {
      const res = await http().get('/api/health').expect(200);
      expect(res.body).toEqual({ status: 'ok', db: 'up' });
    });
  });
});
