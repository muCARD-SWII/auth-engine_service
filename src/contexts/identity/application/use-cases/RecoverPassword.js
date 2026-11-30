import { UserNotFoundError, InvalidRecoveryCodeError } from '../../domain/errors/DomainErrors.js';
import { UserResponse } from '../dtos/responses/UserResponse.js';

export class RecoverPassword {
  constructor({ userRepository, recoveryCodeRepository, passwordHasher, clock }) {
    Object.assign(this, { userRepository, recoveryCodeRepository, passwordHasher, clock });
  }

  async execute({ email, codeId, newPassword }) {
    const user = await this.userRepository.findByEmail(email.trim().toLowerCase());
    if (!user) throw new UserNotFoundError();

    const codes = await this.recoveryCodeRepository.findActiveByUserId(user.userId);
    const code = codes.find(c => c.codeId === codeId);
    if (!code || !code.isValid(this.clock.now())) throw new InvalidRecoveryCodeError();

    const hash = await this.passwordHasher.hash(newPassword);
    user.setPasswordHash(hash);
    user.updatedAt = new Date().toISOString();
    await this.userRepository.update(user);
    await this.recoveryCodeRepository.markUsed(codeId);

    const newRawCode = Math.floor(100000 + Math.random() * 900000).toString();
    const newCodeHash = await this.passwordHasher.hash(newRawCode);

    await this.recoveryCodeRepository.save({
      _type: 'recovery_code',
      codeId: newRawCode,
      userId: user.userId,
      codeHash: newCodeHash,
      used: false,
      createdAt: new Date().toISOString()
    });

    return { user: new UserResponse(toResponseFields(user)), newRecoveryCode: newRawCode };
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
