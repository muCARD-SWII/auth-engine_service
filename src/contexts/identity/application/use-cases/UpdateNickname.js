import { UserNotFoundError } from '../../domain/errors/DomainErrors.js';
import { AppError } from '../../../../shared/errors/AppError.js';
import { UserResponse } from '../dtos/responses/UserResponse.js';

export class UpdateNickname {
  constructor({ userRepository }) { this.userRepository = userRepository; }

  async execute({ userId, nickname }) {
    if (!nickname || !/^.{3,20}$/.test(nickname)) {
      throw new AppError('Nickname must be between 3 and 20 characters', 400, 'INVALID_NICKNAME');
    }
    const user = await this.userRepository.findById(userId);
    if (!user) throw new UserNotFoundError();

    user.nickname = nickname;
    user.updatedAt = new Date().toISOString();
    await this.userRepository.update(user);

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
