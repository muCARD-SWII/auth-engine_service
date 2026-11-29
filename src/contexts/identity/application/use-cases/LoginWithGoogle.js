import { randomUUID } from 'node:crypto';
import { InvalidGoogleTokenError } from '../../domain/errors/DomainErrors.js';
import { UserResponse } from '../dtos/responses/UserResponse.js';

export class LoginWithGoogle {
  constructor({ userRepository, googleTokenValidator, tokenService }) {
    Object.assign(this, { userRepository, googleTokenValidator, tokenService });
  }

  async execute({ idToken }) {
    let googleProfile;
    try {
      googleProfile = await this.googleTokenValidator.validate(idToken);
    } catch (err) {
      throw new InvalidGoogleTokenError(err.message);
    }

    const { googleId, email, emailVerified } = googleProfile;

    // Branch (a): googleId already linked
    let user = await this.userRepository.findByGoogleId(googleId);
    if (user) {
      const token = await this._sign(user);
      return { token, user: new UserResponse(toResponseFields(user)) };
    }

    // Branch (b): email exists but no googleId — auto-link
    user = await this.userRepository.findByEmail(email);
    if (user) {
      user.linkGoogleId(googleId);
      user.updatedAt = new Date().toISOString();
      await this.userRepository.update(user);
      const token = await this._sign(user);
      return { token, user: new UserResponse(toResponseFields(user)) };
    }

    // Branch (c): new user, google-only
    const now = new Date().toISOString();
    const newUser = {
      userId: randomUUID(),
      email: email.toLowerCase(),
      nickname: email.split('@')[0].slice(0, 20),
      emailVerified,
      googleId,
      passwordHash: null,
      status: 'active',
      createdAt: now,
      updatedAt: now,
      lastLoginAt: null,
      lastAuthMethod: 'google',
    };
    await this.userRepository.save(newUser);
    const token = await this._sign(newUser);
    return { token, user: new UserResponse(toResponseFields(newUser)), needsPasswordSetup: true };
  }

  _sign(user) {
    return this.tokenService.sign({ sub: user.userId, email: user.email, nickname: user.nickname });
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
