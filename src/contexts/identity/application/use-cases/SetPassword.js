import {
    UserNotFoundError,
    PasswordAlreadySetError,
} from "../../domain/errors/DomainErrors.js";
import { UserResponse } from "../dtos/responses/UserResponse.js";

export class SetPassword {
    constructor({ userRepository, passwordHasher, recoveryCodeRepository }) {
        Object.assign(this, {
            userRepository,
            passwordHasher,
            recoveryCodeRepository,
        });
    }

    async execute({ userId, password }) {
        const user = await this.userRepository.findById(userId);
        if (!user) throw new UserNotFoundError();
        if (user.canLoginWithPassword()) throw new PasswordAlreadySetError();

        const hash = await this.passwordHasher.hash(password);
        user.setPasswordHash(hash);
        user.updatedAt = new Date().toISOString();
        await this.userRepository.update(user);

        const rawCode = Math.floor(100000 + Math.random() * 900000).toString();
        const codeHash = await this.passwordHasher.hash(rawCode);

        await this.recoveryCodeRepository.save({
            _type: "recovery_code",
            codeId: rawCode,
            userId: user.userId,
            codeHash: codeHash,
            used: false,
            createdAt: new Date().toISOString(),
        });

        return {
            user: new UserResponse(toResponseFields(user)),
            recoveryCode: rawCode,
        };
    }
}

function toResponseFields(user) {
    return {
        userId: user.userId,
        email: user.email,
        nickname: user.nickname,
        emailVerified: user.emailVerified,
        authMethods: [
            user.googleId ? "google" : null,
            user.passwordHash ? "local" : null,
        ].filter(Boolean),
    };
}
