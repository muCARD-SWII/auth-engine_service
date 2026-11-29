import test from "node:test";
import assert from "node:assert/strict";
import { RegisterUser } from "../../../../src/contexts/identity/application/use-cases/RegisterUser.js";
import { EmailAlreadyInUseError } from "../../../../src/contexts/identity/domain/errors/DomainErrors.js";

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

function makeHasher() {
    return {
        hash: async (p) => `hashed:${p}`,
        verify: async (p, h) => h === `hashed:${p}`,
    };
}

function makeTokenService() {
    return {
        sign: async (payload) => `token.${payload.sub}`,
        verify: async () => ({}),
        getPublicJwks: async () => ({ keys: [] }),
    };
}

test("RegisterUser - happy path creates user and returns token", async () => {
    const recoveryCodeRepository = {
        save: async () => {},
    };
    const userRepo = makeRepo();
    const uc = new RegisterUser({
        userRepository: userRepo,
        passwordHasher: makeHasher(),
        tokenService: makeTokenService(),
        recoveryCodeRepository
    });

    const result = await uc.execute({
        email: "test@example.com",
        password: "pass1234",
        nickname: "Tester",
    });

    assert.ok(result.token.startsWith("token."));
    assert.equal(result.user.email, "test@example.com");
    assert.equal(result.user.nickname, "Tester");
    assert.deepEqual(result.user.authMethods, ["local"]);
    assert.equal(result.user.emailVerified, false);
    assert.ok(result.recoveryCode);
});

test("RegisterUser - throws EmailAlreadyInUseError when email exists", async () => {
    const userRepo = makeRepo({
        findByEmail: async () => ({
            userId: "123",
            email: "test@example.com",
            passwordHash: "h",
            googleId: null,
        }),
    });
    const uc = new RegisterUser({
        userRepository: userRepo,
        passwordHasher: makeHasher(),
        tokenService: makeTokenService(),
    });

    await assert.rejects(
        () =>
            uc.execute({
                email: "test@example.com",
                password: "pass1234",
                nickname: "Tester",
            }),
        EmailAlreadyInUseError,
    );
});

test("RegisterUser - normalizes email to lowercase", async () => {
    let savedUser;
    const userRepo = makeRepo({
        save: async (u) => {
            savedUser = u;
            return u;
        },
    });
    const recoveryCodeRepository = {
        save: async () => {},
    };
    const uc = new RegisterUser({
        userRepository: userRepo,
        passwordHasher: makeHasher(),
        tokenService: makeTokenService(),
        recoveryCodeRepository
    });

    await uc.execute({
        email: "TEST@EXAMPLE.COM",
        password: "pass1234",
        nickname: "Tester",
    });
    assert.equal(savedUser.email, "test@example.com");
});
