import test from 'node:test';
import assert from 'node:assert/strict';
import supertest from 'supertest';
import { createApp } from '../../src/app.js';

/**
 * HTTP-level integration tests (no real Couchbase, mocked use-cases).
 * Tests the full Express stack: routing, middleware, controllers, error handler.
 */

function makeTokenService() {
  return {
    sign: async (p) => `mocktoken.${p.sub}`,
    verify: async (token) => {
      if (token === 'valid-token') return { sub: 'uid-1', email: 'u@example.com', nickname: 'User' };
      throw new Error('invalid token');
    },
    getPublicJwks: async () => ({
      keys: [{ kty: 'RSA', kid: 'mucard-2026-03', use: 'sig', alg: 'RS256', n: 'abc', e: 'AQAB' }],
    }),
  };
}

function buildTestApp() {
  const tokenService = makeTokenService();

  const authController = {
    register(req, res, next) {
      if (!req.body.email || !req.body.password || !req.body.nickname) {
        return res.status(400).json({ code: 'BAD_REQUEST', message: 'Missing fields' });
      }
      return res.status(201).json({
        token: 'mocktoken.new-uid',
        user: { userId: 'new-uid', email: req.body.email, nickname: req.body.nickname, emailVerified: false, authMethods: ['local'] },
      });
    },
    login(req, res, next) {
      if (req.body.email === 'wrong@example.com') {
        return next(Object.assign(new Error('Invalid credentials'), { statusCode: 401, code: 'INVALID_CREDENTIALS' }));
      }
      return res.json({
        token: 'mocktoken.uid-1',
        user: { userId: 'uid-1', email: req.body.email, nickname: 'User', emailVerified: true, authMethods: ['local'] },
      });
    },
    google(req, res) {
      return res.json({
        token: 'mocktoken.uid-g',
        user: { userId: 'uid-g', email: 'g@example.com', nickname: 'g', emailVerified: true, authMethods: ['google'] },
        needsPasswordSetup: false,
      });
    },
    setPassword(req, res) {
      return res.json({ user: { userId: 'uid-1', email: 'u@example.com', nickname: 'User', emailVerified: false, authMethods: ['google', 'local'] } });
    },
    recover(req, res) { return res.json({ user: {} }); },
    logout(_req, res) { res.status(200).json({ ok: true }); },
  };

  const userController = {
    getProfile(req, res) {
      return res.json({ userId: req.user.sub, email: 'u@example.com', nickname: 'User', emailVerified: true, authMethods: ['local'] });
    },
    updateNickname(req, res, next) {
      if (!req.body.nickname) {
        return next(Object.assign(new Error('Bad'), { statusCode: 400, code: 'INVALID_NICKNAME' }));
      }
      return res.json({ userId: req.user.sub, email: 'u@example.com', nickname: req.body.nickname, emailVerified: true, authMethods: ['local'] });
    },
  };

  const jwksController = {
    async get(_req, res) { return res.json(await tokenService.getPublicJwks()); },
  };

  const authMiddleware = async (req, res, next) => {
    const header = req.headers.authorization || '';
    const [, token] = header.split(' ');
    if (!token) return res.status(401).json({ error: 'Missing bearer token' });
    try {
      req.user = await tokenService.verify(token);
      next();
    } catch {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }
  };

  return createApp({ authController, userController, jwksController, authMiddleware, database: null });
}

const app = buildTestApp();
const agent = supertest(app);

// --- Infrastructure ---
test('GET /health returns 200', async () => {
  const res = await agent.get('/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'ok');
});

test('GET /ready returns 503 when no DB connected', async () => {
  const res = await agent.get('/ready');
  assert.equal(res.status, 503);
});

test('GET /.well-known/jwks.json returns JWKS with RS256 key', async () => {
  const res = await agent.get('/.well-known/jwks.json');
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.keys));
  assert.equal(res.body.keys[0].alg, 'RS256');
  assert.equal(res.body.keys[0].kid, 'mucard-2026-03');
});

test('GET /metrics returns 200', async () => {
  const res = await agent.get('/metrics');
  assert.equal(res.status, 200);
});

// --- Auth ---
test('POST /auth/register creates user (201)', async () => {
  const res = await agent
    .post('/auth/register')
    .send({ email: 'new@example.com', password: 'pass1234', nickname: 'NewUser' });
  assert.equal(res.status, 201);
  assert.ok(res.body.token);
  assert.equal(res.body.user.email, 'new@example.com');
  assert.ok(!('passwordHash' in res.body.user), 'must not expose passwordHash');
});

test('POST /auth/login returns token (200)', async () => {
  const res = await agent
    .post('/auth/login')
    .send({ email: 'user@example.com', password: 'pass1234' });
  assert.equal(res.status, 200);
  assert.ok(res.body.token);
});

test('POST /auth/login returns 401 for invalid credentials', async () => {
  const res = await agent
    .post('/auth/login')
    .send({ email: 'wrong@example.com', password: 'bad' });
  assert.equal(res.status, 401);
  assert.equal(res.body.code, 'INVALID_CREDENTIALS');
});

test('POST /auth/google returns token (200)', async () => {
  const res = await agent
    .post('/auth/google')
    .send({ idToken: 'google-id-token' });
  assert.equal(res.status, 200);
  assert.ok(res.body.token);
  assert.ok(res.body.user.authMethods.includes('google'));
});

test('POST /auth/logout returns 200 (stateless)', async () => {
  const res = await agent
    .post('/auth/logout')
    .set('Authorization', 'Bearer valid-token');
  assert.equal(res.status, 200);
  assert.equal(res.body.ok, true);
});

test('POST /auth/logout returns 401 without token', async () => {
  const res = await agent.post('/auth/logout');
  assert.equal(res.status, 401);
});

// --- Users ---
test('GET /users/me returns profile (no passwordHash or googleId exposed)', async () => {
  const res = await agent
    .get('/users/me')
    .set('Authorization', 'Bearer valid-token');
  assert.equal(res.status, 200);
  assert.equal(res.body.userId, 'uid-1');
  assert.ok(!('passwordHash' in res.body), 'must not expose passwordHash');
  assert.ok(!('googleId' in res.body), 'must not expose googleId');
});

test('GET /users/me returns 401 without token', async () => {
  const res = await agent.get('/users/me');
  assert.equal(res.status, 401);
});

test('GET /users/me returns 401 with invalid token', async () => {
  const res = await agent
    .get('/users/me')
    .set('Authorization', 'Bearer bad-token-xyz');
  assert.equal(res.status, 401);
});

test('PATCH /users/me updates nickname', async () => {
  const res = await agent
    .patch('/users/me')
    .set('Authorization', 'Bearer valid-token')
    .send({ nickname: 'NewNick' });
  assert.equal(res.status, 200);
  assert.equal(res.body.nickname, 'NewNick');
});
