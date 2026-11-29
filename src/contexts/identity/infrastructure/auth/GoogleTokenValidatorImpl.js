import { OAuth2Client } from 'google-auth-library';
import { GoogleTokenValidator } from '../../domain/ports/GoogleTokenValidator.js';
import { InvalidGoogleTokenError } from '../../domain/errors/DomainErrors.js';

export class GoogleTokenValidatorImpl extends GoogleTokenValidator {
  constructor(options) {
    super();
    this.client = new OAuth2Client(options.googleClientId);
    this.googleClientId = options.googleClientId;
  }

  async validate(idToken) {
    try {
      const ticket = await this.client.verifyIdToken({
        idToken,
        audience: this.googleClientId,
      });
      const payload = ticket.getPayload();
      if (!payload.email_verified) {
        throw new InvalidGoogleTokenError('Email not verified by Google');
      }
      return {
        googleId: payload.sub,
        email: payload.email,
        name: payload.name,
        emailVerified: payload.email_verified,
      };
    } catch (err) {
      if (err instanceof InvalidGoogleTokenError) throw err;
      throw new InvalidGoogleTokenError('Invalid Google token: ' + err.message);
    }
  }
}
