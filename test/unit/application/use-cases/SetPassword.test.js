import test from 'node:test';
import assert from 'node:assert/strict';
import { SetPassword } from '../../../../src/contexts/identity/application/use-cases/SetPassword.js';
import { UserNotFoundError, PasswordAlreadySetError } from '../../../../src/contexts/identity/domain/errors/DomainErrors.js';

function makeUser(overrides = {}) {
  return {
    userId: 'uid-1',
    email: 'u@example.com',
    nickname: 'U',
    emailVerified: false,
    passwordHash: null,
    googleId: 'gid',
    canLoginWithPassword: () => Boolean(overrides.passwordHash || false),
    setPasswordHash: function(h) { this.passwordHash = h; return this; },
    ...overrides,
  };
}

function makeHasher() {
  return { hash: async (p) => `hashed:${p}` };
}

test('SetPassword - sets password for google-only user', async () => {
  const user = makeUser();
  let updated = null;
  const repo = {
    findById: async () => user,
    update: async (u) => { updated = u; return u; },
  };
  const uc = new SetPassword({ userRepository: repo, passwordHasher: makeHasher() });

  const result = await uc.execute({ userId: 'uid-1', password: 'newpassword' });
  assert.ok(result.user);
  assert.deepEqual(result.user.authMethods.includes('local'), true);
});

test('SetPassword - throws UserNotFoundError when user missing', async () => {
  const uc = new SetPassword({ userRepository: { findById: async () => null }, passwordHasher: makeHasher() });
  await assert.rejects(() => uc.execute({ userId: 'nope', password: 'pass' }), UserNotFoundError);
});

test('SetPassword - throws PasswordAlreadySetError when already has password', async () => {
  const user = makeUser({ passwordHash: 'existing', canLoginWithPassword: () => true });
  const repo = { findById: async () => user, update: async (u) => u };
  const uc = new SetPassword({ userRepository: repo, passwordHasher: makeHasher() });
  await assert.rejects(() => uc.execute({ userId: 'uid-1', password: 'newpass' }), PasswordAlreadySetError);
});
