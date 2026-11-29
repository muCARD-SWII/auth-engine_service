import test from 'node:test';
import assert from 'node:assert/strict';
import { LoginUser } from '../../../../src/contexts/identity/application/use-cases/LoginUser.js';
import { InvalidCredentialsError } from '../../../../src/contexts/identity/domain/errors/DomainErrors.js';

function makeUser(overrides = {}) {
  return {
    userId: 'user-id-1',
    email: 'user@example.com',
    nickname: 'User',
    emailVerified: true,
    passwordHash: 'hashed:correctpass',
    googleId: null,
    canLoginWithPassword: () => true,
    canLoginWithGoogle: () => false,
    ...overrides,
  };
}

function makeRepo(user) {
  return {
    findByEmail: async (email) => (email === 'user@example.com' ? user : null),
    findById: async () => user,
    save: async (u) => u,
    update: async (u) => u,
  };
}

function makeHasher() {
  return {
    hash: async (p) => `hashed:${p}`,
    verify: async (p, h) => h === `hashed:${p}`,
  };
}

function makeTokenService() {
  return { sign: async (payload) => `token.${payload.sub}` };
}

test('LoginUser - happy path returns token', async () => {
  const user = makeUser();
  const uc = new LoginUser({ userRepository: makeRepo(user), passwordHasher: makeHasher(), tokenService: makeTokenService() });
  const result = await uc.execute({ email: 'user@example.com', password: 'correctpass' });
  assert.ok(result.token.startsWith('token.'));
  assert.equal(result.user.email, 'user@example.com');
});

test('LoginUser - throws InvalidCredentialsError when user not found', async () => {
  const uc = new LoginUser({
    userRepository: { findByEmail: async () => null },
    passwordHasher: makeHasher(),
    tokenService: makeTokenService(),
  });
  await assert.rejects(() => uc.execute({ email: 'nope@example.com', password: 'pass' }), InvalidCredentialsError);
});

test('LoginUser - throws InvalidCredentialsError when wrong password', async () => {
  const user = makeUser();
  const uc = new LoginUser({ userRepository: makeRepo(user), passwordHasher: makeHasher(), tokenService: makeTokenService() });
  await assert.rejects(() => uc.execute({ email: 'user@example.com', password: 'wrongpass' }), InvalidCredentialsError);
});

test('LoginUser - throws InvalidCredentialsError when user has no password', async () => {
  const user = makeUser({ passwordHash: null, canLoginWithPassword: () => false });
  const uc = new LoginUser({ userRepository: makeRepo(user), passwordHasher: makeHasher(), tokenService: makeTokenService() });
  await assert.rejects(() => uc.execute({ email: 'user@example.com', password: 'pass' }), InvalidCredentialsError);
});
