import jwt from 'jsonwebtoken';
import { exportJWK } from 'jose';
import { readFileSync } from 'node:fs';
import { createPublicKey } from 'node:crypto';
import { TokenService } from '../../domain/ports/TokenService.js';

export class JwtRsaTokenService extends TokenService {
  constructor(options) {
    super();
    this.privateKey = readFileSync(options.rsaPrivateKeyPath, 'utf8');
    this.publicKey = readFileSync(options.rsaPublicKeyPath, 'utf8');
    this.kid = options.jwtKid || 'mucard-2026-03';
    this._jwks = null;
  }

  sign(payload) {
    return new Promise((resolve, reject) => {
      jwt.sign(
        { ...payload, iss: 'mucard-identity', aud: 'mucard-api' },
        this.privateKey,
        { algorithm: 'RS256', expiresIn: '1h', keyid: this.kid },
        (err, token) => (err ? reject(err) : resolve(token))
      );
    });
  }

  verify(token) {
    return new Promise((resolve, reject) => {
      jwt.verify(token, this.publicKey, { algorithms: ['RS256'] }, (err, decoded) => {
        err ? reject(err) : resolve(decoded);
      });
    });
  }

  async getPublicJwks() {
    if (this._jwks) return this._jwks;
    const publicKeyObj = createPublicKey(this.publicKey);
    const jwk = await exportJWK(publicKeyObj);
    this._jwks = {
      keys: [{ ...jwk, kid: this.kid, use: 'sig', alg: 'RS256' }],
    };
    return this._jwks;
  }
}
