import { UserNotFoundError, PasswordAlreadySetError } from '../../domain/errors/DomainErrors.js';
import { UserResponse } from '../dtos/responses/UserResponse.js';

export class SetPassword {
  constructor({ userRepository, passwordHasher }) {
    Object.assign(this, { userRepository, passwordHasher });
  }

  async execute({ userId, password }) {
    const user = await this.userRepository.findById(userId);
    if (!user) throw new UserNotFoundError();
    if (user.canLoginWithPassword()) throw new PasswordAlreadySetError();

    const hash = await this.passwordHasher.hash(password);
    user.setPasswordHash(hash);
    user.updatedAt = new Date().toISOString();
    await this.userRepository.update(user);

    return { user: new UserResponse(toResponseFields(user)) };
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
