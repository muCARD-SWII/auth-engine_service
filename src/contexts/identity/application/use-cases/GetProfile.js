import { UserNotFoundError } from '../../domain/errors/DomainErrors.js';
import { UserResponse } from '../dtos/responses/UserResponse.js';

export class GetProfile {
  constructor({ userRepository }) { this.userRepository = userRepository; }

  async execute(userId) {
    const user = await this.userRepository.findById(userId);
    if (!user) throw new UserNotFoundError();
    return new UserResponse({
      userId: user.userId,
      email: user.email,
      nickname: user.nickname,
      emailVerified: user.emailVerified,
      authMethods: [
        user.googleId ? 'google' : null,
        user.passwordHash ? 'local' : null,
      ].filter(Boolean),
    });
  }
}
