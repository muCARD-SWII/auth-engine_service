export class LoginRequest {
  constructor({ email, password }) {
    Object.assign(this, { email, password });
  }
}
