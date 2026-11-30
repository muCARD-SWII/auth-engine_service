import test from "node:test";
import assert from "node:assert/strict";
import { RecoverPassword } from "../../../../src/contexts/identity/application/use-cases/RecoverPassword.js";
import {
    UserNotFoundError,
    InvalidRecoveryCodeError,
} from "../../../../src/contexts/identity/domain/errors/DomainErrors.js";

function makeUser() {
    return {
        userId: "uid-1",
        email: "u@example.com",
        nickname: "U",
        emailVerified: false,
        passwordHash: null,
        googleId: "gid",
        canLoginWithPassword: () => false,
        setPasswordHash: function (h) {
            this.passwordHash = h;
            return this;
        },
    };
}

function makeCode(overrides = {}) {
    return {
        codeId: "code-1",
        userId: "uid-1",
        hash: "hashed",
        used: false,
        isValid: function (now) {
            return !this.used;
        },
        ...overrides,
    };
}

test("RecoverPassword - happy path updates password", async () => {
    const user = makeUser();
    const code = makeCode();
    let marked = null;
    const repo = { findByEmail: async () => user, update: async (u) => u };
    const codeRepo = {
        findActiveByUserId: async () => [code],
        markUsed: async (id) => {
            marked = id;
        },
        save: async () => {},
    };
    const hasher = { hash: async (p) => `hashed:${p}` };
    const clock = { now: () => new Date() };

    const uc = new RecoverPassword({
        userRepository: repo,
        recoveryCodeRepository: codeRepo,
        passwordHasher: hasher,
        clock,
    });
    const result = await uc.execute({
        email: "u@example.com",
        codeId: "code-1",
        newPassword: "newpass123",
    });

    assert.ok(result.user);
    assert.equal(marked, "code-1");
});

test("RecoverPassword - throws UserNotFoundError when no user", async () => {
    const uc = new RecoverPassword({
        userRepository: { findByEmail: async () => null },
        recoveryCodeRepository: { findActiveByUserId: async () => [] },
        passwordHasher: { hash: async () => "h" },
        clock: { now: () => new Date() },
    });
    await assert.rejects(
        () => uc.execute({ email: "noexiste@example.com", codeId: "c", newPassword: "p" }),
        UserNotFoundError,
    );
});

test("RecoverPassword - throws InvalidRecoveryCodeError when code not found", async () => {
    const uc = new RecoverPassword({
        userRepository: { findByEmail: async () => makeUser() },
        recoveryCodeRepository: { findActiveByUserId: async () => [] },
        passwordHasher: { hash: async () => "h" },
        clock: { now: () => new Date() },
    });
    await assert.rejects(
        () => uc.execute({ email: "u@example.com", codeId: "bad", newPassword: "p" }),
        InvalidRecoveryCodeError,
    );
});
