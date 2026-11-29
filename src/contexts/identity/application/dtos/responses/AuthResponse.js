export class AuthResponse {
  constructor({ token, user, needsPasswordSetup = false }) {
    Object.assign(this, { token, user, needsPasswordSetup });
  }
}
