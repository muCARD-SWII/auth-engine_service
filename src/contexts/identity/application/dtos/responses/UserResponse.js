export class UserResponse {
  constructor({ userId, email, nickname, emailVerified, authMethods }) {
    Object.assign(this, { userId, email, nickname, emailVerified, authMethods });
  }
}
