import { InvalidCredentialsError } from '../../domain/errors/DomainErrors.js';
import { UserResponse } from '../dtos/responses/UserResponse.js';

export class LoginUser {
  constructor({ userRepository, passwordHasher, tokenService }) {
    Object.assign(this, { userRepository, passwordHasher, tokenService });
  }

  async execute({ email, password }) {
    const user = await this.userRepository.findByEmail(email);
    if (!user) throw new InvalidCredentialsError();
    if (!user.canLoginWithPassword()) throw new InvalidCredentialsError();

    const valid = await this.passwordHasher.verify(password, user.passwordHash);
    if (!valid) throw new InvalidCredentialsError();

    const token = await this.tokenService.sign({
      sub: user.userId,
      email: user.email,
      nickname: user.nickname,
    });

    return { token, user: new UserResponse(toResponseFields(user)) };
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
