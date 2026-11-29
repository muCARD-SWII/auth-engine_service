export class User {
  constructor({ userId, email, nickname, emailVerified = false, googleId = null, passwordHash = null, status = "active", createdAt, updatedAt, lastLoginAt = null, lastAuthMethod = null }) {
    if (!passwordHash && !googleId) {
      throw new Error("User must have a password or Google identity");
    }
    Object.assign(this, { userId, email, nickname, emailVerified, googleId, passwordHash, status, createdAt, updatedAt, lastLoginAt, lastAuthMethod });
  }

  canLoginWithPassword() { return Boolean(this.passwordHash); }
  canLoginWithGoogle() { return Boolean(this.googleId); }
  linkGoogleId(googleId) { this.googleId = googleId; return this; }
  setPasswordHash(passwordHash) { this.passwordHash = passwordHash; return this; }
}
