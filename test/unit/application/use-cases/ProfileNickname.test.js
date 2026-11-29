import test from 'node:test';
import assert from 'node:assert/strict';
import { GetProfile } from '../../../../src/contexts/identity/application/use-cases/GetProfile.js';
import { UpdateNickname } from '../../../../src/contexts/identity/application/use-cases/UpdateNickname.js';
import { UserNotFoundError } from '../../../../src/contexts/identity/domain/errors/DomainErrors.js';

function makeUser(overrides = {}) {
  return {
    userId: 'uid-1',
    email: 'u@example.com',
    nickname: 'OldNick',
    emailVerified: true,
    passwordHash: 'h',
    googleId: null,
    ...overrides,
  };
}

// --- GetProfile ---
test('GetProfile - returns user response DTO', async () => {
  const user = makeUser();
  const repo = { findById: async () => user };
  const uc = new GetProfile({ userRepository: repo });
  const result = await uc.execute('uid-1');
  assert.equal(result.userId, 'uid-1');
  assert.equal(result.email, 'u@example.com');
  assert.ok(!('passwordHash' in result), 'must not expose passwordHash');
  assert.ok(!('googleId' in result), 'must not expose googleId full');
});

test('GetProfile - throws UserNotFoundError when missing', async () => {
  const uc = new GetProfile({ userRepository: { findById: async () => null } });
  await assert.rejects(() => uc.execute('nope'), UserNotFoundError);
});

// --- UpdateNickname ---
test('UpdateNickname - updates nickname correctly', async () => {
  const user = makeUser();
  let updated = null;
  const repo = {
    findById: async () => user,
    update: async (u) => { updated = u; return u; },
  };
  const uc = new UpdateNickname({ userRepository: repo });
  const result = await uc.execute({ userId: 'uid-1', nickname: 'NewNick' });
  assert.equal(result.nickname, 'NewNick');
  assert.equal(updated.nickname, 'NewNick');
});

test('UpdateNickname - throws when nickname too short', async () => {
  const uc = new UpdateNickname({ userRepository: { findById: async () => makeUser() } });
  await assert.rejects(() => uc.execute({ userId: 'uid-1', nickname: 'ab' }));
});

test('UpdateNickname - throws UserNotFoundError when missing', async () => {
  const uc = new UpdateNickname({ userRepository: { findById: async () => null } });
  await assert.rejects(() => uc.execute({ userId: 'nope', nickname: 'ValidNick' }), UserNotFoundError);
});
