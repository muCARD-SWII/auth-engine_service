import { randomUUID } from 'node:crypto';
import { EmailAlreadyInUseError } from '../../domain/errors/DomainErrors.js';
import { UserResponse } from '../dtos/responses/UserResponse.js';

export class RegisterUser {
  constructor({ userRepository, passwordHasher, tokenService, recoveryCodeRepository }) {
    Object.assign(this, { userRepository, passwordHasher, tokenService, recoveryCodeRepository });
  }

  async execute({ email, password, nickname }) {
    const existing = await this.userRepository.findByEmail(email);
    if (existing) throw new EmailAlreadyInUseError();

    const passwordHash = await this.passwordHasher.hash(password);
    const now = new Date().toISOString();
    const user = {
      userId: randomUUID(),
      email: email.trim().toLowerCase(),
      nickname,
      emailVerified: false,
      googleId: null,
      passwordHash,
      status: 'active',
      createdAt: now,
      updatedAt: now,
      lastLoginAt: null,
      lastAuthMethod: 'local',
    };

    await this.userRepository.save(user);

    const rawCode = Math.floor(100000 + Math.random() * 900000).toString();
    const codeHash = await this.passwordHasher.hash(rawCode);
    
    await this.recoveryCodeRepository.save({
      _type: 'recovery_code',
      codeId: rawCode,
      userId: user.userId,
      codeHash: codeHash,
      used: false,
      createdAt: now
    });

    const token = await this.tokenService.sign({
      sub: user.userId,
      email: user.email,
      nickname: user.nickname,
    });

    return { token, user: new UserResponse(toResponseFields(user)), recoveryCode: rawCode};
  }
}

function toResponseFields(user) {
  return {
    userId: user.userId,
    email: user.email,
    nickname: user.nickname,
    emailVerified: user.emailVerified,
    authMethods: [
      user.googleId ? 'google' : null,
      user.passwordHash ? 'local' : null,
    ].filter(Boolean),
  };
}
