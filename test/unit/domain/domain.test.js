import test from 'node:test';
import assert from 'node:assert/strict';
import { User } from '../../../src/contexts/identity/domain/entities/User.js';
import { Email } from '../../../src/contexts/identity/domain/value-objects/Email.js';
import { Nickname } from '../../../src/contexts/identity/domain/value-objects/Nickname.js';
import { UserId } from '../../../src/contexts/identity/domain/value-objects/UserId.js';
import { RecoveryCode } from '../../../src/contexts/identity/domain/value-objects/RecoveryCode.js';

// --- User entity ---
test('User - requires passwordHash or googleId', () => {
  assert.throws(() => new User({ userId: 'a', email: 'a@b.com', nickname: 'abc', createdAt: '', updatedAt: '' }));
});

test('User - canLoginWithPassword when passwordHash present', () => {
  const u = new User({ userId: 'a', email: 'a@b.com', nickname: 'abc', passwordHash: 'h', createdAt: '', updatedAt: '' });
  assert.ok(u.canLoginWithPassword());
  assert.ok(!u.canLoginWithGoogle());
});

test('User - linkGoogleId mutates googleId', () => {
  const u = new User({ userId: 'a', email: 'a@b.com', nickname: 'abc', passwordHash: 'h', createdAt: '', updatedAt: '' });
  u.linkGoogleId('gid');
  assert.equal(u.googleId, 'gid');
  assert.ok(u.canLoginWithGoogle());
});

test('User - setPasswordHash mutates passwordHash', () => {
  const u = new User({ userId: 'a', email: 'a@b.com', nickname: 'abc', googleId: 'g', createdAt: '', updatedAt: '' });
  u.setPasswordHash('newhash');
  assert.equal(u.passwordHash, 'newhash');
});

// --- Email value object ---
test('Email - normalizes to lowercase', () => {
  const e = new Email('TEST@EXAMPLE.COM');
  assert.equal(e.value, 'test@example.com');
  assert.equal(e.toString(), 'test@example.com');
});

test('Email - rejects invalid format', () => {
  assert.throws(() => new Email('not-an-email'));
});

// --- Nickname value object ---
test('Nickname - accepts valid nickname', () => {
  const n = new Nickname('validnick');
  assert.equal(n.value, 'validnick');
});

test('Nickname - rejects too short', () => {
  assert.throws(() => new Nickname('ab'));
});

test('Nickname - rejects too long (21 chars)', () => {
  assert.throws(() => new Nickname('a'.repeat(21)));
});

// --- UserId value object ---
test('UserId - accepts valid UUID v4', () => {
  const id = new UserId('8f3a2b1c-4d5e-4f70-8a9b-0c1d2e3f4a5b');
  assert.equal(id.value, '8f3a2b1c-4d5e-4f70-8a9b-0c1d2e3f4a5b');
});

test('UserId - rejects invalid UUID', () => {
  assert.throws(() => new UserId('not-a-uuid'));
});

// --- RecoveryCode value object ---
test('RecoveryCode - isValid returns true when not expired and not used', () => {
  const code = new RecoveryCode({
    codeId: 'c1',
    userId: 'u1',
    hash: 'h',
    expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    used: false,
  });
  assert.ok(code.isValid(new Date()));
});

test('RecoveryCode - isValid returns false when used', () => {
  const code = new RecoveryCode({
    codeId: 'c1',
    userId: 'u1',
    hash: 'h',
    expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    used: true,
  });
  assert.ok(!code.isValid(new Date()));
});
