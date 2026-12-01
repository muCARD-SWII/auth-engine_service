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
    canLoginWithPassword: function() { return Boolean(this.passwordHash); },
    setPasswordHash: function(h) { this.passwordHash = h; return this; },
    ...overrides,
  };
}

function makeHasher() {
  return { hash: async (p) => `hashed:${p}` };
}

test('SetPassword - sets password for google-only user', async () => {
  // 👇 1. Declaramos el usuario usando makeUser()
  const user = makeUser(); 
  const recoveryCodeRepository = { save: async () => {} };
  
  let updated = null;
  const repo = {
    findById: async () => user,
    update: async (u) => { updated = u; return u; },
  };

  const uc = new SetPassword({ 
    userRepository: repo, 
    passwordHasher: makeHasher(),
    recoveryCodeRepository // 👈 2. Inyectamos el repositorio
  });

  const result = await uc.execute({ userId: 'uid-1', password: 'newpassword' });
  
  assert.ok(result.user);
  assert.deepEqual(result.user.authMethods.includes('local'), true);
  assert.ok(result.recoveryCode); // 👈 3. Verificamos el nuevo código
});

test('SetPassword - throws UserNotFoundError when user missing', async () => {
  const uc = new SetPassword({ 
    userRepository: { findById: async () => null }, 
    passwordHasher: makeHasher(),
    recoveryCodeRepository: { save: async () => {} } // 👈 Lo inyectamos por buena práctica
  });
  await assert.rejects(() => uc.execute({ userId: 'nope', password: 'pass' }), UserNotFoundError);
});

test('SetPassword - throws PasswordAlreadySetError when already has password', async () => {
  const user = makeUser({ passwordHash: 'existing', canLoginWithPassword: () => true });
  const repo = { findById: async () => user, update: async (u) => u };
  
  const uc = new SetPassword({ 
    userRepository: repo, 
    passwordHasher: makeHasher(),
    recoveryCodeRepository: { save: async () => {} } // 👈 Lo inyectamos
  });
  
  await assert.rejects(() => uc.execute({ userId: 'uid-1', password: 'newpass' }), PasswordAlreadySetError);
});