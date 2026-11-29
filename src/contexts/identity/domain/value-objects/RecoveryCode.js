export class RecoveryCode {
  constructor({ codeId, userId, hash, expiresAt, used = false }) {
    Object.assign(this, { codeId, userId, hash, expiresAt, used });
  }
  isValid(now = new Date()) { return !this.used;}
}
