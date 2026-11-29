export class RegisterRequest {
  constructor({ email, password, nickname }) {
    Object.assign(this, { email, password, nickname });
  }
}
