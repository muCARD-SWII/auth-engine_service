import test from 'node:test';
import assert from 'node:assert/strict';
import { LoginWithGoogle } from '../../../../src/contexts/identity/application/use-cases/LoginWithGoogle.js';
import { InvalidGoogleTokenError } from '../../../../src/contexts/identity/domain/errors/DomainErrors.js';

function makeRepo(overrides = {}) {
  return {
    findByEmail: async () => null,
    findByGoogleId: async () => null,
    findById: async () => null,
    save: async (u) => u,
    update: async (u) => u,
    ...overrides,
  };
}

function makeGoogleValidator(profile = null, fail = false) {
  return {
    validate: async () => {
      if (fail) throw new Error('Bad token');
      return profile || { googleId: 'gid123', email: 'google@example.com', emailVerified: true };
    },
  };
}

function makeTokenService() {
  return { sign: async (payload) => `token.${payload.sub}` };
}

test('LoginWithGoogle - branch (a) existing googleId returns token', async () => {
  const existingUser = {
    userId: 'uid-1',
    email: 'google@example.com',
    nickname: 'User',
    emailVerified: true,
    googleId: 'gid123',
    passwordHash: null,
    canLoginWithPassword: () => false,
    canLoginWithGoogle: () => true,
    linkGoogleId: function(id) { this.googleId = id; return this; },
  };
  const repo = makeRepo({ findByGoogleId: async () => existingUser });
  const uc = new LoginWithGoogle({ userRepository: repo, googleTokenValidator: makeGoogleValidator(), tokenService: makeTokenService() });

  const result = await uc.execute({ idToken: 'valid-token' });
  assert.ok(result.token.startsWith('token.'));
  assert.equal(result.user.email, 'google@example.com');
  assert.equal(result.needsPasswordSetup, undefined);
});

test('LoginWithGoogle - branch (b) email exists without googleId auto-links', async () => {
  let updated = null;
  const existingUser = {
    userId: 'uid-2',
    email: 'google@example.com',
    nickname: 'User',
    emailVerified: true,
    googleId: null,
    passwordHash: 'hashed',
    canLoginWithPassword: () => true,
    canLoginWithGoogle: () => false,
    linkGoogleId: function(id) { this.googleId = id; return this; },
  };
  const repo = makeRepo({
    findByGoogleId: async () => null,
    findByEmail: async () => existingUser,
    update: async (u) => { updated = u; return u; },
  });
  const uc = new LoginWithGoogle({ userRepository: repo, googleTokenValidator: makeGoogleValidator(), tokenService: makeTokenService() });

  const result = await uc.execute({ idToken: 'valid-token' });
  assert.ok(result.token.startsWith('token.'));
  assert.ok(updated !== null, 'user was updated');
  assert.equal(updated.googleId, 'gid123');
});

test('LoginWithGoogle - branch (c) new user created with needsPasswordSetup', async () => {
  let savedUser = null;
  const repo = makeRepo({
    save: async (u) => { savedUser = u; return u; },
  });
  const uc = new LoginWithGoogle({ userRepository: repo, googleTokenValidator: makeGoogleValidator(), tokenService: makeTokenService() });

  const result = await uc.execute({ idToken: 'valid-token' });
  assert.ok(result.needsPasswordSetup === true);
  assert.ok(savedUser !== null);
  assert.equal(savedUser.googleId, 'gid123');
  assert.equal(savedUser.passwordHash, null);
});

test('LoginWithGoogle - throws InvalidGoogleTokenError on bad token', async () => {
  const uc = new LoginWithGoogle({
    userRepository: makeRepo(),
    googleTokenValidator: makeGoogleValidator(null, true),
    tokenService: makeTokenService(),
  });
  await assert.rejects(() => uc.execute({ idToken: 'bad' }), InvalidGoogleTokenError);
});
